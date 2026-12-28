/* three.js の土台。何に使う: 実時間 3D を置く全部のページ。描くのは変わった時だけ、見えなければ止まる、読めなければ代わりの絵が残る。
   変える所: mount() の第3引数と、studio() の板。形・材質・動きは各ページ側に書く。
   重さ: このファイル gzip 約 9KB ＋ three r188 本体 約 198KB。静止中は 0。  出典: 自作（three.js は MIT）。
   importmap（import より前に1つだけ。版は3か所とも同じにする）:
   <script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.min.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.188.0/examples/jsm/"}}</script> */
export const VERSION = '188';
const RAD = Math.PI / 180, SHOT = new URLSearchParams(globalThis.location?.search ?? '');
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
export const random = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;      // 毎回同じ並び
/** 35mm 判のレンズ → three の縦画角。製品 85、標準 50、部屋 35 */
export const lens = mm => 2 * Math.atan(12 / mm) / RAD;

const later = (p, ms, what) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(what + ' が時間切れ')), ms))]);
const webgl2 = () => { try { const g = document.createElement('canvas').getContext('webgl2'); g?.getExtension('WEBGL_lose_context')?.loseContext(); return !!g; } catch { return false; } };

/** host の中に canvas を1枚置いて setup(s) を呼ぶ。host には代わりの絵 <img data-poster> と、理由を出す <p data-why hidden> を置いておく。
    成功すると host[data-stage=on]、だめなら [data-stage=off]。文字と操作は必ず host の HTML に書く。 */
export async function mount(host, setup, options = {}) {
  const o = { mm: 85, tone: 'Neutral', exposure: 1, dpr: 2, maxPixels: 4e6, antialias: true, shadows: false, loop: false, timeout: 15000, ...options };
  const say = (state, why = '') => {
    host.dataset.stage = state;
    for (const p of host.querySelectorAll('[data-poster]')) p.style.visibility = state === 'on' ? 'hidden' : '';
    for (const p of host.querySelectorAll('[data-why]')) { p.hidden = !why; if (why) p.textContent = why; }
  };
  const off = (why, e) => { say('off', why); if (e) console.warn('[kit]', why, e); return null; };
  if (SHOT.has('nogl') || !webgl2()) return off('この端末では立体の表示を使えないため、静止画を出しています。');
  let T; try { T = await later(import('three'), o.timeout, 'three'); } catch (e) { return off('立体の部品を読み込めなかったため、静止画を出しています。', e); }
  if (T.REVISION !== VERSION) console.warn(`[kit] three r${T.REVISION} で動いている。確かめたのは r${VERSION}`);
  let live = null, lost = 0;
  const start = async () => {
    try { live = await run(T, host, setup, o, say, () => { live = null; say('off', '描画が途切れたため、静止画を出しています。'); if (++lost <= 2) setTimeout(start, 600); }); }
    catch (e) { off('立体の表示に失敗したため、静止画を出しています。', e); }
  };
  await start();
  return { get stage() { return live; }, dispose() { lost = 9; live?.dispose(); live = null; say('off'); } };
}

