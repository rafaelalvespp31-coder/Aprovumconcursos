#!/usr/bin/env node
// Junta o mundo bruto (setores LOD0, objetos, árvores, pedras, telhas) em UM .glb comum, com texturas embutidas, para abrir em Blender ou qualquer visualizador glTF.
// uso: node bundle_glb.mjs --raw cache/web_raw --textures textures --out exports/mundo.glb [--tex 1024]
// Limites do formato: sem relva, sem árvores do horizonte e sem luz indireta assada; o terreno leva a cor média dos materiais por vértice. A navegação existe só no viewer.
import { createRequire } from "node:module"; import { pathToFileURL, fileURLToPath } from "node:url"; import fs from "node:fs"; import path from "node:path"; import os from "node:os";
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf("--" + k); return i < 0 ? d : a[i + 1]; }, raw = opt("raw"), tex = opt("textures"), out = opt("out"), size = +opt("tex", 1024); if (!raw || !tex || !out) { console.error("uso: node bundle_glb.mjs --raw DIR --textures DIR --out ARQ.glb"); process.exit(64); }
if (fs.existsSync(out) && !a.includes("--overwrite")) { console.error(`recusado: ${out} já existe (use --overwrite)`); process.exit(73); }
const nm = process.env.A3D_WEB_MODULES || path.join(process.env.A3D_HOME || path.join(os.homedir(), ".local/share/advanced-3d-studio"), "web/node_modules"); if (!fs.existsSync(nm)) { console.error("bibliotecas web ausentes: rode " + path.join(path.dirname(fileURLToPath(import.meta.url)), "setup_web.sh")); process.exit(69); }
const req = createRequire(path.join(nm, "x.js")), { Document, NodeIO } = req("@gltf-transform/core"), sharp = req("sharp"), io = new NodeIO(), W = JSON.parse(fs.readFileSync(path.join(raw, "world.json"))), D = new Document(), buf = D.createBuffer(), scene = D.createScene(W.title || W.name);
const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, mats = {}, avg = {};
async function image(n, kind, alpha) { const s = sharp(path.join(tex, `${n}_${kind}.png`)).resize(size, size), d = alpha ? await s.png({ palette: true }).toBuffer() : await s.removeAlpha().jpeg({ quality: kind === "normal" ? 92 : 86, chromaSubsampling: "4:4:4" }).toBuffer(); return D.createTexture(`${n}_${kind}`).setImage(d).setMimeType(alpha ? "image/png" : "image/jpeg"); }
async function material(n) {
  if (mats[n]) return mats[n]; const d = W.materials[n]; if (!d) throw new Error("material sem definição: " + n); const m = mats[n] = D.createMaterial(n).setMetallicFactor(d.metalness || 0).setRoughnessFactor(d.roughness ?? 1).setDoubleSided(!!(d.leaf || d.double)); if (d.color) m.setBaseColorFactor([...d.color, 1]);
  if (d.tex) { const cut = !!d.leaf, orm = await image(d.tex, "orm"); m.setBaseColorTexture(await image(d.tex, "base", cut)).setNormalTexture(await image(d.tex, "normal")).setMetallicRoughnessTexture(orm).setOcclusionTexture(orm).setMetallicFactor(1); if (cut) m.setAlphaMode("MASK").setAlphaCutoff(.42); }
  if (d.terrain) { for (const t of d.terrain) { const s = await sharp(path.join(tex, t + "_base.png")).removeAlpha().stats(); avg[t] = s.channels.map(c => lin(c.mean)); } m.setRoughnessFactor(.95); } return m;
}
let tris = 0; const KEEP = ["POSITION", "NORMAL", "TANGENT", "TEXCOORD_0"], meshes = new Map();
async function mesh(url) {
  if (meshes.has(url)) return meshes.get(url); const s = await io.read(path.join(raw, url)), M = D.createMesh(path.basename(url, ".glb")); M.n = 0;
  for (const sm of s.getRoot().listMeshes()) for (const p of sm.listPrimitives()) {
    const name = p.getMaterial().getName(), P = D.createPrimitive().setMaterial(await material(name)); const cp = q => D.createAccessor().setType(q.getType()).setArray(q.getArray().slice()).setNormalized(q.getNormalized()).setBuffer(buf);
    for (const k of KEEP) if (p.getAttribute(k)) P.setAttribute(k, cp(p.getAttribute(k))); const I = p.getIndices(); if (I) { P.setIndices(cp(I)); M.n += I.getCount() / 3; } const c = p.getAttribute("COLOR_0");
    if (c) { const T = W.materials[name].terrain, A = new Uint8Array(c.getCount() * 4), e = []; for (let i = 0; i < c.getCount(); i++) { c.getElement(i, e); if (T) { const S = e[0] + e[1] + e[2] || 1, w = e.slice(0, 3); for (let j = 0; j < 3; j++) e[j] = T.reduce((s, t, q) => s + w[q] / S * avg[t][j], 0); } else for (let j = 0; j < 3; j++) e[j] = Math.min(1, e[j] * 2); for (let j = 0; j < 3; j++) A[i * 4 + j] = Math.round(e[j] * 255); A[i * 4 + 3] = 255; } P.setAttribute("COLOR_0", D.createAccessor().setType("VEC4").setArray(A).setNormalized(true).setBuffer(buf)); }
    M.addPrimitive(P);
  } meshes.set(url, M); return M;
}
const put = async (parent, name, url, f) => { const M = await mesh(url), n = D.createNode(name).setMesh(M); if (f) n.setTranslation([f[0], f[1], f[2]]).setRotation([f[3], f[4], f[5], f[6]]).setScale([f[7], f[7], f[7]]); parent.addChild(n); tris += M.n; };
const group = n => { const g = D.createNode(n); scene.addChild(g); return g; }, st = group("estrutura_e_terreno"), pr = group("objetos"), inst = group("instancias"); let count = 0;
for (const s of W.sectors) { await put(st, s.id, s.lods[0].url); for (const [k, i] of Object.entries(s.instances)) { if (W.assets[k].kind === "grass") continue; const b = fs.readFileSync(path.join(raw, i.url)), F = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), stride = F.length / i.count; if (stride !== 13) throw new Error(`instâncias inesperadas em ${i.url}: ${stride}`); for (let j = 0; j < i.count; j++, count++) await put(inst, `${k}_${count}`, W.assets[k].lods[0].url, F.subarray(j * 13, j * 13 + 13)); } }
for (const p of W.props) await put(pr, p.id, p.lods[0].url); await put(st, "horizonte", W.far.url);
fs.mkdirSync(path.dirname(out), { recursive: true }); await io.write(out, D); const back = await io.read(out), r = back.getRoot(); console.log(JSON.stringify({ arquivo: path.resolve(out), MB: +(fs.statSync(out).size / 1e6).toFixed(1), nos: r.listNodes().length, malhas: r.listMeshes().length, instancias: count, materiais: r.listMaterials().length, texturas: r.listTextures().length, triangulos_na_cena: Math.round(tris) }));
