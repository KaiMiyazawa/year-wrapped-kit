// 全カード共通の土台。各カードは cards/<id>.html 1枚で完結し、card(秒, 描く関数) を1回だけ呼ぶ。
// 絵は全部「時刻 t（秒）の関数」。前のコマの状態・Math.random・Date・CSS の自動再生に頼らない（コマごとに撮るため）。
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, p) => a + (b - a) * p;
/** t が a→b の間に 0→1。e は下の曲線 */
export const seg = (t, a, b, e = out) => e(clamp((t - a) / (b - a)));
export const lin = x => x, out = x => 1 - (1 - x) ** 4, inout = x => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2, inn = x => x ** 3;
/** 行き過ぎて戻る（物が着く・判子を押すときだけ） */
export const back = x => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;
/** 物が落ちて弾む */
export const bounce = x => { const n = 7.5625, d = 2.75; return x < 1 / d ? n * x * x : x < 2 / d ? n * (x -= 1.5 / d) * x + .75 : x < 2.5 / d ? n * (x -= 2.25 / d) * x + .9375 : n * (x -= 2.625 / d) * x + .984375; };
export const rng = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const comma = v => Math.round(v).toLocaleString('en-US');
export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const sum = a => a.reduce((x, y) => x + y, 0);
/** data.js の数が範囲に入っているか。外れていたら、名前を出して止まる */
export const need = (name, v, lo, hi) => { if (!(typeof v === 'number' && v >= lo && v <= hi)) throw new Error(`data.js の ${name} は ${comma(lo)}〜${comma(hi)} にする（今は ${v}）`); return v; };
/** 要素の中の字が max px より広ければ、字を小さくして収める（改行させない要素に使う。書体を読んだ後で呼ぶ。数え上げる数は、桁や小数がいちばん長くなる字で合わせる） */
export const fit = (el, max) => { const r = document.createRange(); r.selectNodeContents(el); const w = r.getBoundingClientRect().width; if (w > max) el.style.fontSize = parseFloat(getComputedStyle(el).fontSize) * max / w + 'px'; };
/** canvas 版。font(px) は書体の指定を返す関数。max に収まる px を返す */
export const fitPx = (g, text, font, px, max) => { g.font = font(px); return px * Math.min(1, max / (g.measureText(text).width || 1)); };
/** 要素を 透明→見える＋y px 下から。時刻で決まる */
export const rise = (el, t, a, d = .45, y = 28) => { const p = seg(t, a, a + d); el.style.opacity = p; el.style.transform = `translateY(${(1 - p) * y}px)`; };

export async function card(dur, draw, { ready } = {}) {
  window.DUR = dur; window.ERR = [];
  addEventListener('error', e => window.ERR.push(e.message)); addEventListener('unhandledrejection', e => window.ERR.push(String(e.reason)));
  await ready;
  await draw(dur - .01); await document.fonts.ready; await new Promise(r => setTimeout(r, 300)); await document.fonts.ready;   // 使う字形を全部読ませる
  window.renderAt = draw; await draw(0);
  if (!new URLSearchParams(location.search).has('frame')) {
    const fit = () => { const k = Math.min(innerWidth / 1080, innerHeight / 1920); document.body.style.zoom = k; }; fit(); addEventListener('resize', fit);
    const t0 = performance.now(); const loop = async n => { await draw(((n - t0) / 1000) % (dur + .4) > dur ? dur - .01 : ((n - t0) / 1000) % (dur + .4)); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  }
  window.READY = true;
}

/** three の描画器を 1080×1920 で作る。使う前に importmap が要る（各カードの頭を見る）。毎コマ r.render(scene, camera) を自分で呼ぶ */
export async function gl(canvas, { w = 1080, h = 1920, shadows = true, tone = 'Neutral', exposure = 1 } = {}) {
  const T = await import('three');
  const r = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1); r.setSize(w, h, false); r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T[tone + 'ToneMapping']; r.toneMappingExposure = exposure;
  r.shadowMap.enabled = shadows; r.shadowMap.type = T.PCFShadowMap; r.setClearColor(0, 0);
  return { T, r };
}
