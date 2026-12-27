#!/usr/bin/env node
// Empacota a versão INTERATIVA: geometria -> meshopt (quantizada), texturas -> KTX2 em dois níveis, viewer + bibliotecas -> pasta estática.
// uso: node pack.mjs --raw cache/web_raw --textures textures --out web/public [--high 2048] [--low 512] [--jobs 3] [--only geometry|textures|viewer]
// Só LÊ a pasta bruta e as texturas do master; escreve apenas em --out.
import { Worker, isMainThread, workerData, parentPort } from "node:worker_threads";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import fs from "node:fs"; import path from "node:path"; import os from "node:os";

const here = path.dirname(fileURLToPath(import.meta.url));
const nm = process.env.A3D_WEB_MODULES || path.join(process.env.A3D_HOME || path.join(os.homedir(), ".local/share/advanced-3d-studio"), "web/node_modules");
if (!fs.existsSync(path.join(nm, "three/package.json"))) { console.error(`pack: bibliotecas web ausentes em ${nm}\n  instale com: bash ${path.join(here, "setup_web.sh")}`); process.exit(69); }
const req = createRequire(path.join(nm, "x.js"));
const imp = n => import(pathToFileURL(esm(n)).href);
function esm(n) {                                                   // resolve a entrada ESM/node de um pacote instalado fora da árvore do script
  const [p, sub] = n.startsWith("@") ? [n.split("/").slice(0, 2).join("/"), n.split("/").slice(2).join("/")] : [n.split("/")[0], n.split("/").slice(1).join("/")];
  const pj = JSON.parse(fs.readFileSync(path.join(nm, p, "package.json"), "utf8")); let e = pj.exports?.[sub ? "./" + sub : "."] ?? pj.module ?? pj.main;
  while (e && typeof e === "object") e = e.node ?? e.import ?? e.default ?? e.require;
  return path.join(nm, p, e);
}
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(f => f.isDirectory() ? walk(path.join(d, f.name)) : [path.join(d, f.name)]);

