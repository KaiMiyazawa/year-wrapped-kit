# カードで使う部品

新しいカードは [`cards/_template.html`](../cards/_template.html) を写して始めます。平らな絵（canvas か SVG）で十分です。3D は、質感や影が見せ場になるときだけ使います。

## core.js（全カード共通）

| 名前 | 使い方 |
| --- | --- |
| `card(秒, t => {…})` | 1枚に1回だけ呼ぶ。`t` 秒の絵を描く関数を渡す |
| `seg(t, a, b, 曲線)` | `t` が a→b の間に 0→1。曲線は `out`（既定）・`inout`・`inn`・`lin`・`back`（行き過ぎて戻る）・`bounce`（弾む） |
| `rng(種)` | 毎回同じ並びの乱数。`Math.random` の代わり |
| `mix(a, b, p)`・`clamp(x, 0, 1)`・`sum(配列)`・`comma(数)` | 混ぜる・範囲に収める・合計・3桁の区切り |
| `need('名前', 値, 下限, 上限)` | 範囲の外なら、理由を出して止まる |
| `fit(要素, 幅)`・`fitPx(…)` | 字を枠に収める |
| `rise(要素, t, 始まり)` | 字を下から出す |
| `gl(canvas)` | three.js の描画器 `{ T, r }` を作る。importmap が要る（`cards/goals.html` の頭） |
| `window.COUNT = 数` | 描いた物の数。`sheet` を打つと表示される |

## kit.js・glyph.js（3D のときだけ）

- `studio(…)`: 金属やつやのある物を、スタジオの光で照らす。使い方は `cards/goals.html` と `cards/receipt.html`。
- `glyph(…)`: 日本語の書体を立体の形にする。
- `kit.js` の `mount` などは Web ページ用で、カードでは使わない。

## 見本の技法

| 見たい技法 | カード |
| --- | --- |
| 平らな絵、水面、厚みの付け方 | `hours` |
| ドット絵、たくさんの小さな物 | `episodes` |
| 1画素ずつ彫る木版 | `walk` |
| 3D で、同じ物を大量に並べる | `orders`・`commits` |
| 3D で、つやと金属 | `goals`・`zero` |
| 紙の曲がりと印字 | `receipt` |
