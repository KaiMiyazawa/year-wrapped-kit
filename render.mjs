// node render.mjs sheet [id...] [--at 0,.3,1]  時刻を並べた1枚の画像 out/sheet/<id>.jpg（これを見て直す）
// node render.mjs video [id...] [--jobs 1]     out/cards/NN-<id>.mp4
// node render.mjs player|join                   out/player.html ／ all.mp4 と story-N.mp4（59秒以内に分けたもの）
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readdirSync, readFileSync, existsSync, rmSync } from 'node:fs';
import http from 'node:http'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const stop = why => { console.error(why); process.exit(1); };
const { chromium } = await import('playwright').catch(() => stop('準備がまだ。このフォルダで npm install を打つ'));
for (const c of ['ffmpeg', 'ffprobe']) try { execFileSync(c, ['-version'], { stdio: 'ignore' }); } catch { stop(`${c} が見つからない。README の「準備」を見る`); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out'), LOCAL = path.join(HERE, 'data.local.js'), FPS = 30;
const av = process.argv.slice(2), mode = av.shift(), opt = {}, ids = [];
while (av.length) { const a = av.shift(); a.startsWith('--') ? opt[a.slice(2)] = av.shift() : ids.push(a); }
export const LIST = JSON.parse(readFileSync(`${HERE}/list.json`, 'utf8'));
const LOCK = path.join(os.tmpdir(), 'year-wrapped-kit-browser.lock');
const alive = p => { try { process.kill(p, 0); return true; } catch { return false; } };
async function lock() {
  for (let i = 0; ; i++) {
    try { mkdirSync(LOCK); writeFileSync(`${LOCK}/pid`, String(process.pid)); break; } catch {
      let p = 0; try { p = +readFileSync(`${LOCK}/pid`, 'utf8'); } catch {}
      if (p ? !alive(p) : i > 20) { rmSync(LOCK, { recursive: true, force: true }); continue; }
      if (i === 0) console.error('ブラウザの順番待ち'); if (i > 1200) throw new Error('順番待ちが長すぎる'); await new Promise(r => setTimeout(r, 500));
    }
  }
}
process.on('exit', () => { try { if (+readFileSync(`${LOCK}/pid`, 'utf8') === process.pid) rmSync(LOCK, { recursive: true, force: true }); } catch {} });
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(130));
const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg' };
const no = id => String(LIST.findIndex(c => c.id === id) + 1).padStart(2, '0');
async function browser() {
  const srv = http.createServer((q, s) => { let f = path.join(HERE, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f === path.join(HERE, 'data.js') && existsSync(LOCAL)) f = LOCAL; if (!f.startsWith(HERE) || !existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': MIME[f.split('.').pop()] ?? 'application/octet-stream' }); s.end(readFileSync(f)); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); await lock();
  const b = await chromium.launch({ args: [...(process.platform === 'darwin' ? ['--use-angle=metal'] : []), '--enable-gpu', '--ignore-gpu-blocklist'] }).catch(e => stop(/Executable doesn't exist/.test(e.message) ? '描画用のブラウザがまだ。npx playwright install --only-shell chromium を打つ' : e.message));
  return { b, base: `http://127.0.0.1:${srv.address().port}/cards/`, end: async () => { await b.close(); srv.close(); } };
}
async function open(B, id) {
  const p = await B.b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 }), err = [];
  p.on('pageerror', e => err.push(e.message)); p.on('console', m => m.type() === 'error' && err.push(m.text())); p.on('requestfailed', r => err.push('読めない ' + r.url().slice(0, 120)));
  const broke = new Promise((_, no) => p.on('pageerror', no)); broke.catch(() => {});   // data.js の数が範囲の外なら、待たずに知らせる
  await p.goto(`${B.base}${id}.html?frame=1`); await Promise.race([broke, p.waitForFunction(() => window.READY, null, { timeout: 45000 })]).catch(() => { throw new Error(`${id}: 描けない ${err.join(' / ')}`); });
  p.err = err; return p;
}
const draw = (p, t) => p.evaluate(async t => { await window.renderAt(t); }, t);
async function sheet() {
  const B = await browser(); mkdirSync(`${OUT}/sheet`, { recursive: true }); let bad = 0;
  for (const id of ids.length ? ids : LIST.map(c => c.id)) try {
    const p = await open(B, id), D = await p.evaluate(() => window.DUR), at = opt.at ? opt.at.split(',').map(Number) : [.1, .5, 1.1, 2, 3.2, D - .04], t0 = Date.now(), fs = [];
    for (const [i, t] of at.entries()) { await draw(p, t); const f = `${OUT}/sheet/.${id}-${i}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 88 }); fs.push(f); }
    const ms = (Date.now() - t0) / at.length, n = await p.evaluate(() => window.COUNT);
    execFileSync('ffmpeg', ['-y', '-v', 'error', ...fs.flatMap(f => ['-i', f]), '-filter_complex', fs.map((_, i) => `[${i}]scale=540:-1[a${i}]`).join(';') + ';' + (fs.length > 1 ? fs.map((_, i) => `[a${i}]`).join('') + `xstack=inputs=${fs.length}:layout=${fs.map((_, i) => `${(i % 3) * 548}_${Math.floor(i / 3) * 968}`).join('|')}:fill=gray` : '[a0]null'), '-frames:v', '1', `${OUT}/sheet/${id}.jpg`]);
    fs.forEach(f => rmSync(f)); console.log(`${id} ${D}秒 1コマ${ms | 0}ms${n == null ? '' : `  描いた数 ${n}`}${p.err.length ? '  ✗ ' + p.err.slice(0, 4).join(' / ') : ''}  ${OUT}/sheet/${id}.jpg`); bad += p.err.length; await p.close();
  } catch (e) { bad++; console.log(`✗ ${id}: ${e.message}`); }
  await B.end(); process.exitCode = bad ? 1 : 0;
}
async function video() {
  const B = await browser(); mkdirSync(`${OUT}/cards`, { recursive: true }); const q = [...(ids.length ? ids : LIST.map(c => c.id))], T0 = Date.now();
  const work = async () => { for (let id; (id = q.shift());) try {
    const p = await open(B, id), D = await p.evaluate(() => window.DUR), out = `${OUT}/cards/${no(id)}-${id}.mp4`;
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '30', '-i', '-', '-f', 'lavfi', '-t', String(D), '-i', 'anullsrc=r=44100:cl=stereo', '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-r', '30', '-c:a', 'aac', '-shortest', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    for (let f = 0, n = Math.round(D * FPS); f < n; f++) { await draw(p, f / FPS); if (!ff.stdin.write(await p.screenshot({ type: 'jpeg', quality: 95 }))) await new Promise(r => ff.stdin.once('drain', r)); }
    ff.stdin.end(); await new Promise((ok, ng) => ff.on('close', c => c ? ng(new Error('ffmpeg ' + c)) : ok())); console.log(`${no(id)}-${id} ${((Date.now() - T0) / 1000) | 0}s${p.err.length ? ' ✗ ' + p.err[0] : ''}`); await p.close();
  } catch (e) { console.log(`✗ ${id}: ${e.message}`); process.exitCode = 1; } };
  await Promise.all(Array.from({ length: +(opt.jobs ?? 1) }, work)); await B.end();
}
const dur = f => +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString();
function join() {
  const dir = `${OUT}/cards`, files = readdirSync(dir).filter(f => f.endsWith('.mp4')).sort();
  for (const f of readdirSync(OUT)) if (/^story-\d+\.mp4$/.test(f)) rmSync(`${OUT}/${f}`);
  const cat = (n, o) => { writeFileSync(`${OUT}/list.txt`, n.map(x => `file '${dir}/${x}'`).join('\n')); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', `${OUT}/list.txt`, '-c', 'copy', '-movflags', '+faststart', o]); console.log(path.basename(o), n.length + '枚', dur(o).toFixed(1) + 's'); };
  cat(files, `${OUT}/all.mp4`); let part = [], len = 0, k = 1;
  for (const f of files) { const d = dur(`${dir}/${f}`); if (len + d > 59 && part.length) { cat(part, `${OUT}/story-${k++}.mp4`); part = []; len = 0; } part.push(f); len += d; }
  if (part.length) cat(part, `${OUT}/story-${k}.mp4`); rmSync(`${OUT}/list.txt`);
}
function player() {
  const L = LIST.map((c, i) => ({ n: i + 1, ...c, file: `cards/${no(c.id)}-${c.id}.mp4` })).filter(c => existsSync(`${OUT}/${c.file}`));
  if (!L.length) throw new Error('先に node render.mjs video で動画を作る');
  writeFileSync(`${OUT}/player.html`, readFileSync(`${HERE}/player.html`, 'utf8').replace('/*LIST*/[]', JSON.stringify(L))); console.log('player', L.length);
}
await ({ sheet, video, join, player }[mode] ?? (() => { console.log('sheet | video | join | player'); process.exitCode = 2; }))();