if (!isMainThread) {
  console.log = () => {};                                              // o codificador Basis imprime cada mip
  const { kind } = workerData;
  if (kind === "geometry") {
    const { NodeIO } = await imp("@gltf-transform/core"); const { EXTMeshoptCompression, KHRMeshQuantization } = await imp("@gltf-transform/extensions"); const { reorder, quantize, weld } = await imp("@gltf-transform/functions"); const { MeshoptEncoder, MeshoptDecoder } = await imp("meshoptimizer");
    await MeshoptEncoder.ready; await MeshoptDecoder.ready;
    const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
    parentPort.on("message", async t => {
      try {
        const doc = await io.read(t.src); doc.setLogger({ debug() {}, info() {}, warn() {}, error: console.error });
        await doc.transform(weld(), reorder({ encoder: MeshoptEncoder, target: "size" }), quantize({ pattern: /^(POSITION|NORMAL|TEXCOORD|COLOR|_GI)/, quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 14, quantizeColor: 8, quantizeGeneric: 8, normalizeWeights: false }));
        doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
        fs.mkdirSync(path.dirname(t.dst), { recursive: true }); await io.write(t.dst, doc); parentPort.postMessage({ ok: 1, dst: t.dst });
      } catch (e) { parentPort.postMessage({ ok: 0, dst: t.dst, err: String(e.stack || e) }); }
    });
  } else {
    const sharp = req("sharp"); const { encodeToKTX2 } = await imp("ktx2-encoder");
    parentPort.on("message", async t => {
      try {
        const k = t.kind; let s = sharp(t.src).resize(t.size, t.size, { kernel: "lanczos3", withoutEnlargement: true }); const alpha = (await sharp(t.src).metadata()).hasAlpha; const png = await s.png({ compressionLevel: 1 }).toBuffer();
        // normais e cortes com alfa: UASTC (qualidade); cor opaca e ORM: ETC1S com qualidade alta (4-6x menor)
        const uastc = k === "normal" || alpha; const dec = async b => { const { data, info } = await sharp(b).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { data: new Uint8Array(data), width: info.width, height: info.height }; };
        const out = await encodeToKTX2(new Uint8Array(png), { isUASTC: uastc, generateMipmap: true, isKTX2File: true, isPerceptual: k === "base", isSetKTX2SRGBTransferFunc: k === "base", isNormalMap: k === "normal", needSupercompression: true, uastcLDRQualityLevel: 1, qualityLevel: 230, compressionLevel: 1, enableDebug: false, imageDecoder: dec });
        fs.mkdirSync(path.dirname(t.dst), { recursive: true }); fs.writeFileSync(t.dst, out); parentPort.postMessage({ ok: 1, dst: t.dst });
      } catch (e) { parentPort.postMessage({ ok: 0, dst: t.dst, err: String(e.stack || e) }); }
    });
  }
} else {
  const A = {}; process.argv.slice(2).forEach((v, i, a) => { if (v.startsWith("--")) A[v.slice(2)] = a[i + 1]; });
  if (!A.out) { console.error("uso: node pack.mjs --raw DIR --textures DIR --out DIR"); process.exit(64); }
  const out = path.resolve(A.out), world = path.join(out, "world"), jobs = +(A.jobs || 3), only = A.only, t0 = Date.now(); let bad = 0;
  const pool = (kind, tasks) => new Promise(res => {
    let i = 0, done = 0; if (!tasks.length) return res(); const n = Math.min(jobs, tasks.length);
    for (let k = 0; k < n; k++) { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { kind } }); w.on("error", e => { console.error("worker:", e); process.exit(1); }); w.on("message", m => { if (!m.ok) { bad++; console.error("ERRO", m.dst, m.err); } done++; if (done % 40 === 0 || kind === "textures") console.log(`[pack ${((Date.now() - t0) / 1e3).toFixed(0)}s] ${kind} ${done}/${tasks.length}`); if (i < tasks.length) w.postMessage(tasks[i++]); else w.terminate(); if (done === tasks.length) res(); }); w.postMessage(tasks[i++]); }
  });
  const newer = (s, d) => !fs.existsSync(d) || fs.statSync(s).mtimeMs > fs.statSync(d).mtimeMs;
  if (!only || only === "geometry") {
    const raw = path.resolve(A.raw); const fs_ = walk(raw);
    await pool("geometry", fs_.filter(f => f.endsWith(".glb")).map(f => ({ src: f, dst: path.join(world, path.relative(raw, f)) })).filter(t => newer(t.src, t.dst)));
    for (const f of fs_.filter(f => !f.endsWith(".glb"))) { const d = path.join(world, path.relative(raw, f)); fs.mkdirSync(path.dirname(d), { recursive: true }); fs.copyFileSync(f, d); }
  }
  if (!only || only === "textures") {
    const T = path.resolve(A.textures); const hi = +(A.high || 2048), lo = +(A.low || 512); const ts = [];
    for (const f of fs.readdirSync(T).filter(f => /_(base|normal|orm)\.png$/.test(f))) { const kind = f.match(/_(base|normal|orm)\.png$/)[1]; for (const [tier, size] of [["low", lo], ["high", hi]]) ts.push({ src: path.join(T, f), dst: path.join(world, "textures", tier, f.replace(".png", ".ktx2")), size, kind }); }
    await pool("textures", ts.filter(t => newer(t.src, t.dst)));
  }
  if (!only || only === "viewer") {
    const V = path.join(here, "viewer"); fs.cpSync(V, out, { recursive: true }); const lib = path.join(out, "lib"); const tj = path.join(nm, "three");
    const cp = (a, b) => { const d = path.join(lib, b); fs.mkdirSync(path.dirname(d), { recursive: true }); fs.copyFileSync(path.join(tj, a), d); };
    for (const f of ["three.module.min.js", "three.core.min.js"]) cp("build/" + f, f); cp("LICENSE", "THREE-LICENSE.txt");
    for (const f of ["loaders/GLTFLoader.js", "loaders/KTX2Loader.js", "loaders/HDRLoader.js", "utils/BufferGeometryUtils.js", "utils/WorkerPool.js", "math/ColorSpaces.js", "libs/meshopt_decoder.module.js", "libs/ktx-parse.module.js", "libs/zstddec.module.js", "libs/basis/basis_transcoder.js", "libs/basis/basis_transcoder.wasm"]) cp("examples/jsm/" + f, "jsm/" + f);
    fs.copyFileSync(path.join(here, "serve.mjs"), path.join(out, "..", "serve.mjs"));
  }
  const sz = walk(out).reduce((s, f) => s + fs.statSync(f).size, 0); console.log(`[pack] ${out}: ${(sz / 1048576).toFixed(1)} MB em ${((Date.now() - t0) / 1e3).toFixed(0)}s, ${bad} erros`); process.exit(bad ? 1 : 0);
}
