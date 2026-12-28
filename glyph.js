/* 日本語の書体 → 立体の形。何に使う: 看板・題字・ロゴの立体文字。TextGeometry は専用の JSON が要り、日本語は数 MB になる。
   これは Web フォントを canvas に描いて輪郭をなぞるので、CSS で使える書体なら何でもよく、追加の読み込みは 0。
   変える所: px（なぞる細かさ。320 で看板、600 で寄り）、fine（点を減らす強さ）。  重さ: 1字 約 10〜30ms、点は 60〜250 個。
   出典: 自作（marching squares ＋ Ramer–Douglas–Peucker）。書体の条件は別に見る（Google Fonts の OFL は立体にしてよい） */

/** @returns {{shapes: THREE.Shape[], width: number}} 字の高さ 1 を基準にした形。y は上が正、下端の線が 0 */
export function glyph(T, char, font = '700 100px "Noto Sans JP"', { px = 360, fine = .28 } = {}) {
  const pad = 24, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), f = font.replace(/[\d.]+px/, px + 'px');
  g.font = f; const adv = g.measureText(char).width, W = c.width = Math.ceil(adv + pad * 2 + px * .2), H = c.height = Math.ceil(px * 1.4) + pad * 2, base = pad + px * 1.05, ox = pad + px * .1;
  g.font = f; g.fillStyle = '#fff'; g.fillText(char, ox, base);
  const d = g.getImageData(0, 0, W, H).data, a = (x, y) => d[4 * (y * W + x) + 3] / 255, next = new Map(), key = (x, y) => `${x.toFixed(3)},${y.toFixed(3)}`;
  /* 半分の濃さの線をなぞる。薄さの値で点をずらすので、段がつかない */
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const A = a(x, y), B = a(x + 1, y), C = a(x + 1, y + 1), D = a(x, y + 1), n = (A > .5) | (B > .5) << 1 | (C > .5) << 2 | (D > .5) << 3; if (!n || n === 15) continue;
    const t = (p, q) => (.5 - p) / (q - p), N = [x + t(A, B), y], E = [x + 1, y + t(B, C)], S = [x + t(D, C), y + 1], O = [x, y + t(A, D)];
    for (const [p, q] of ({ 1: [[O, N]], 2: [[N, E]], 3: [[O, E]], 4: [[E, S]], 5: [[O, N], [E, S]], 6: [[N, S]], 7: [[O, S]], 8: [[S, O]], 9: [[S, N]], 10: [[N, E], [S, O]], 11: [[S, E]], 12: [[E, O]], 13: [[E, N]], 14: [[N, O]] })[n]) next.set(key(...p), q.concat(key(...q)));
  }
  const rings = []; while (next.size) { let k = next.keys().next().value, r = []; while (next.has(k)) { const q = next.get(k); next.delete(k); r.push([q[0], q[1]]); k = q[2]; } if (r.length > 8) rings.push(r); }
  const rdp = (p, e) => { let m = 0, at = 0; const [x, y] = p[0], [X, Y] = p.at(-1), L = Math.hypot(X - x, Y - y) || 1e-9; for (let i = 1; i < p.length - 1; i++) { const v = Math.abs((X - x) * (y - p[i][1]) - (x - p[i][0]) * (Y - y)) / L; if (v > m) { m = v; at = i; } } return m > e ? rdp(p.slice(0, at + 1), e).slice(0, -1).concat(rdp(p.slice(at), e)) : [p[0], p.at(-1)]; };
  const thin = r => { let far = 0, k = 0; r.forEach((p, i) => { const v = Math.hypot(p[0] - r[0][0], p[1] - r[0][1]); if (v > far) { far = v; k = i; } }); return rdp(r.slice(0, k + 1), fine).slice(0, -1).concat(rdp(r.slice(k).concat([r[0]]), fine).slice(0, -1)); };
  const area = r => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2, inside = (p, r) => { let o = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) o = !o; return o; };
  const v = p => new T.Vector2((p[0] - ox) / px, (base - p[1]) / px), all = rings.map(thin).filter(r => r.length > 2 && Math.abs(area(r)) > 6).map(r => ({ r, a: Math.abs(area(r)) })).sort((p, q) => q.a - p.a), solid = [];
  /* 大きい輪から順に: 中に含む輪の数が偶数なら字、奇数なら穴 */
  for (const o of all) { const over = all.filter(q => q.a > o.a && inside(o.r[0], q.r)); if (over.length % 2 === 0) { o.s = new T.Shape(o.r.map(v)); solid.push(o); } else { const parent = over.at(-1); parent.s?.holes.push(new T.Path(o.r.map(v))); } }
  return { shapes: solid.map(o => o.s), width: adv / px };
}
