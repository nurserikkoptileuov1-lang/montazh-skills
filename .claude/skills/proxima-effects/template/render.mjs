// Берёт media/cut.mp4, рисует поверх графику из video.html, сводит голос + звуки + музыку и отдаёт готовый mp4.
// node render.mjs stills 2 7.5 12   -> work/still_*.jpg (проверить кадры)
// node render.mjs part 40 50        -> out/кусок.mp4 (проверить отрезок со звуком)
// node render.mjs full              -> out/готово.mp4 (рисует кусками по 10 с; оборвалось — запусти ещё раз, продолжит с того же места)
// node render.mjs fix 26 33         -> после правки сцены: перерисовать только 26–33 с и заново собрать out/готово.mp4
// Музыка (по желанию): media/music.mp3 или work/music.wav (node music.mjs <сек>).
// Настройки (переменные окружения): MUSIC=0.06 — громкость музыки, PAGES=2 — сколько Chrome сразу (меньше = меньше памяти), CRF=18 — качество.
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { pathToFileURL } from 'url';
import { execFileSync } from 'child_process';

const [mode = 'stills', ...args] = process.argv.slice(2);
const FPS = 30, SRC = 'media/cut.mp4', W = 1920, H = 1080, SR = 48000, CHUNK = 300;      // CHUNK — длина куска в кадрах
const PAGES = +(process.env.PAGES || Math.max(1, Math.min(4, Math.floor(os.freemem() / 1.5e9))));
const die = m => { console.error(m); process.exit(1); };
if (!['stills', 'part', 'full', 'fix'].includes(mode)) die('Режимы: stills, part, full, fix. Примеры — в начале render.mjs.');
if (!fs.existsSync(SRC)) die('Нет media/cut.mp4 — сначала подготовь видео: scripts/prepare.py (уже нарезанное) или scripts/cut_wide.py (сырое).');
if (!fs.existsSync('video.html')) die('Нет video.html — запускай из папки проекта (где лежит template).');
fs.mkdirSync('work', { recursive: true }); fs.mkdirSync('out', { recursive: true });

const ff = a => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: ['ignore', 'ignore', 'inherit'] });
const probe = a => execFileSync('ffprobe', ['-v', 'error', ...a, '-of', 'csv=p=0', SRC]).toString().trim();
const SRCDUR = parseFloat(probe(['-select_streams', 'v:0', '-show_entries', 'stream=duration'])) || parseFloat(probe(['-show_entries', 'format=duration']));
const HAS_AUDIO = !!probe(['-select_streams', 'a', '-show_entries', 'stream=index']);
// граф ffmpeg: короткий передаём строкой (понимает любой ffmpeg), длинный — файлом (ffmpeg 7+)
const graph = g => { if (g.length < (process.platform === 'win32' ? 8000 : 100000)) return ['-filter_complex', g]; fs.writeFileSync('work/_graph.txt', g); return ['-/filter_complex', 'work/_graph.txt']; };

