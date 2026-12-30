// Рендер сцены в Chrome -> ffmpeg. Время в секундах ролика.
//   node render.mjs test 540 960 2 14 30 52          кадры в chk/
//   node render.mjs video 720 1280 30 0 59.7 out.mp4 20
//   node render.mjs full 1080 1920 60 final.mp4 14 2  весь ролик, 2 куска параллельно
//   node render.mjs info                              таблица времени для sound.py -> info.json
import http from 'http'; import fs from 'fs'; import path from 'path'; import { spawn } from 'child_process'; import { fileURLToPath } from 'url'; import pp from 'puppeteer-core';
const ME = fileURLToPath(import.meta.url), D = path.dirname(ME), W32 = process.platform === 'win32', MAC = process.platform === 'darwin';
const CH = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', process.env.LOCALAPPDATA && process.env.LOCALAPPDATA + '/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => p && fs.existsSync(p));
if (!CH) { console.log('Не нашёл Chrome. Установи его или укажи путь: CHROME=...'); process.exit(1); }
const [mode, W, H, ...a] = process.argv.slice(2);
const ff = args => new Promise(r => spawn('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' }).on('close', r));
const MT = { '.js': 'text/javascript', '.html': 'text/html; charset=utf-8' };
const srv = http.createServer((q, r) => { const f = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(D) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const open = async () => {
  const br = await pp.launch({ executablePath: CH, headless: true, protocolTimeout: 0, args: [...(W32 || MAC ? [] : ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader']), W32 ? '--use-angle=d3d11' : MAC ? '--use-angle=metal' : fs.existsSync('/dev/dri') ? '--use-angle=gl' : '--use-angle=swiftshader', '--force_high_performance_gpu', '--ignore-gpu-blocklist', '--enable-gpu', '--disable-gpu-watchdog', '--no-first-run'] });
  const pg = await br.newPage(); let n = 0; pg.on('pageerror', e => console.log('ОШИБКА В СЦЕНЕ', e.message.slice(0, 800))); pg.on('console', m => { if (['error', 'warn', 'warning'].includes(m.type()) && !/404|GPU stall|ReadPixels/.test(m.text()) && n++ < 4) console.log('LOG', m.text().slice(0, 1500)); });
  await pg.goto(`http://127.0.0.1:${srv.address().port}/index.html?render`); await pg.waitForFunction('window.boot', { timeout: 20000 }); console.log('видеокарта:', await pg.evaluate(async () => await boot())); return [br, pg];
};
const get = async (pg, t, q) => Buffer.from((await pg.evaluate((t, w, h, q) => frame(t, w, h, q, w, h), t, +W, +H, q)).split(',')[1], 'base64');
let code = 0;
try {
  if (mode === 'full') {
    const [fps, out, crf = 14, par = 2] = a, [br, pg] = await open(), dur = await pg.evaluate(() => window.DUR); await br.close();
    fs.mkdirSync(path.join(D, 'seg'), { recursive: true }); const n = Math.ceil(dur / 6), seg = Array.from({ length: n }, (_, i) => [Math.round(dur * fps * i / n) / fps, Math.round(dur * fps * (i + 1) / n) / fps, `seg/s${String(i).padStart(2, '0')}.mp4`]), q = seg.slice();
    await Promise.all(Array.from({ length: +par }, async () => { while (q.length) { const s = q.shift(); await new Promise((ok, no) => spawn(process.execPath, [ME, 'video', W, H, fps, s[0], s[1], s[2], crf], { cwd: D, stdio: 'inherit' }).on('close', c => c ? no(Error('кусок ' + s[2])) : ok())); } }));
    fs.writeFileSync(path.join(D, 'seg/list.txt'), seg.map(s => `file '${path.basename(s[2])}'`).join('\n')); const snd = path.join(D, 'mix.wav'), has = fs.existsSync(snd);
    code = await ff(['-f', 'concat', '-safe', '0', '-i', path.join(D, 'seg/list.txt'), ...(has ? ['-i', snd] : []), '-map', '0:v', ...(has ? ['-map', '1:a', '-c:a', 'aac', '-b:a', '320k', '-shortest'] : []), '-c:v', 'copy', '-movflags', '+faststart', path.resolve(D, out)]); console.log(code ? 'ffmpeg не собрал файл' : 'готово: ' + out + (has ? '' : ' (без звука: нет mix.wav)'));
  } else {
    const [br, pg] = await open();
    try {
      if (mode === 'info') { fs.writeFileSync(path.join(D, 'info.json'), JSON.stringify(await pg.evaluate(() => info()))); console.log('info.json готов'); }
      else if (mode === 'test') { fs.mkdirSync(path.join(D, 'chk'), { recursive: true }); const s = Date.now(); for (const [i, t] of a.entries()) fs.writeFileSync(path.join(D, 'chk', `${String(i).padStart(2, '0')}_${t}.jpg`), await get(pg, +t, .92)); console.log(Math.round((Date.now() - s) / a.length), 'мс на кадр, смотри chk/'); }
      else if (mode === 'video') {
        const [fps, t0, t1, out, crf = 20] = a, p = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', fps, '-i', '-', '-c:v', 'libx264', '-vf', 'scale=in_range=pc:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int', '-crf', crf, '-preset', 'medium', '-threads', '3', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', path.resolve(D, out)], { stdio: ['pipe', 'inherit', 'inherit'] });
        const done = new Promise(r => p.on('close', r)), s = Date.now(); for (let i = Math.round(t0 * fps); i < Math.round(t1 * fps); i++) if (!p.stdin.write(await get(pg, i / fps, .985))) await new Promise(r => p.stdin.once('drain', r)); p.stdin.end(); code = await done; console.log(code ? 'ffmpeg: ошибка' : 'ok', out, Math.round((Date.now() - s) / 1000) + ' с');
      } else console.log('режимы: test | video | full | info');
    } finally { await br.close(); }
  }
} catch (e) { console.log('ОШИБКА', e.message.slice(0, 1500)); code = 1; }
srv.close(); process.exit(code || 0);
