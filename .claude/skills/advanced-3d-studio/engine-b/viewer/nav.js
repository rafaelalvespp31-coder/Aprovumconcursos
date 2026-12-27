// Navegação: caminhada com colisão e solo, voo livre (atravessa), drone com inércia (não atravessa) e órbita de toque.
import * as THREE from "three";
const EYE = 1.68, RAD = .32, STEP = .38, G = 14, _f = new THREE.Vector3(), _r = new THREE.Vector3(), _w = new THREE.Vector3();
export class Nav {
  constructor(cam, world, dom) {
    Object.assign(this, { cam, world, dom, mode: "walk", yaw: 0, pitch: 0, vel: new THREE.Vector3(), keys: new Set(), stick: [0, 0], lift: 0, boost: false, onGround: true, locked: false, enabled: true, bank: 0 }); cam.rotation.order = "YXZ"; const B = world.d.colliders;
    this.boxes = B.boxes.map(([x, z, hx, hz, rot, y0, y1]) => ({ x, z, hx, hz, c: Math.cos(rot), s: Math.sin(rot), y0, y1 })); this.cyls = B.cylinders.map(([x, z, r, y0, y1]) => ({ x, z, r, y0, y1 })); this.grid = new Map(); const put = (o, R) => { for (let i = Math.floor((o.x - R) / 8); i <= Math.floor((o.x + R) / 8); i++) for (let j = Math.floor((o.z - R) / 8); j <= Math.floor((o.z + R) / 8); j++) { const k = i + "," + j; (this.grid.get(k) || this.grid.set(k, []).get(k)).push(o); } }; this.boxes.forEach(b => put(b, Math.hypot(b.hx, b.hz) + 1)); this.cyls.forEach(c => put(c, c.r + 1)); this.listen();
  }
  listen() {
    const d = this.dom; this.onKey = e => { if (e.target.closest?.("input,textarea,select")) return; const dn = e.type === "keydown"; if (["Space", "ControlLeft", "ControlRight", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code) || (e.ctrlKey && /^Key[WASD]$/.test(e.code))) e.preventDefault(); dn ? this.keys.add(e.code) : this.keys.delete(e.code); if (dn && /^(Key[WASD]|Arrow)/.test(e.code)) this.onMove?.(); };
    addEventListener("keydown", this.onKey); addEventListener("keyup", this.onKey); addEventListener("blur", () => this.keys.clear()); document.addEventListener("pointerlockchange", () => { this.locked = document.pointerLockElement === d; if (!this.locked) this.keys.clear(); this.onLock?.(this.locked); }); document.addEventListener("mousemove", e => { if (this.locked) this.look(e.movementX, e.movementY, .0021); });
    // arrastar também olha (toque, ou mouse sem captura)
    const T = new Map(); d.addEventListener("pointerdown", e => { if (this.locked) return; T.set(e.pointerId, [e.clientX, e.clientY]); try { d.setPointerCapture(e.pointerId); } catch {} }); d.addEventListener("pointermove", e => { const p = T.get(e.pointerId); if (!p || this.locked) return; this.look(e.clientX - p[0], e.clientY - p[1], e.pointerType === "touch" ? -.0045 : -.003); T.set(e.pointerId, [e.clientX, e.clientY]); }); for (const n of ["pointerup", "pointercancel"]) d.addEventListener(n, e => T.delete(e.pointerId));
    d.addEventListener("wheel", e => { e.preventDefault(); this.cam.fov = Math.min(75, Math.max(18, this.cam.fov * (1 + Math.sign(e.deltaY) * .06))); this.cam.updateProjectionMatrix(); }, { passive: false });
  }
  capture() { const p = this.dom.requestPointerLock?.(); p?.catch?.(() => {}); }
  look(dx, dy, k) { if (!this.enabled) return; const z = this.cam.fov / 58; this.yaw -= dx * k * z; this.pitch = Math.max(-1.55, Math.min(1.55, this.pitch - dy * k * z)); this.onMove?.(); }
  setMode(m) { if (m === "walk" && this.mode !== "walk") { this.vel.set(0, 0, 0); this.escape(); } this.mode = m; this.onMode?.(m); }
  place(p, t) { this.cam.position.set(...p); if (t) { _f.set(...t).sub(this.cam.position); this.yaw = Math.atan2(-_f.x, -_f.z); this.pitch = Math.atan2(_f.y, Math.hypot(_f.x, _f.z)); } this.sync(); }
  sync() { this.cam.rotation.set(this.pitch, this.yaw, this.bank); }
  fromCamera() { const e = new THREE.Euler().setFromQuaternion(this.cam.quaternion, "YXZ"); this.yaw = e.y; this.pitch = e.x; this.bank = 0; this.sync(); }
  near(x, z) { return this.grid.get(Math.floor(x / 8) + "," + Math.floor(z / 8)) || []; }
  // penetração horizontal de um círculo em um obstáculo -> [dx, dz] ou null
  push(o, x, z, R) {
    if (o.r) { const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), m = o.r + R; return d >= m ? null : d < 1e-5 ? [m, 0] : [dx / d * (m - d), dz / d * (m - d)]; }
    const dx = x - o.x, dz = z - o.z, lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c, cx = Math.max(-o.hx, Math.min(o.hx, lx)), cz = Math.max(-o.hz, Math.min(o.hz, lz)); let px, pz; const ex = lx - cx, ez = lz - cz, d = Math.hypot(ex, ez); if (d >= R) return null;
    if (d > 1e-6) { px = ex / d * (R - d); pz = ez / d * (R - d); } else { const a = o.hx - Math.abs(lx), b = o.hz - Math.abs(lz); if (a < b) { px = Math.sign(lx || 1) * (a + R); pz = 0; } else { px = 0; pz = Math.sign(lz || 1) * (b + R); } } return [px * o.c + pz * o.s, -px * o.s + pz * o.c];
  }
  inside(x, y, z, R = 0) { return this.near(x, z).find(o => y > o.y0 - R && y < o.y1 + R && this.push(o, x, z, Math.max(R, .001))) || null; }
  floor(x, z, feet) { let y = this.world.ground(x, z); for (const o of this.near(x, z)) if (o.y1 <= feet + STEP && o.y1 > y && this.push(o, x, z, .12)) y = o.y1; return y; }
  slide(p, y0, y1, R) { for (let k = 0; k < 4; k++) { let hit = false; for (const o of this.near(p.x, p.z)) { if (y1 <= o.y0 || y0 >= o.y1) continue; const v = this.push(o, p.x, p.z, R); if (v) { p.x += v[0]; p.z += v[1]; hit = true; this.touched = o; } } if (!hit) return; } }
  escape() { const p = this.cam.position; const f = this.world.ground(p.x, p.z), top = p.y - EYE; if (this.inside(p.x, f + 1, p.z, RAD) && top < f + STEP) this.slide(p, f + STEP, f + EYE, RAD); this.limit(p); }
  limit(p) { const m = this.world.d.size / 2 - 1.5; if (this.mode === "walk") { p.x = Math.max(-m, Math.min(m, p.x)); p.z = Math.max(-m, Math.min(m, p.z)); } else { const L = this.world.d.size * 1.5; p.x = Math.max(-L, Math.min(L, p.x)); p.z = Math.max(-L, Math.min(L, p.z)); p.y = Math.min(260, p.y); } }
  input() { const k = this.keys, a = (...c) => c.some(x => k.has(x)) ? 1 : 0; return { x: a("KeyD", "ArrowRight") - a("KeyA", "ArrowLeft") + this.stick[0], z: a("KeyW", "ArrowUp") - a("KeyS", "ArrowDown") - this.stick[1], up: a("Space") - a("ControlLeft", "ControlRight", "KeyC") + this.lift, run: a("ShiftLeft", "ShiftRight") || this.boost }; }
  update(dt) {
    if (!this.enabled) return; dt = Math.min(dt, .1); for (let t = dt; t > 1e-6; t -= 1 / 60) this.tick(Math.min(t, 1 / 60)); this.sync();
  }
  tick(dt) {
    const i = this.input(), p = this.cam.position, L = Math.hypot(i.x, i.z); if (L > 1) { i.x /= L; i.z /= L; } this.touched = null; const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    if (this.mode === "walk") {
      const v = i.run ? 6.2 : 2.6, a = 1 - Math.exp(-dt * (this.onGround ? 11 : 2)); _w.set(-sy * i.z + cy * i.x, 0, -cy * i.z - sy * i.x).multiplyScalar(v); this.vel.x += (_w.x - this.vel.x) * a; this.vel.z += (_w.z - this.vel.z) * a; const ch = i.up < 0 ? .62 : 1; this.h = (this.h ?? EYE) + (EYE * ch - (this.h ?? EYE)) * (1 - Math.exp(-dt * 10)); let feet = p.y - this.h;
      const ox = p.x, oz = p.z; p.x += this.vel.x * dt; p.z += this.vel.z * dt; this.slide(p, feet + STEP, feet + this.h + .1, RAD); this.limit(p); const run = Math.hypot(p.x - ox, p.z - oz); let g = this.floor(p.x, p.z, feet); if (this.onGround && g - feet > Math.max(.05, run * 1.6) + STEP) { p.x = ox; p.z = oz; g = this.floor(ox, oz, feet); }        // encosta íngreme demais
      if (i.up > 0 && this.onGround) { this.vel.y = 4.6; this.onGround = false; } this.vel.y -= G * dt; feet += this.vel.y * dt; if (feet <= g || (this.onGround && feet - g < .45)) { feet = this.onGround ? feet + (g - feet) * (1 - Math.exp(-dt * 22)) : g; if (feet < g - .3) feet = g; this.vel.y = 0; this.onGround = true; } else this.onGround = false; p.y = feet + this.h;
    } else {
      const drone = this.mode === "drone", sp = (drone ? 7 : 11) * (i.run ? 3.2 : 1), cp = drone ? 1 : Math.cos(this.pitch), spt = drone ? 0 : Math.sin(this.pitch); _w.set(-sy * cp * i.z + cy * i.x, spt * i.z + i.up * .8, -cy * cp * i.z - sy * i.x).multiplyScalar(sp); this.vel.lerp(_w, 1 - Math.exp(-dt * (drone ? 1.7 : 6))); p.addScaledVector(this.vel, dt);
      if (drone) { const R = .45; this.slide(p, p.y - R, p.y + R, R); const g = this.world.ground(p.x, p.z) + .6; if (p.y < g) { p.y = g; this.vel.y = Math.max(0, this.vel.y); } const lat = this.vel.x * cy - this.vel.z * sy; this.bank += (-lat * .012 - this.bank) * (1 - Math.exp(-dt * 3)); }
      else { this.bank *= Math.exp(-dt * 8); const g = this.world.ground(p.x, p.z) + .25; if (p.y < g) p.y = g; } this.limit(p);
    }
    if (this.mode === "walk") this.bank = 0;
  }
}