const LA = process.env.LOCALAPPDATA, HOME = os.homedir();
const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  LA && path.join(LA, 'Google/Chrome/Application/chrome.exe'), '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  path.join(HOME, 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(f => f && fs.existsSync(f));
if (!CHROME) die('Не нашёл Google Chrome. Установи его с google.com/chrome и запусти снова (или укажи путь в переменной CHROME).');
// у каждого потока свой Chrome: фоновые вкладки одного браузера «засыпают» и зависают на скриншотах
const browsers = [];
const open = async () => {
  const br = await puppeteer.launch({ headless: true, executablePath: CHROME, protocolTimeout: 600000,
    args: ['--allow-file-access-from-files', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
      ...(process.platform === 'linux' ? ['--no-sandbox', '--disable-dev-shm-usage'] : [])] });   // в облаке Claude (Linux, root) Chrome иначе не стартует
  browsers.push(br);
  const p = (await br.pages())[0] || await br.newPage();
  await p.setViewport({ width: W, height: H });
  p.on('pageerror', e => console.error('Ошибка на странице:', e.message));
  await p.goto(pathToFileURL(path.resolve('video.html')).href, { waitUntil: 'networkidle0' });
  await p.evaluate(() => document.fonts.ready);
  // один пиксель в углу всегда прозрачный: иначе сплошные кадры Chrome пишет без альфы, формат PNG меняется посреди ролика и ffmpeg падает
  await p.addStyleTag({ content: 'body{clip-path:polygon(0 0,100% 0,100% calc(100% - 1px),calc(100% - 1px) calc(100% - 1px),calc(100% - 1px) 100%,0 100%)}' });
  // картинки, которых нет на диске, прячем вместе с окном (иначе в кадре будет значок «битая картинка»)
  const miss = await p.evaluate(() => [...document.images].filter(i => !i.naturalWidth).map(i => { (i.closest('.fw') || i).style.visibility = 'hidden'; return i.getAttribute('src'); }));
  if (browsers.length === 1 && miss.length) console.warn('Нет картинок (положи свои файлы, пока эти места пустые): ' + [...new Set(miss)].join(', '));
  return p;
};
const page = await open();
const { SFX, ZOOMS, SPANS, CLIPS, OPT } = await page.evaluate(() => ({ SFX: window.SFX, ZOOMS: window.ZOOMS, SPANS: window.SPANS, CLIPS: window.measureClips(), OPT: window.RENDER || {} }));
const noClip = [...new Set(CLIPS.map(c => c.file))].filter(f => !fs.existsSync(f));
if (noClip.length) console.warn('Нет видео для окон (окна останутся пустыми): ' + noClip.join(', '));
CLIPS.splice(0, CLIPS.length, ...CLIPS.filter(c => fs.existsSync(c.file)));
const shot = async (p, t, file) => { await p.evaluate(t => render(t), t); await p.screenshot({ path: file, omitBackground: true, optimizeForSpeed: true }); };
const active = t => SPANS.some(([s, e]) => t >= s && t < e);
const zoomAt = t => ZOOMS.find(([s, e]) => t >= s && t < e);

// приближение как выражение ffmpeg (жёсткий «панч-ин» на время [s, e))
const zoomFilter = off => {
  const zs = ZOOMS.map(([s, e, k, x, y]) => [s - off, e - off, k, x, y]).filter(z => z[1] > 0);
  if (!zs.length) return `fps=${FPS},scale=${W}:${H},setsar=1`;
  const on = zs.map(([s, e]) => `gte(it,${s.toFixed(3)})*lt(it,${e.toFixed(3)})`);
  const Z = '1+' + zs.map(([, , k], i) => `${(k - 1).toFixed(3)}*${on[i]}`).join('+');
  const sum = j => zs.map((z, i) => `${z[j]}*${on[i]}`).join('+'), any = on.join('+');
  return `fps=${FPS},scale=${W}:${H},setsar=1,zoompan=z='${Z}':x='(iw-iw/zoom)*(${sum(3)}+0.5*(1-(${any})))':y='(ih-ih/zoom)*(${sum(4)}+0.4*(1-(${any})))':d=1:s=${W}x${H}:fps=${FPS},setpts=N/${FPS}/TB`;  // zoompan сбивает время кадров — выравниваем
};
// скруглённые углы окошка со спикером
const rounded = R => R ? `,format=yuva444p,geq=lum='lum(X,Y)':cb='cb(X,Y)':cr='cr(X,Y)':a='255*lte(hypot(max(max(${R}-X,X-(W-1-${R})),0),max(max(${R}-Y,Y-(H-1-${R})),0)),${R})'` : '';

