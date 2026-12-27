#!/usr/bin/env node
/* FASE 10 — Renderização determinística de uma composição HTML, quadro a quadro.

   node render.mjs composition/ --out render/out.mp4 --fps 30 --duration 6 --size 1920x1080 [--audio trilha.wav]
     --frames N        no lugar de --duration, quando o número exato de quadros importa
     --samples 8 --shutter 0.5   motion blur real, pela média de subquadros (shutter 0.5 = 180 graus)
     --from A --to B   só um intervalo, para conferência rápida
     --workers 3       páginas em paralelo

   Contrato da página: definir window.frame(t), que desenha o instante t em segundos (pode ser assíncrona),
   e opcionalmente window.ready (Promise). O resultado de frame(t) só pode depender de t. */
import { spawn, spawnSync } from "node:child_process";
import { createReadStream, existsSync, mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { cpus } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";

function die(m) {
  console.error(m);
  process.exit(1);
}

const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: "string" }, fps: { type: "string" }, duration: { type: "string" }, frames: { type: "string" }, size: { type: "string" },
    audio: { type: "string" }, samples: { type: "string", default: "1" }, shutter: { type: "string", default: "0.5" },
    from: { type: "string", default: "0" }, to: { type: "string" }, workers: { type: "string" }, crf: { type: "string", default: "14" }, gpu: { type: "boolean", default: false },
  },
});
const dir = positionals[0] && path.resolve(positionals[0]);
if (!dir || !existsSync(path.join(dir, "index.html")) || !o.out || !o.fps || !o.size || !(o.duration || o.frames)) die("Uso: render.mjs PASTA --out X.mp4 --fps N --size LxA (--duration S | --frames N)");
const fps = o.fps.includes("/") ? o.fps.split("/").reduce((a, b) => a / b) : Number(o.fps);
const [W, H] = o.size.split("x").map(Number);
if (W % 2 || H % 2) die("Largura e altura precisam ser pares");
const total = o.frames ? Number(o.frames) : Math.round(Number(o.duration) * fps);
const A = Number(o.from), B = Math.min(o.to ? Number(o.to) : total - 1, total - 1);
const S = Math.max(1, Number(o.samples)), shutter = Number(o.shutter);
const count = B - A + 1;
if (!(count > 0)) die("Intervalo vazio");
const workers = Math.max(1, Math.min(Number(o.workers ?? Math.max(1, Math.min(4, cpus().length - 1))), Math.ceil(count / 10)));