async function run(T, host, setup, o, say, onLost) {
  const canvas = document.createElement('canvas'), end = new AbortController(), motion = matchMedia('(prefers-reduced-motion:reduce)');
  Object.assign(canvas.style, { position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', opacity: 0 });
  canvas.setAttribute('aria-hidden', 'true'); host.prepend(canvas);
  let R;
  try { R = new T.WebGLRenderer({ canvas, alpha: true, antialias: o.antialias, powerPreference: 'high-performance' }); } catch (e) { canvas.remove(); throw e; }
  R.outputColorSpace = T.SRGBColorSpace; R.toneMapping = T[o.tone + 'ToneMapping']; R.toneMappingExposure = o.exposure;      // Neutral=色を守る ACESFilmic=強い AgX=写真 No=図
  R.setClearColor(0, 0); R.shadowMap.enabled = o.shadows; R.shadowMap.type = T.PCFShadowMap; R.info.autoReset = false;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(lens(o.mm), 1, .1, 200), frames = [], sizes = [], trash = [];
  let raf = 0, last = 0, seen = false, on = false, dead = false, scale = 1, slow = 0, t = 0;
  const s = {
    T, renderer: R, scene, camera, canvas, host, w: 1, h: 1, ratio: 1, shift: [0, 0], render: null,
    get reduce() { return motion.matches; }, get tall() { return s.w < s.h * .9; },
    /** 毎コマの処理。true を返している間だけ続けて描く */
    frame(f) { frames.push(f); return s; },
    size(f) { sizes.push(f); f(s.w, s.h); return s; },
    wake() { if (!raf && seen && !dead && !document.hidden) raf = requestAnimationFrame(tick); },
    on(el, type, f, opt = {}) { el.addEventListener(type, f, { ...opt, signal: end.signal }); return s; },
    own(x) { trash.push(x); return x; },
    /** 目標へ寄せる。動きを減らす設定では一度で着く。k は 1 秒あたりの効き（3=重い 6=標準 12=軽い） */
    ease(now, to, dt, k = 6) { const v = to + (now - to) * Math.exp(-dt * k); return s.reduce || Math.abs(v - to) < 1e-4 ? to : v; },
    /** 3D の点を画面の px に。引き出し線・札の置き場所に使う */
    px(v) { const p = v.clone().project(camera); return [(p.x + 1) / 2 * s.w, (1 - p.y) / 2 * s.h, p.z]; },
    view(jx = 0, jy = 0) { camera.setViewOffset(s.w, s.h, -s.shift[0] * s.w + jx, s.shift[1] * s.h + jy, s.w, s.h); },
    dispose() {
      if (dead) return; dead = true; end.abort(); cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      const seenTex = new Set(), drop = m => { for (const v of Object.values(m)) if (v?.isTexture && !seenTex.has(v)) { seenTex.add(v); v.dispose(); } m.dispose(); };
      scene.traverse(x => { x.geometry?.dispose(); [x.material].flat().forEach(m => m && drop(m)); });
      trash.forEach(x => x.dispose?.()); R.dispose(); R.forceContextLoss(); canvas.remove();
    },
  };
  const draw = () => { s.view(); s.render ? s.render() : R.render(scene, camera); };
  function tick(now) {
    raf = 0; if (dead || !seen) { last = 0; return; }
    const gap = last ? now - last : 16.7, dt = Math.min(gap, 50) / 1000; last = now; t += dt; R.info.reset();
    let more = o.loop && !motion.matches; for (const f of frames) if (f(t, dt) === true) more = true;
    draw();
    /* 重い端末: 遅いコマが 40 続いたら画素を減らす（下限 0.6 倍） */
    if (more && gap > 30) { if (++slow > 40 && scale > .6) { scale *= .8; slow = 0; resize(); } } else slow = Math.max(0, slow - 1);
    if (more) s.wake(); else last = 0;
  }
  function resize() {
    s.w = Math.max(1, host.clientWidth); s.h = Math.max(1, host.clientHeight);
    s.ratio = Math.min(devicePixelRatio || 1, o.dpr, Math.sqrt(o.maxPixels / (s.w * s.h))) * scale;
    R.setPixelRatio(s.ratio); R.setSize(s.w, s.h, false); camera.aspect = s.w / s.h; camera.updateProjectionMatrix();
    for (const f of sizes) f(s.w, s.h);
  }
  const ro = new ResizeObserver(() => { resize(); if (on) { for (const f of frames) f(t, 0); draw(); s.wake(); } });
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) s.wake(); }, { rootMargin: '80px' });
  canvas.addEventListener('webglcontextlost', e => { if (dead) return; e.preventDefault(); s.dispose(); onLost(); });
  resize();
  try { await setup(s); } catch (e) { s.dispose(); throw e; }
  if (dead) return null;
  s.on(document, 'visibilitychange', () => { last = 0; s.wake(); }); s.on(motion, 'change', () => s.wake());
  await R.compileAsync(scene, camera).catch(() => {});
  for (const f of frames) f(0, 0); R.info.reset(); draw();
  on = true; canvas.style.opacity = 1; say('on'); ro.observe(host); io.observe(host);
  if (SHOT.has('stats')) stats(s, draw); if (SHOT.has('shot')) document.head.insertAdjacentHTML('beforeend', '<style>[data-stage]>*:not(canvas),a{opacity:0!important}</style>');      // ?shot = 代わりの絵を撮るとき、立体だけにする
  return s;
}

