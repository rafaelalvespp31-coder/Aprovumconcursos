// Mundo por setores: carga progressiva, LOD por distância, instâncias por célula, descarte e controle de memória.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"; import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js"; import { HDRLoader } from "three/addons/loaders/HDRLoader.js"; import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { Materials } from "./materials.js";
const STRIDE = 13, CELL = 4, _s = new THREE.Sphere(), _f = new THREE.Frustum(), _m = new THREE.Matrix4(), _v = new THREE.Vector3();

export class World {
  constructor(renderer, scene, base, desc, profile) {
    Object.assign(this, { r: renderer, scene, base, d: desc, P: profile }); this.queue = []; this.active = 0; this.bytes = 0; this.loadedOnce = 0; this.log = { loaded: 0, unloaded: 0, failed: [] }; this.shadowDirty = true; this.lastBin = new THREE.Vector3(1e9, 0, 0); this.lastDir = new THREE.Vector3();
    this.gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); this.ktx = new KTX2Loader().setTranscoderPath("./lib/jsm/libs/basis/").setWorkerLimit(Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 4) - 2))).detectSupport(renderer);
    this.sectors = desc.sectors.map(s => ({ ...s, lod: -1, want: -1, node: {}, inst: {}, instWant: false, instReady: false, group: new THREE.Group() })); this.sectors.forEach(s => { s.group.name = s.id; scene.add(s.group); s.box = new THREE.Box3(new THREE.Vector3(s.center[0] - desc.sectorSize / 2, s.y[0], s.center[2] - desc.sectorSize / 2), new THREE.Vector3(s.center[0] + desc.sectorSize / 2, s.y[1] + 9, s.center[2] + desc.sectorSize / 2)); });
    this.pools = {}; this.shadowOnly = []; this.props = desc.props.map(p => ({ ...p, lod: -1, node: {}, visible: true, group: new THREE.Group() })); this.props.forEach(p => { p.group.name = p.id; p.group.userData.prop = p; scene.add(p.group); });
  }
  url(u) { return this.base + u; }
  async bin(u) { const r = await fetch(this.url(u)); if (!r.ok) throw new Error(`${u}: HTTP ${r.status}`); return r.arrayBuffer(); }
  async init(progress) {
    const sky = this.d.sky[this.P.tier === "high" ? "high" : "low"]; progress("céu e luz", .05); const hdr = await new HDRLoader().loadAsync(this.url(sky)); hdr.mapping = THREE.EquirectangularReflectionMapping; hdr.magFilter = hdr.minFilter = THREE.LinearFilter; this.scene.background = hdr; const pm = new THREE.PMREMGenerator(this.r); this.env = pm.fromEquirectangular(hdr); this.scene.environment = this.env.texture; pm.dispose();
    const S = this.d.sun; this.sun = new THREE.DirectionalLight(new THREE.Color().setRGB(...S.color), S.irradiance); this.sunDir = new THREE.Vector3(...S.dir).normalize(); this.scene.add(this.sun, this.sun.target); this.setupShadow(); this.mats = new Materials(this.d); this.mats.detail = this.P.detail;
    progress("relevo", .12); const h = this.d.heightmap; this.H = new Uint16Array(await this.bin(h.url)); if (this.d.cover) { const n = this.d.cover.n, t = new THREE.DataTexture(new Uint8Array(await this.bin(this.d.cover.url)), n, n, THREE.RedFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true; this.mats.cover = { value: t }; this.mats.coverP = { value: new THREE.Vector3(this.d.size, this.P.grass * .55, this.P.grass * .95) }; }
    this.loadTextures();
    progress("horizonte", .2); await this.loadGLB(this.d.far.url).then(o => { this.apply(o, {}); this.scene.add(o); o.name = "far"; });
    const all = this.sectors.map(s => this.loadSector(s, 2)); let n = 0; await Promise.all(all.map(p => p.then(() => progress("terreno e construções", .25 + .45 * (++n / all.length)))));
    const F = []; for (const [k, i] of Object.entries(this.d.far.instances)) F.push(this.pool(k).then(async P => P.add("far", await this.bin(i.url), 60))); await Promise.all(F); progress("vegetação", .8);
  }
  setupShadow() {
    const P = this.P, s = this.sun; if (s.shadow.map) { s.shadow.map.dispose(); s.shadow.map = null; } s.castShadow = P.shadow > 0; this.r.shadowMap.enabled = P.shadow > 0; this.r.shadowMap.type = THREE.PCFSoftShadowMap; this.r.shadowMap.autoUpdate = false; if (!P.shadow) return;
    s.shadow.mapSize.set(P.shadow, P.shadow); const c = s.shadow.camera, R = P.shadowRange; Object.assign(c, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 160 }); c.updateProjectionMatrix(); s.shadow.bias = -.00025; s.shadow.normalBias = .035; s.shadow.radius = 1.6; this.shadowDirty = true;
  }
  // ---------------------------------------------------------------- fila com prioridade por distância
  job(prio, fn) { return new Promise((res, rej) => { this.queue.push({ prio, fn, res, rej }); this.pump(); }); }
  pump() { while (this.active < this.P.concurrency && this.queue.length) { let b = 0; for (let i = 1; i < this.queue.length; i++) if (this.queue[i].prio() < this.queue[b].prio()) b = i; const j = this.queue.splice(b, 1)[0]; this.active++; j.fn().then(j.res, j.rej).finally(() => { this.active--; this.pump(); }); } }
  async loadGLB(u) { const g = (await this.gltf.loadAsync(this.url(u))).scene; return g; }
