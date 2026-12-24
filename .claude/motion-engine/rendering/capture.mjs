#!/usr/bin/env node
// Renderiza uma cena HTML/WebGL quadro a quadro, de forma determinística.
// Contrato da cena: window.scene = { width, height, fps, duration, seek(t) }
//   seek(t) desenha o instante t (s) sem depender do relógio nem do quadro anterior.
//   window.sceneReady (Promise, opcional) é aguardada antes do primeiro quadro.
// Uso: capture.mjs cena.html saida.mp4 [--audio a.wav] [--workers 3] [--blur 4]
//      [--shutter 0.5] [--from s --to s] [--stills 0,1.5,3 --out dir] [--crf 16]
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { readFile, mkdir, writeFile, rm } from 'node:fs/promises';
import { spawn, execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const engine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const root = path.resolve(engine, '../..');
// Prefere o Playwright cujo navegador está instalado: o do app pode ser de outra versão.
function loadPlaywright() {
  let found;
  for (const base of [root + '/', execFileSync('npm', ['root', '-g']).toString().trim() + '/']) {
    try { const pw = createRequire(base)('playwright'); found ??= pw; if (existsSync(pw.chromium.executablePath())) return pw; } catch { /* tenta o próximo */ }
  }
  if (found) return found;
  throw new Error('playwright não encontrado');
}
const { chromium } = loadPlaywright();

const pos = [], opt = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith('--')) opt[a.slice(2)] = process.argv[++i]; else pos.push(a);
}
const [sceneFile, outFile] = pos;
if (!sceneFile) { console.error('uso: capture.mjs cena.html saida.mp4 [opções]'); process.exit(1); }

const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const server = createServer(async (q, r) => {
  const f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (!f.startsWith(root + path.sep)) { r.writeHead(403).end(); return; }
  try { const b = await readFile(f); r.writeHead(200, { 'content-type': mime[path.extname(f)] ?? 'application/octet-stream' }).end(b); }
  catch { r.writeHead(404).end(); }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const url = `http://127.0.0.1:${server.address().port}/${path.relative(root, path.resolve(sceneFile))}`;

const errors = [];
async function openScene() {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--force-color-profile=srgb'] });
  const page = await browser.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  await page.waitForFunction(() => window.scene, null, { timeout: 30000 }).catch(() => { throw new Error('window.scene não definido: ' + errors.join('\n')); });
  const meta = await page.evaluate(async () => { await window.sceneReady; await document.fonts.ready; const { width, height, fps, duration } = window.scene; return { width, height, fps, duration }; });
  await page.setViewportSize({ width: meta.width, height: meta.height });
  const shot = async (t, type = 'jpeg') => {
    await page.evaluate((x) => window.scene.seek(x), t);
    return page.screenshot(type === 'png' ? { type } : { type, quality: 98 });
  };
  return { browser, meta, shot };
}
const fail = () => { if (errors.length) { console.error('Erros na cena:\n' + [...new Set(errors)].join('\n')); process.exitCode = 1; } };

if (opt.stills) {
  const dir = opt.out ?? '.'; await mkdir(dir, { recursive: true });
  const s = await openScene();
  for (const t of opt.stills.split(',').map(Number)) await writeFile(path.join(dir, `still-${t.toFixed(2)}.png`), await s.shot(t, 'png'));
  await s.browser.close(); server.close(); fail();
} else {
  const N = Number(opt.workers ?? 3), blur = Number(opt.blur ?? 1), shutter = Number(opt.shutter ?? 0.5), crf = opt.crf ?? '16';
  const t0 = Date.now();
  const first = await openScene();
  const { fps, duration } = first.meta;
  const a = Math.round(Number(opt.from ?? 0) * fps), b = Math.round(Number(opt.to ?? duration) * fps);
  await mkdir(path.dirname(path.resolve(outFile)), { recursive: true });
  const segs = await Promise.all(Array.from({ length: N }, async (_, k) => {
    const s = k ? await openScene() : first;
    const lo = a + Math.floor(((b - a) * k) / N), hi = a + Math.floor(((b - a) * (k + 1)) / N);
    const seg = `${outFile}.seg${k}.mp4`;
    // Desfoque de movimento real: média de `blur` subquadros dentro da janela do obturador.
    // O MJPEG chega em BT.601 full range: converte de fato para BT.709 (só marcar o arquivo desvia as cores).
    const bt709 = 'scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv,format=yuv420p';
    const vf = ['-vf', (blur > 1 ? `tmix=frames=${blur},select='not(mod(n+1,${blur}))',setpts=N/(${fps}*TB),` : '') + bt709];
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(fps * blur), '-i', '-', ...vf, '-r', String(fps), '-c:v', 'libx264', '-threads', '2', '-crf', crf, '-preset', 'medium', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', seg], { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise((ok, no) => ff.on('close', (c) => (c ? no(new Error('ffmpeg ' + c)) : ok())));
    for (let f = lo; f < hi; f++) for (let j = 0; j < blur; j++) {
      const buf = await s.shot((f + (blur > 1 ? (j / blur) * shutter : 0)) / fps);
      if (!ff.stdin.write(buf)) await new Promise((ok) => ff.stdin.once('drain', ok));
    }
    ff.stdin.end(); await done; await s.browser.close(); return seg;
  }));
  const list = `${outFile}.txt`;
  await writeFile(list, segs.map((s) => `file '${path.resolve(s)}'`).join('\n'));
  const audio = opt.audio ? ['-ss', String(a / fps), '-i', opt.audio, '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '192k', '-shortest'] : [];
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, ...audio, '-c:v', 'copy', '-movflags', '+faststart', outFile]);
  await Promise.all([...segs, list].map((f) => rm(f)));
  server.close(); fail();
  console.log(`${outFile}: ${b - a} quadros em ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