/** ?stats を付けて開くと、描画の回数・三角形・1コマの時間を左上に出す（readPixels で GPU の終わりまで待つ） */
function stats(s, draw) {
  const el = document.createElement('output'), gl = s.renderer.getContext(), px = new Uint8Array(4), ms = [];
  el.style.cssText = 'position:absolute;z-index:99;left:0;top:0;padding:8px 12px;background:#000;color:#fff;font:16px/1.5 monospace;white-space:pre'; s.host.append(el);
  let i = 0; const step = () => {
    s.renderer.info.reset(); const a = performance.now(); draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); ms.push(performance.now() - a);
    if (++i < 24) return requestAnimationFrame(step);
    const { render: r, memory: m, programs: p } = s.renderer.info, g = gl.getExtension('WEBGL_debug_renderer_info'); ms.sort((x, y) => x - y);
    el.textContent = `calls ${r.calls}  tri ${r.triangles}  pts ${r.points}  line ${r.lines}\ntex ${m.textures}  geo ${m.geometries}  prog ${p.length}  ${s.canvas.width}×${s.canvas.height}\n${ms[12].toFixed(1)} ms  ${g ? gl.getParameter(g.UNMASKED_RENDERER_WEBGL).slice(0, 44) : ''}`;
  }; step();
}

/** 箱を画面に収める。dir=カメラの来る向き、fill=幅・高さの何割に入れるか、shift=右・上へずらす割合。
    横長と縦長で別の値を渡す: s.size(() => fit(s, box, s.tall ? {...} : {...})) */
export function fit(s, box, { dir = [0, .2, 1], fill = [.8, .8], shift = [0, 0], mm } = {}) {
  const { T, camera: c } = s, mid = box.getCenter(new T.Vector3()), z = new T.Vector3(...dir).normalize();
  const x = new T.Vector3().crossVectors(c.up, z).normalize(), y = new T.Vector3().crossVectors(z, x), p = new T.Vector3();
  if (mm && c.isPerspectiveCamera) c.fov = lens(mm);
  const th = c.isPerspectiveCamera ? Math.tan(c.fov * RAD / 2) : 1, a = s.w / s.h; let d = 0;
  for (let i = 0; i < 8; i++) {
    p.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(mid);
    const need = Math.max(Math.abs(p.dot(x)) / (a * fill[0]), Math.abs(p.dot(y)) / fill[1]) / th;
    d = Math.max(d, c.isPerspectiveCamera ? p.dot(z) + need : need);
  }
  const r = box.getSize(p).length();
  if (c.isOrthographicCamera) { Object.assign(c, { left: -d * a, right: d * a, top: d, bottom: -d }); d = r * 2; }
  c.position.copy(mid).addScaledVector(z, d); c.near = Math.max(d - r, d * .02); c.far = d + r * 3; c.lookAt(mid); s.shift = shift; c.updateProjectionMatrix(); s.view();
  return d;
}

/** 光る板で作るスタジオ。金属とガラスには「明るい板と暗い隙間」が要る。板は [幅, 高さ, [x,y,z], 色, 強さ]、全部が原点を向く */
export const BOARDS = {
  product: [[2.6, 8, [-5, 2, 3.4], '#fff3e4', 7], [.5, 8, [3.6, 1.6, 4.6], '#eef4ff', 7], [4.4, 6, [5.6, 1.2, -.6], '#e2edff', 3], [5.5, 2.4, [0, 6.4, -.6], '#ffffff', 3]],
  soft: [[8, 5, [0, 7, 1], '#ffffff', 3], [6, 6, [-7, 2, 2], '#fff6ea', 1.8], [4, 6, [7, 2, 1], '#e8f0ff', 1]],
  edge: [[.7, 9, [-4.6, 1, -3], '#ffffff', 12], [.7, 9, [4.6, 1, -3], '#dfe9ff', 12], [6, .8, [0, 6, 1.5], '#ffffff', 5]],
};
export function studio(s, { boards = BOARDS.product, dark = '#0a0c0d', floor = '#565a5c', size = 256, background = false } = {}) {
  const { T } = s, room = new T.Scene(), vs = 'varying vec2 v;varying vec3 p;void main(){v=uv;p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', col = (c, k = 1) => ({ value: new T.Color(c).multiplyScalar(k) });
  const add = (g, u, f, side) => room.add(new T.Mesh(g, new T.ShaderMaterial({ side, uniforms: u, vertexShader: vs, fragmentShader: 'varying vec2 v;varying vec3 p;' + f }))) && room.children.at(-1);
  add(new T.SphereGeometry(20, 32, 24), { a: col(dark), b: col(floor) }, 'uniform vec3 a,b;void main(){gl_FragColor=vec4(mix(a,b,smoothstep(-.05,-.6,p.y)),1.);}', T.BackSide);
  for (const [w, h, at, c, k] of boards) { const m = add(new T.PlaneGeometry(w, h), { c: col(c, k) }, 'uniform vec3 c;void main(){vec2 q=abs(v*2.-1.);float e=smoothstep(1.,.9,q.x)*smoothstep(1.,.9,q.y);gl_FragColor=vec4(c*mix(1.,.5,dot(q,q)*.5)*mix(.15,1.,e),1.);}', T.DoubleSide); m.position.set(...at); m.lookAt(0, 0, 0); }
  const g = new T.PMREMGenerator(s.renderer), env = s.own(g.fromScene(room, 0, .1, 50, { size })).texture; g.dispose();
  room.traverse(m => { m.geometry?.dispose(); m.material?.dispose(); }); s.scene.environment = env; if (background) s.scene.background = env; return env;
}