static size(o) { const A = new Set(); o.traverse(m => { if (m.geometry) { for (const a of Object.values(m.geometry.attributes)) A.add((a.data || a).array); if (m.geometry.index) A.add(m.geometry.index.array); } }); let b = 0; for (const a of A) b += a.byteLength; return b; }
  apply(o, { cast = false, wind = 0 } = {}) { o.traverse(m => { if (!m.isMesh) return; const n = m.material.name; m.material.dispose(); m.material = this.mats.get(n, false, { msaa: this.P.msaa }); m.castShadow = cast && this.P.shadow > 0; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); if (!m.geometry.attributes._gi) { const N = m.geometry.attributes.position.count, a = new Float32Array(N * 4); a.fill(.4); for (let i = 3; i < a.length; i += 4) a[i] = 1; m.geometry.setAttribute("_gi", new THREE.BufferAttribute(a, 4)); } }); const b = World.size(o); o.userData.bytes = b; this.bytes += b; return o; }
  drop(o) { if (!o) return; o.traverse(m => m.geometry?.dispose()); o.removeFromParent(); this.bytes -= o.userData.bytes || 0; this.log.unloaded++; }
  dist(s, p) { return s.box.distanceToPoint(p); }
  loadSector(s, l) {
    s.want = l; if (s.node[l]) { this.show(s, l); return Promise.resolve(); } s.pending ??= {}; if (s.pending[l]) return s.pending[l];
    return s.pending[l] = this.job(() => l === 2 ? -1 : this.dist(s, this.eye || _v.set(0, 0, 0)) + l * 4, async () => {
      if (s.want !== l && l !== 2) return; try { const o = this.apply(await this.loadGLB(s.lods[l].url), { cast: true }); s.node[l] = o; o.visible = false; s.group.add(o); this.log.loaded++; this.show(s, s.want); } catch (e) { this.log.failed.push(String(e)); console.error(e); }
    }).finally(() => { delete s.pending[l]; });
  }
  show(s, l) { let b = l; if (!s.node[b]) b = [2, 1, 0].filter(k => s.node[k]).sort((a, c) => Math.abs(a - l) - Math.abs(c - l))[0]; if (b === undefined || s.lod === b) return; for (const k in s.node) s.node[k].visible = +k === b; s.lod = b; this.shadowDirty = true; }
  async loadInst(s) {
    s.instWant = true; if (s.instReady || s.instBusy) return; s.instBusy = true; try { await Promise.all(Object.entries(s.instances).map(([k, i]) => this.job(() => this.dist(s, this.eye) + 2, async () => { const P = await this.pool(k); if (s.instWant) P.add(s.id, await this.bin(i.url), CELL, this.P); }))); s.instReady = true; if (!s.instWant) this.dropInst(s); this.lastBin.x = 1e9; } catch (e) { this.log.failed.push(String(e)); console.error(e); } s.instBusy = false;
  }
  dropInst(s) { s.instWant = false; if (!s.instReady) return; for (const k in s.instances) this.pools[k]?.v?.remove(s.id); s.instReady = false; this.lastBin.x = 1e9; this.log.unloaded++; }
  pool(k) { return (this.pools[k] ??= { p: Pool.make(this, k).then(v => (this.pools[k].v = v)) }).p; }
  async loadTextures() {
    const T = this.P.tier, names = Object.keys(this.d.textures), get = async n => { const o = {}; await Promise.all(["base", "normal", "orm"].map(async k => { const t = await this.ktx.loadAsync(this.url(`textures/${T}/${n}_${k}.ktx2`)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(this.P.aniso, this.r.capabilities.getMaxAnisotropy()); t.colorSpace = k === "base" ? THREE.SRGBColorSpace : THREE.NoColorSpace; o[k] = t; })); return o; };
    this.texReady = 0; this.texTotal = names.length; this.texBytes = 0; const gen = this.texGen = (this.texGen || 0) + 1;
    await Promise.all(names.map(n => this.job(() => 5, async () => { try { const s = await get(n); if (gen !== this.texGen) return; const old = this.mats.tex[n]; this.mats.setTextures(n, s); if (old) for (const t of Object.values(old)) t.dispose(); for (const t of Object.values(s)) this.texBytes += (t.mipmaps || []).reduce((a, m) => a + m.data.byteLength, 0); this.texReady++; } catch (e) { this.log.failed.push(`${n}: ${e}`); console.error(e); } })));
  }
  // ---------------------------------------------------------------- atualização
  update(cam, t) {
    const e = this.eye = cam.position; this.mats.u.uTime.value = t; this.mats.u.uEye.value.copy(e); const [d0, d1] = this.P.lod, press = Math.min(1, this.P.budgetMB * 1048576 / Math.max(1, this.gpuBytes()));
    for (const s of this.sectors) {
      const d = this.dist(s, e), k = press < 1 ? press * press : 1, hys = s.lod === 0 ? 4 : 0, want = d < d0 * k + hys ? 0 : d < d1 * k + (s.lod === 1 ? 6 : 0) ? 1 : 2; if (want !== s.want || !s.node[want]) this.loadSector(s, want);
      for (const l of [0, 1]) if (s.node[l] && s.lod !== l && s.want !== l && d > (l ? d1 : d0) * k + 14) { this.drop(s.node[l]); delete s.node[l]; }
      const R = Math.max(this.P.grass, 0), it = d < Math.max(R, 150 * this.P.treeBias); if (it && !s.instWant) this.loadInst(s); else if (!it && s.instWant && d > Math.max(R, 150 * this.P.treeBias) + 24) this.dropInst(s);
    }
    for (const p of this.props) { const d = _v.set(...p.center).distanceTo(e), l = d < p.distance * (this.P.treeBias + .4) ? 0 : 1; p.group.visible = p.visible && d < 110 * this.P.treeBias + 40; if (p.lod !== l && !p.busy && d < 110) { p.busy = true; this.job(() => d, async () => { try { if (!p.node[l]) { p.node[l] = this.apply(await this.loadGLB(p.lods[l].url), { cast: true }); p.group.add(p.node[l]); } for (const k in p.node) p.node[k].visible = +k === l; p.lod = l; this.shadowDirty = true; } catch (x) { this.log.failed.push(String(x)); } p.busy = false; }); } }
    cam.getWorldDirection(_v); if (this.lastBin.distanceToSquared(e) > .36 || this.lastDir.dot(_v) < .9986 || this.binFov !== cam.fov || this.poolDirty) { this.lastBin.copy(e); this.lastDir.copy(_v); this.binFov = cam.fov; this.poolDirty = false; _f.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const k in this.pools) this.pools[k].v?.bin(e, _f, this.P); }
    for (const m of this.shadowOnly) m.visible = false;
    if (this.P.shadow) { const R = this.P.shadowRange, tx = 2 * R / this.P.shadow, g = Math.max(4, R * .16), f = _v.multiplyScalar(R * .5).add(e); f.y = this.ground(f.x, f.z) + 1; if (this.shadowDirty || !this.shC || this.shC.distanceTo(f) > g) { this.shC = f.clone(); const c = this.sun; c.target.position.set(Math.round(f.x / tx) * tx, Math.round(f.y / tx) * tx, Math.round(f.z / tx) * tx); c.position.copy(c.target.position).addScaledVector(this.sunDir, 80); c.target.updateMatrixWorld(); for (const k in this.pools) this.pools[k].v?.shadow(c.target.position, R); this.r.shadowMap.needsUpdate = true; for (const m of this.shadowOnly) m.visible = m.userData.n > 0; this.shadowDirty = false; } } else { this.sun.position.copy(this.sunDir).multiplyScalar(80); this.sun.target.position.set(0, 0, 0); }
  }
  gpuBytes() { let b = this.bytes + (this.texBytes || 0); for (const k in this.pools) b += this.pools[k].v?.bytes || 0; return b + (this.P.shadow ? this.P.shadow ** 2 * 4 : 0); }
  idle() { return !this.active && !this.queue.length; }
  ground(x, z) { const h = this.d.heightmap, n = h.n, u = (x / h.size + .5) * (n - 1), v = (z / h.size + .5) * (n - 1), a = Math.min(n - 2, Math.max(0, Math.floor(u))), b = Math.min(n - 2, Math.max(0, Math.floor(v))), fu = Math.min(1, Math.max(0, u - a)), fv = Math.min(1, Math.max(0, v - b)), H = this.H, k = (h.max - h.min) / 65535; return h.min + k * ((H[b * n + a] * (1 - fu) + H[b * n + a + 1] * fu) * (1 - fv) + (H[(b + 1) * n + a] * (1 - fu) + H[(b + 1) * n + a + 1] * fu) * fv); }
  stats() { const c = [0, 0, 0]; this.sectors.forEach(s => s.lod >= 0 && c[s.lod]++); let i = 0; for (const k in this.pools) i += this.pools[k].v?.count || 0; return { sectors: c, instSectors: this.sectors.filter(s => s.instReady).length, instances: i, gpuMB: Math.round(this.gpuBytes() / 1048576), texMB: Math.round((this.texBytes || 0) / 1048576), queue: this.queue.length + this.active, textures: `${this.texReady}/${this.texTotal}`, ...this.log }; }
}