async function still(t) {
  await shot(page, t, 'work/_ov.png');
  const z = zoomAt(t), ins = ['-ss', String(t), '-i', SRC, '-i', 'work/_ov.png'];
  const one = 'trim=end_frame=1,setpts=PTS-STARTPTS';
  const flt = [z ? `[0:v]${one},scale=${W}:${H},crop=iw/${z[2]}:ih/${z[2]}:(iw-iw/${z[2]})*${z[3]}:(ih-ih/${z[2]})*${z[4]},scale=${W}:${H},setsar=1[b0]` : `[0:v]${one},scale=${W}:${H},setsar=1[b0]`];
  let last = 'b0', k = 2;
  const gfx = () => { flt.push(`[1:v]format=rgba[ovl]`, `[${last}][ovl]overlay=format=auto[g0]`); last = 'g0'; };
  if (OPT.clipsOver) gfx();
  CLIPS.filter(c => t >= c.on && t < c.off).forEach(c => {
    let { x, y, w, h } = c; const sh = c.shrink || 0;
    if (sh && t < c.on + sh) { let q = (t - c.on) / sh; q = q * q * (3 - 2 * q); w = 2 * Math.trunc((W + (w - W) * q) / 2); h = 2 * Math.trunc((H + (h - H) * q) / 2); x = Math.round(c.x * (W - w) / (W - c.w)); y = Math.round(c.y * (H - h) / (H - c.h)); }
    ins.push('-ss', String(c.from + t - c.on), '-i', c.file);
    flt.push(`[${k}:v]${one},scale=${w}:${h},setsar=1${rounded(sh && t < c.on + sh ? 0 : c.round)}[c${k}]`, `[${last}][c${k}]overlay=${x}:${y}[b${k}]`); last = `b${k}`; k++;
  });
  if (!OPT.clipsOver) gfx();
  ff([...ins, ...graph(`${flt.join(';')};[${last}]null[v]`), '-map', '[v]', '-frames:v', '1', '-q:v', '2', `work/still_${t}.jpg`]);
}

// один кусок без звука: кадры i0…i0+n-1
let pages = null, tick = () => {};
async function drawChunk(i0, n, out) {
  const a = i0 / FPS, dir = 'work/ov', DUR = n / FPS;
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  if (!pages) { await page.evaluate(() => render(-1)); await page.screenshot({ path: 'work/_blank.png', omitBackground: true }); pages = [page]; while (pages.length < PAGES) pages.push(await open()); }
  // графика рисуется только там, где есть сцены; остальное — ссылка на пустой кадр
  const todo = [];
  for (let i = 0; i < n; i++) {
    const t = (i0 + i) / FPS, f = `${dir}/o${String(i).padStart(5, '0')}.png`;
    if (active(t)) todo.push([t, f]); else { try { fs.linkSync('work/_blank.png', f); } catch { fs.copyFileSync('work/_blank.png', f); } }
  }
  await Promise.all(pages.map(async (p, k) => { for (let i = k; i < todo.length; i += pages.length) { await shot(p, ...todo[i]); tick(); } }));
  const ins = ['-ss', a.toFixed(4), '-i', SRC, '-reinit_filter', '0', '-framerate', String(FPS), '-i', `${dir}/o%05d.png`], flt = [`[0:v]${zoomFilter(a)}[b0]`];
  let last = 'b0', k = 2;
  const gfx = () => { flt.push(`[1:v]format=rgba[ovl]`, `[${last}][ovl]overlay=format=auto[g0]`); last = 'g0'; };
  if (OPT.clipsOver) gfx();
  const put = (x, y, s, e) => { flt.push(`[${last}][c${k}]overlay=${x}:${y}:enable='between(t,${s.toFixed(3)},${e.toFixed(3)})':eof_action=pass:format=auto[o${k}]`); last = `o${k}`; k++; };
  CLIPS.filter(c => c.off > a && c.on < a + DUR).forEach(c => {
    const on = c.on - a, off = c.off - a, sh = c.shrink || 0;
    if (sh && on + sh > 0) {   // окошко «сжимается» из полного кадра (размер внутри графа не меняется — кадр всегда 1920×1080 через pad)
      const s = Math.max(0, on), E = `(st(0,clip((t-(${on.toFixed(3)}))/${sh},0,1))*0+ld(0)*ld(0)*(3-2*ld(0)))`;
      ins.push('-ss', String(c.from + s - on), '-t', String(on + sh - s + 0.1), '-i', c.file);
      flt.push(`[${k}:v]fps=${FPS},format=yuva444p,setpts=PTS-STARTPTS+${s.toFixed(3)}/TB,scale=w='2*trunc((${W}+(${c.w}-${W})*${E})/2)':h='2*trunc((${H}+(${c.h}-${H})*${E})/2)':eval=frame,pad=w=${W}:h=${H}:x='${c.x}*(${W}-iw)/(${W}-${c.w})':y='${c.y}*(${H}-ih)/(${H}-${c.h})':color=black@0:eval=frame,setsar=1,format=yuva444p[c${k}]`);
      put(0, 0, s, on + sh - 0.001);
    }
    const s = Math.max(0, on + sh); if (s >= Math.min(off, DUR)) return;
    ins.push('-ss', String(c.from + s - on), '-t', String(Math.min(off, DUR) - s + 0.2), '-i', c.file);
    flt.push(`[${k}:v]fps=${FPS},scale=${c.w}:${c.h},setsar=1,setpts=PTS-STARTPTS+${s.toFixed(3)}/TB${rounded(c.round)}[c${k}]`);
    put(c.x, c.y, s, off);
  });
  if (!OPT.clipsOver) gfx();
  flt.push(`[${last}]format=yuv420p[v]`);
  ff([...ins, ...graph(flt.join(';')), '-map', '[v]', '-frames:v', String(n), '-r', String(FPS), '-c:v', 'libx264', '-crf', process.env.CRF || '18', '-preset', 'medium', '-an', out + '.tmp.mp4']);
  fs.renameSync(out + '.tmp.mp4', out); fs.rmSync(dir, { recursive: true, force: true });
}