/** 接地影。床の下から見上げて、床に近い物ほど濃く写し、ぼかす。形が動いたら update() を呼ぶ */
export function contact(s, { size = [4, 4], height = 1, blur = 1, dark = .55, color = '#000000', at = [0, 0, 0], px = 512 } = {}) {
  const { T, renderer: R, scene } = s, [w, d] = size, rt = [0, 1].map(() => s.own(new T.WebGLRenderTarget(px, px, { type: T.HalfFloatType })));
  const cam = new T.OrthographicCamera(-w / 2, w / 2, d / 2, -d / 2, 0, height); cam.rotation.x = Math.PI / 2; cam.position.set(...at);
  const depth = s.own(new T.ShaderMaterial({ side: T.DoubleSide, depthTest: false, blending: T.CustomBlending, blendEquation: T.MaxEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor,
    vertexShader: 'void main(){vec3 transformed=position;\n#include <project_vertex>\n}', fragmentShader: 'void main(){float a=1.-gl_FragCoord.z;gl_FragColor=vec4(a,a*a*a,a,1.);}' }));
  const blurPass = pass(s, 'uniform sampler2D t;uniform vec2 d;void main(){vec4 c=vec4(0);float n=0.;for(int i=-8;i<=8;i++){float g=exp(-float(i*i)/24.);c.r+=g*texture2D(t,v+d*float(i)).r;c.g+=g*texture2D(t,v+d*float(i)*.22).g;n+=g;}gl_FragColor=vec4(c.rgb/n,1.);}', { t: { value: null }, d: { value: new T.Vector2() } });
  const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: rt[0].texture }, c: { value: new T.Color(color) }, k: { value: dark } },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 v;uniform sampler2D t;uniform vec3 c;uniform float k;void main(){vec4 q=texture2D(t,vec2(v.x,1.-v.y));vec2 e=smoothstep(1.,.75,abs(v*2.-1.));gl_FragColor=vec4(c,(q.r*.55+q.g*.6)*k*e.x*e.y);\n#include <colorspace_fragment>\n}' });
  const plane = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), mat); plane.position.set(at[0], at[1] + .001, at[2]); plane.renderOrder = -1; plane.userData.ground = true; scene.add(plane);
  const update = () => {
    const hide = []; scene.traverse(x => { if (x.visible && (x.userData.ground || x.isLine || x.isPoints || x.isSprite)) { x.visible = false; hide.push(x); } });
    const bg = scene.background, au = R.shadowMap.autoUpdate; scene.background = null; R.shadowMap.autoUpdate = false; scene.overrideMaterial = depth; R.setRenderTarget(rt[0]); R.clear(); R.render(scene, cam);
    scene.overrideMaterial = null; scene.background = bg; R.shadowMap.autoUpdate = au; hide.forEach(x => { x.visible = true; });
    for (const k of [1, .45]) { const r = blur * k * .011; blurPass.u.t.value = rt[0].texture; blurPass.u.d.value.set(r / w * 4, 0); blurPass.to(rt[1]); blurPass.u.t.value = rt[1].texture; blurPass.u.d.value.set(0, r / d * 4); blurPass.to(rt[0]); }
    R.setRenderTarget(null);
  };
  return { update, plane, material: mat };
}