// ------------------------------------------------------------------ um ativo instanciado: células de 4 m, LOD e recorte por célula
class Pool {
  static async make(w, name) {
    const p = new Pool(), A = w.d.assets[name]; Object.assign(p, { w, name, A, blocks: new Map(), bytes: 0, count: 0 }); const wind = A.kind === "grass" ? .10 : A.kind === "tree" ? .004 : 0; p.fade = A.kind === "grass" ? 1 : 0;
    p.lods = await Promise.all(A.lods.map(async l => { const g = await w.loadGLB(l.url), ms = []; g.updateMatrixWorld(true); g.traverse(m => m.isMesh && ms.push(m)); let R = 0;
      const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(STRIDE * 64), STRIDE); buf.setUsage(THREE.DynamicDrawUsage);
      const sbuf = new THREE.InstancedInterleavedBuffer(new Float32Array(STRIDE * 64), STRIDE); sbuf.setUsage(THREE.DynamicDrawUsage); const out = { tris: l.tris, n: 0, cap: 64, scap: 64, buf, sbuf, parts: [] };
      for (const m of ms) { const src = m.geometry, plain = new THREE.BufferGeometry(); if (!src.attributes._gi) src.setAttribute("_gi", new THREE.BufferAttribute(new Uint8Array(src.attributes.position.count * 4).fill(255), 4, true)); for (const [k, a] of Object.entries(src.attributes)) plain.setAttribute(k, a.isInterleavedBufferAttribute || a.normalized || m.matrixWorld.determinant() !== 1 ? bake(a, k, m.matrixWorld, m) : a); plain.setIndex(src.index); plain.computeBoundingSphere(); R = Math.max(R, plain.boundingSphere.center.length() + plain.boundingSphere.radius); p.bytes += World.size({ traverse: f => f({ geometry: plain }) });
        const mk = b => { const g2 = new THREE.InstancedBufferGeometry(); for (const [k, a] of Object.entries(plain.attributes)) g2.setAttribute(k, a); g2.setIndex(plain.index); attach(g2, b); g2.instanceCount = 0; g2.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity); return g2; };
        const mn = m.material.name, opt = { wind, msaa: w.P.msaa, fade: p.fade ? [w.P.grass * .7, w.P.grass] : null }; const vis = new THREE.Mesh(mk(buf), w.mats.get(mn, true, opt)); vis.frustumCulled = false; vis.receiveShadow = A.kind !== "far"; vis.name = `${name}:${mn}`; vis.matrixAutoUpdate = false; w.scene.add(vis);
        let sh = null; if (A.kind === "tree" || A.kind === "solid") { sh = new THREE.Mesh(mk(sbuf), vis.material); sh.customDepthMaterial = w.mats.depth(mn, true, { wind: 0 }); sh.frustumCulled = false; sh.name = vis.name + ":sombra"; sh.matrixAutoUpdate = false; sh.castShadow = true; sh.visible = false; sh.userData.n = 0; sh.onBeforeShadow = () => { sh.geometry.instanceCount = sh.userData.n; }; sh.onBeforeRender = () => { sh.geometry.instanceCount = 0; }; w.shadowOnly.push(sh); w.scene.add(sh); }        // onBeforeRender zera: a malha existe só no mapa de sombra
        out.parts.push({ vis, sh, mn, opt }); }
      out.R = R; return out; })); p.R = Math.max(...p.lods.map(l => l.R)); return p;
  }
  add(id, ab, cell, P) {
    let src = new Float32Array(ab); const ST = 13, N = src.length / ST; const keep = this.fade && P ? P.grassDensity : 1, cells = new Map(); for (let i = 0; i < N; i++) { if (keep < 1 && ((i * .61803) % 1) > keep) continue; const o = i * ST, k = Math.floor(src[o] / cell) + "," + Math.floor(src[o + 2] / cell); (cells.get(k) || cells.set(k, []).get(k)).push(i); }
    let n = 0; for (const c of cells.values()) n += c.length; const dst = new Float32Array(n * STRIDE), C = []; let w = 0; for (const c of cells.values()) { const a = w; let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9, S = 0; for (const i of c) { const o = i * ST; for (let k = 0; k < ST; k++) dst[w * STRIDE + k] = src[o + k]; x0 = Math.min(x0, src[o]); x1 = Math.max(x1, src[o]); y0 = Math.min(y0, src[o + 1]); y1 = Math.max(y1, src[o + 1]); z0 = Math.min(z0, src[o + 2]); z1 = Math.max(z1, src[o + 2]); S = Math.max(S, src[o + 7]); w++; } const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2; C.push({ a, b: w, x: cx, y: cy, z: cz, r: Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + this.R * S }); }
    this.blocks.set(id, { dst, C }); this.w.poolDirty = true; this.w.shadowDirty = true;
  }
  remove(id) { this.blocks.delete(id); this.w.poolDirty = true; }
  bin(e, fr, P) {
    const L = this.lods, D = this.A.distances, k = this.A.kind, bias = k === "tree" ? P.treeBias : k === "grass" ? Math.min(1.4, .6 + P.treeBias * .4) : P.treeBias, max = k === "grass" ? P.grass : k === "far" ? P.far : k === "tree" ? 1e9 : 90 * Math.max(.6, P.treeBias), pick = L.map(() => []); const need = L.map(() => 0);
    for (const { dst, C } of this.blocks.values()) for (const c of C) { const d = Math.hypot(c.x - e.x, c.y - e.y, c.z - e.z) - c.r * .5; if (d > max) continue; _s.center.set(c.x, c.y, c.z); _s.radius = c.r; if (!fr.intersectsSphere(_s)) continue; let l = d < D[0] * bias ? 0 : d < D[1] * bias ? 1 : 2; l = Math.min(l, L.length - 1); pick[l].push(dst, c.a, c.b); need[l] += c.b - c.a; }
    this.count = 0; L.forEach((l, i) => { this.fill(l, pick[i], need[i], false); this.count += need[i]; });
  }
  shadow(c, R) { const l = this.lods[Math.min(1, this.lods.length - 1)]; if (!l.parts.some(p => p.sh)) return; const pick = []; let n = 0; for (const { dst, C } of this.blocks.values()) for (const k of C) if (Math.hypot(k.x - c.x, k.z - c.z) < R * 1.45 + k.r) { pick.push(dst, k.a, k.b); n += k.b - k.a; } this.fill(l, pick, n, true); }
  fill(l, pick, n, sh) {
    const bk = sh ? "sbuf" : "buf", ck = sh ? "scap" : "cap"; if (n > l[ck]) { l[ck] = Math.ceil(n * 1.35); const nb = new THREE.InstancedInterleavedBuffer(new Float32Array(l[ck] * STRIDE), STRIDE); nb.setUsage(THREE.DynamicDrawUsage); l[bk] = nb; for (const p of l.parts) { const m = sh ? p.sh : p.vis; if (!m) continue; m.geometry.dispose(); attach(m.geometry, nb); } }
    const b = l[bk]; let w = 0; for (let i = 0; i < pick.length; i += 3) { const s = pick[i].subarray(pick[i + 1] * STRIDE, pick[i + 2] * STRIDE); b.array.set(s, w); w += s.length; } if (w) { b.clearUpdateRanges(); b.addUpdateRange(0, w); b.needsUpdate = true; } for (const p of l.parts) { const m = sh ? p.sh : p.vis; if (!m) continue; m.geometry.instanceCount = n; if (sh) m.userData.n = n; else m.visible = n > 0; } if (!sh) l.n = n;
  }
}
function attach(g, b) { const a = (o, n) => new THREE.InterleavedBufferAttribute(b, n, o); g.setAttribute("iPos", a(0, 3)); g.setAttribute("iQuat", a(3, 4)); g.setAttribute("iST", a(7, 2)); g.setAttribute("iGi", a(9, 4)); }
function bake(a, k, M, mesh) { const n = a.count, z = a.itemSize, o = new Float32Array(n * z), nm = new THREE.Matrix3().getNormalMatrix(M); for (let i = 0; i < n; i++) { if (k === "position" || k === "normal") { _v.fromBufferAttribute(a, i); k === "position" ? _v.applyMatrix4(M) : _v.applyMatrix3(nm).normalize(); o[i * z] = _v.x; o[i * z + 1] = _v.y; o[i * z + 2] = _v.z; } else for (let c = 0; c < z; c++) o[i * z + c] = a.getComponent(i, c); } return new THREE.BufferAttribute(o, z); }