// O projeto pode fixar uma versão do Playwright sem navegador baixado: tenta cada combinação até uma abrir.
async function launch(args) {
  const mods = [];
  for (const base of [import.meta.url, path.join(process.cwd(), "x.js")]) {
    for (const m of ["playwright", "@playwright/test", "playwright-core"]) {
      try {
        mods.push(createRequire(base)(m).chromium);
      } catch {}
    }
  }
  if (!mods.length) die("Playwright não encontrado. Instale-o em uma pasta temporária, fora do projeto.");
  const bins = [undefined, process.env.MRS_CHROMIUM, "/opt/pw-browsers/chromium", "/usr/bin/chromium", "/usr/bin/google-chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"];
  let last;
  for (const executablePath of bins.filter((b, k) => k === 0 || (b && existsSync(b)))) {
    for (const chromium of mods) {
      try {
        return await chromium.launch({ args, executablePath });
      } catch (e) {
        last = e;
      }
    }
  }
  return die(`Nenhum navegador abriu. Aponte um Chrome em MRS_CHROMIUM.\n${last.message.split("\n")[0]}`);
}

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".otf": "font/otf", ".glb": "model/gltf-binary", ".mp4": "video/mp4", ".wav": "audio/wav" };
const server = createServer((req, res) => {
  if (req.url === "/favicon.ico") return res.writeHead(204).end();
  const p = path.join(dir, decodeURIComponent(new URL(req.url, "http://x").pathname));
  const f = p.endsWith(path.sep) ? path.join(p, "index.html") : p;
  if ((f !== dir && !f.startsWith(dir + path.sep)) || !existsSync(f) || !statSync(f).isFile()) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": MIME[path.extname(f).toLowerCase()] ?? "application/octet-stream" });
  createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const url = `http://127.0.0.1:${server.address().port}/index.html`;

const out = path.resolve(o.out), tmp = `${out}.parts`;
const browser = await launch(["--force-color-profile=srgb", "--font-render-hinting=none", "--disable-lcd-text", ...(o.gpu ? [] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])]);
mkdirSync(tmp, { recursive: true });
const problems = new Set();
let done = 0;
const t0 = Date.now();

async function open() {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => problems.add(`erro na página: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && problems.add(`console: ${m.text()}`));
  page.on("response", (r) => r.status() >= 400 && problems.add(`não carregou: ${r.url()}`));
  page.on("requestfailed", (r) => problems.add(`requisição falhou: ${r.url()}`));
  await page.goto(url, { waitUntil: "load" });
  await page.evaluate(async () => {
    await window.ready;
    document.head.insertAdjacentHTML("beforeend", "<style>*{will-change:auto!important}</style>");
    // Uma fonte que só aparece no quadro 40 ainda não foi pedida: carrega todas antes de começar.
    await Promise.all([...document.fonts].map((f) => f.load().catch(() => {})));
    await document.fonts.ready;
  });
  if (!(await page.evaluate(() => typeof window.frame === "function"))) throw new Error("A página não define window.frame(t)");
  const bad = await page.evaluate(() => [...document.fonts].filter((f) => f.status === "error").map((f) => f.family));
  bad.forEach((f) => problems.add(`fonte com erro: ${f}`));
  return page;
}

const shot = async (page, t) => {
  await page.evaluate(async (t) => {
    await window.frame(t);
    await new Promise((r) => requestAnimationFrame(() => r()));
  }, t);
  return page.screenshot({ type: "png", clip: { x: 0, y: 0, width: W, height: H }, animations: "allow", caret: "initial" });
};

async function part(k, a, b) {
  const page = await open(), file = path.join(tmp, `${k}.mkv`);
  const vf = S > 1 ? ["-vf", `format=gbrp,tmix=frames=${S}:weights=${Array(S).fill(1).join(" ")},select='eq(mod(n\\,${S})\\,${S - 1})',setpts=N/(${o.fps})/TB,format=rgb24`] : [];
  const ff = spawn("ffmpeg", ["-y", "-v", "error", "-f", "image2pipe", "-c:v", "png", "-framerate", o.fps, "-i", "-", ...vf, "-r", o.fps, "-c:v", "libx264rgb", "-qp", "0", "-preset", "ultrafast", file], { stdio: ["pipe", "ignore", "inherit"] });
  const end = new Promise((res, rej) => ff.on("close", (c) => (c ? rej(new Error(`ffmpeg saiu com ${c}`)) : res())));
  ff.stdin.on("error", () => {});
  for (let i = a; i <= b; i++) {
    for (let s = 0; s < S; s++) {
      // Obturador centrado no quadro, para que o borrão não desloque o movimento no tempo.
      const png = await shot(page, Math.max(0, (i + (S > 1 ? ((s + 0.5) / S - 0.5) * shutter : 0)) / fps));
      if (!ff.stdin.write(png)) await new Promise((r) => ff.stdin.once("drain", r));
    }
    if (++done % 60 === 0) console.log(`${done}/${count} quadros · ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  ff.stdin.end();
  await end;
  await page.close();
  return file;
}

try {
  // Determinismo: o mesmo instante tem de dar a mesma imagem em duas páginas que chegam a ele por caminhos
  // opostos. Isso revela relógio, sorteio, estado acumulado e cache de rasterização.
  const probe = [...new Set([0.12, 0.3, 0.5, 0.7, 0.88].map((k) => A + Math.round(k * (count - 1))))];
  const visit = async (order) => {
    const page = await open(), seen = new Map();
    for (const i of order) seen.set(i, await shot(page, i / fps));
    await page.close();
    return seen;
  };
  const [up, down] = await Promise.all([visit(probe), visit([B, ...probe.toReversed()])]);
  const off = probe.filter((i) => !up.get(i).equals(down.get(i)));
  if (off.length) problems.add(`NÃO DETERMINÍSTICO nos quadros ${off.join(", ")}: frame(t) depende de algo além de t (Math.random, relógio, estado acumulado, animação CSS ou camada promovida)`);
  const size = Math.ceil(count / workers);
  const files = await Promise.all(Array.from({ length: workers }, (_, k) => [A + k * size, Math.min(B, A + (k + 1) * size - 1)]).filter(([a, b]) => a <= b).map(([a, b], k) => part(k, a, b)));
  const list = path.join(tmp, "list.txt");
  writeFileSync(list, files.map((f) => `file '${f.replaceAll("'", "'\\''")}'`).join("\n"));
  const master = out.replace(/\.\w+$/, "") + ".master.mkv";
  const ff = (args) => spawnSync("ffmpeg", ["-y", "-v", "error", ...args], { stdio: "inherit" }).status && die("ffmpeg falhou na montagem");
  ff(["-f", "concat", "-safe", "0", "-i", list, "-c", "copy", master]);
  const au = o.audio ? ["-ss", String(A / fps), "-i", o.audio, "-map", "0:v", "-map", "1:a", "-c:a", "aac", "-b:a", "256k", "-t", String(count / fps)] : [];
  ff(["-i", master, ...au, "-vf", "scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int+bicubic", "-c:v", "libx264", "-preset", "slow", "-crf", o.crf, "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-movflags", "+faststart", out]);
  console.log(`${out}: ${count} quadros, ${W}x${H}, ${o.fps} qps, ${((Date.now() - t0) / 1000).toFixed(1)}s\nMaster sem perdas: ${master}`);
} catch (e) {
  problems.add(e.message);
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
if (problems.size) {
  console.error("PROBLEMAS:\n- " + [...problems].join("\n- "));
  process.exit(1);
}