// звук отрезка [a, a+DUR): голос + музыка (приглушается под голос) + все «вжухи/попы/удары»; vlist — список готовых кусков видео
function mux(a, DUR, vlist, OUT) {
  const mix = new Float32Array(Math.ceil((DUR + 1) * SR)), cache = {};
  let prev = -9;
  [...SFX].sort((x, y) => x[0] - y[0]).filter(([t, name]) => t >= a && t < a + DUR && fs.existsSync(`a/sfx/${name}.wav`)).forEach(([t, name, vol]) => {
    if (OPT.sfxPeak && !/^(typing|tick)/.test(name)) { if (t - prev < 0.09) return; prev = t; }        // два звука в одну долю секунды — оставляем первый
    const buf = cache[name] ??= new Float32Array(new Uint8Array(execFileSync('ffmpeg', ['-v', 'error', '-i', `a/sfx/${name}.wav`, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1e8 })).buffer);
    let pk = 0;   // вжух — пиком на событие, райзер заканчивается на нём
    if (OPT.sfxPeak && /^(w_|trans|whoosh|swish)/.test(name)) { let m = 0; for (let j = 0; j < buf.length; j += 64) { const v = Math.abs(buf[j]); if (v > m) { m = v; pk = j; } } pk = Math.min(pk, SR / 2); }
    if (OPT.sfxPeak && /^riser/.test(name)) pk = buf.length - Math.round(0.05 * SR);
    const o = Math.round((t - a) * SR) - pk;
    for (let j = Math.max(0, -o); j < buf.length && o + j < mix.length; j++) mix[o + j] += buf[j] * vol;
  });
  fs.writeFileSync('work/_sfx.f32', Buffer.from(mix.buffer));
  fs.writeFileSync('work/_list.txt', vlist.map(f => `file '${path.resolve(f).replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'));
  const D = DUR.toFixed(4), ins = ['-f', 'concat', '-safe', '0', '-i', 'work/_list.txt', '-ss', a.toFixed(4), '-t', D, '-i', SRC, '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', 'work/_sfx.f32'];
  const flt = [HAS_AUDIO ? `[1:a]aresample=${SR},asplit=2[vo][vk]` : `anullsrc=r=${SR}:cl=stereo,atrim=0:${D},asplit=2[vo][vk]`], am = ['[vo]', '[2:a]'];
  if (!HAS_AUDIO) console.warn('В media/cut.mp4 нет звука — будут только эффекты и музыка.');
  const music = ['media/music.mp3', 'media/music.wav', 'work/music_mix.wav', 'work/music.wav'].find(f => fs.existsSync(f));
  if (music) {
    const own = music === 'work/music_mix.wav';   // громкость уже расставлена по смыслу (scripts/music_env.py)
    ins.push('-stream_loop', '-1', '-i', music);
    flt.push(`[3:a]atrim=${a.toFixed(4)}:${(a + DUR).toFixed(4)},asetpts=PTS-STARTPTS,volume=${process.env.MUSIC || (own ? 1 : 0.09)}${own ? '' : `,afade=t=in:d=1,afade=t=out:st=${Math.max(0, DUR - 2).toFixed(2)}:d=2`}[mu0]`,
      own ? '[vk]anullsink;[mu0]anull[mu]' : `[mu0][vk]sidechaincompress=threshold=0.02:ratio=5:attack=20:release=500[mu]`);
    am.push('[mu]');
  } else flt.push('[vk]anullsink');
  flt.push(`${am.join('')}amix=inputs=${am.length}:normalize=0:duration=longest,atrim=0:${D},loudnorm=I=-14:TP=-1.5[a]`);
  ff([...ins, ...graph(flt.join(';')), '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-ar', String(SR), '-b:a', '192k', '-t', D, '-movflags', '+faststart', OUT]);
  fs.rmSync('work/_sfx.f32', { force: true });
}

const TOTAL = Math.round(SRCDUR * FPS), t0 = Date.now();
const progress = frames => { let d = 0; tick = () => { if (++d % 30 === 0 || d === frames) { const left = (frames - d) / (d / ((Date.now() - t0) / 1000)); process.stdout.write(`\rграфика: ${Math.round(d / frames * 100)}% (~${left < 90 ? Math.ceil(left) + ' с' : Math.ceil(left / 60) + ' мин'} осталось)      `); } }; };
const countActive = (i0, n) => { let c = 0; for (let i = i0; i < i0 + n; i++) if (active(i / FPS)) c++; return c; };

if (mode === 'stills') {
  const ts = args.map(Number).filter(t => t >= 0 && t < SRCDUR);
  if (ts.length < args.length) console.warn(`Видео длится ${SRCDUR.toFixed(1)} с — кадры за его концом пропускаю.`);
  for (const t of ts) await still(t);
  console.log('Кадры: ' + ts.map(t => `work/still_${t}.jpg`).join(', '));
} else if (mode === 'part') {
  const i0 = Math.round((+args[0] || 0) * FPS), n = Math.min(TOTAL, Math.round((+args[1] || 10) * FPS)) - i0;
  if (n <= 0) die('Отрезок пустой: node render.mjs part <с какой секунды> <по какую>.');
  progress(countActive(i0, n)); await drawChunk(i0, n, 'work/_part.mp4');
  console.log('\nсвожу звук…'); mux(i0 / FPS, n / FPS, ['work/_part.mp4'], 'out/кусок.mp4');
  console.log('Готово: out/кусок.mp4');
} else {
  // full / fix: куски по 10 секунд лежат в work/seg и не рисуются заново, пока не изменились сцены, стили или видео
  const SEG = 'work/seg', st = fs.statSync(SRC), h = crypto.createHash('md5').update(`${st.size}:${Math.round(st.mtimeMs)}:${process.env.CRF || 18}`);
  fs.readdirSync('.').filter(f => /\.(html|css|js)$/.test(f)).sort().forEach(f => h.update(f).update(fs.readFileSync(f)));
  const key = h.digest('hex'), keyFile = `${SEG}/_state.txt`, old = fs.existsSync(keyFile) ? fs.readFileSync(keyFile, 'utf8') : '';
  fs.mkdirSync(SEG, { recursive: true });
  const parts = []; for (let i0 = 0; i0 < TOTAL; i0 += CHUNK) parts.push({ i0, n: Math.min(CHUNK, TOTAL - i0), f: `${SEG}/${String(i0 / CHUNK).padStart(4, '0')}.mp4` });
  let redo = p => !fs.existsSync(p.f);
  if (mode === 'fix') {
    const [a, b] = args.map(Number); if (!(b > a)) die('Напиши, какие секунды перерисовать: node render.mjs fix 26 33');
    if (parts.every(redo)) die('Готовых кусков ещё нет — сначала node render.mjs full.');
    parts.filter(p => p.i0 / FPS < b && (p.i0 + p.n) / FPS > a).forEach(p => fs.rmSync(p.f, { force: true }));
  } else if (old !== key) { fs.rmSync(SEG, { recursive: true, force: true }); fs.mkdirSync(SEG, { recursive: true }); }
  fs.writeFileSync(keyFile, key);
  const todo = parts.filter(redo);
  console.log(`Кусков: ${parts.length}, рисую: ${todo.length}`);
  progress(todo.reduce((s, p) => s + countActive(p.i0, p.n), 0));
  for (const p of todo) await drawChunk(p.i0, p.n, p.f);
  console.log('\nсвожу звук и склеиваю…'); mux(0, TOTAL / FPS, parts.map(p => p.f), 'out/готово.mp4');
  console.log('Готово: out/готово.mp4 (куски для быстрых правок — в work/seg, удали папку, когда ролик принят)');
}
await Promise.all(browsers.map(b => b.close()));