/** 全画面の1枚を描く。背景シェーダと後処理の土台。fragment では varying vec2 v（0〜1）が使える */
export function pass(s, fragment, uniforms = {}, extra = {}) {
  const { T } = s, m = s.own(new T.ShaderMaterial({ depthTest: false, depthWrite: false, blending: T.NoBlending, uniforms, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;\n' + fragment, ...extra }));
  const q = new T.Mesh(s.own(new T.PlaneGeometry(2, 2)), m), sc = new T.Scene(), c = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); q.frustumCulled = false; sc.add(q);
  return { material: m, u: m.uniforms, to(target = null) { s.renderer.setRenderTarget(target); s.renderer.render(sc, c); } };
}

/** 止まった絵を何枚も重ねて仕上げる。縁がなめらかになり、灯りを少しずつ動かせば面光源の柔らかい影になる。
    each(i, n, [a, b]) で灯りをずらす。触っている間は1枚だけ、手を離すと重ねる */
export function still(s, { samples = 48, each } = {}) {
  const { T, renderer: R } = s, opt = { type: T.HalfFloatType }, one = s.own(new T.WebGLRenderTarget(1, 1, { ...opt, samples: 4 })), sum = s.own(new T.WebGLRenderTarget(1, 1, { ...opt, type: T.FloatType, depthBuffer: false }));
  const add = pass(s, 'uniform sampler2D t;uniform float k;void main(){gl_FragColor=texture2D(t,v)*k;}', { t: { value: one.texture }, k: { value: 1 } }, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, toneMapped: false });
  const out = pass(s, 'uniform sampler2D t;uniform float n;void main(){vec4 c=texture2D(t,v)/n;gl_FragColor=vec4(c.rgb/max(c.a,1e-4),c.a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor.rgb*=c.a;}', { t: { value: sum.texture }, n: { value: 1 } });
  const float = R.extensions.has('EXT_float_blend') && R.extensions.has('EXT_color_buffer_float'); if (!float) sum.texture.type = T.HalfFloatType;
  let i = 0; const goal = () => samples, h = (n, b) => { let f = 1, r = 0; for (; n; n = Math.floor(n / b)) r += (f /= b) * (n % b); return r; };
  s.size(() => { one.setSize(s.canvas.width, s.canvas.height); sum.setSize(s.canvas.width, s.canvas.height); i = 0; });
  s.render = () => {
    if (SHOT.has('stats')) i = 0; else if (i >= goal()) return out.to(null);
    const a = h(i + 1, 2), b = h(i + 1, 3); each?.(i, samples, [a, b]); s.view(i ? a - .5 : 0, i ? b - .5 : 0);
    R.setRenderTarget(one); R.clear(); R.render(s.scene, s.camera);
    if (!i) { R.setRenderTarget(sum); R.clear(); } const ac = R.autoClear; R.autoClear = false; add.to(sum); R.autoClear = ac;
    out.u.n.value = ++i; out.to(null);
  };
  return { reset() { i = 0; }, get more() { return i < goal(); } };
}

/** 書体が届くのを待つ（canvas に字を描く前）。例: await fonts(['700 80px "Zen Old Mincho"'], '珈琲') */
export const fonts = (list, text = 'あア亜A1', ms = 4000) => later(Promise.all(list.map(f => document.fonts.load(f, text))), ms, '書体').catch(() => {});
/** 絵を canvas で描いて貼る。色の絵だけ color:true（粗さ・凹凸は false） */
export function paint(s, w, h, draw, { color = true, repeat = null, ...rest } = {}) {
  const { T } = s, c = Object.assign(document.createElement('canvas'), { width: w, height: h }); draw(c.getContext('2d'), w, h);
  const t = s.own(new T.CanvasTexture(c)); t.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 8; if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...repeat); } return Object.assign(t, rest);
}
/** 旋盤の形。断面 [半径, 高さ] の角を r だけ丸めて回す。角が丸くないと光を拾わない */
export function lathe(s, pts, r = .02, seg = 96) {
  const { T } = s, V = p => new T.Vector2(...p), out = [];
  pts.forEach((p, i) => {
    const a = pts[i - 1], b = pts[i + 1]; if (!a || !b) return out.push(V(p));
    const P = V(p), A = V(a).sub(P), B = V(b).sub(P), q = Math.min(r, A.length() * .45, B.length() * .45); A.setLength(q).add(P); B.setLength(q).add(P);
    for (let k = 0; k <= 5; k++) { const t = k / 5, u = 1 - t; out.push(new T.Vector2(u * u * A.x + 2 * u * t * P.x + t * t * B.x, u * u * A.y + 2 * u * t * P.y + t * t * B.y)); }
  });
  const g = new T.LatheGeometry(out, seg), uv = g.attributes.uv, n = out.length, l = [0];      // 元の uv は点の番号順で、丸めた角だけ絵が詰まる。長さの順に直す
  for (let i = 1; i < n; i++) l.push(l[i - 1] + out[i].distanceTo(out[i - 1])); for (let i = 0; i < uv.count; i++) uv.setY(i, l[i % n] / l[n - 1]);
  return g;
}
