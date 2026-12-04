import * as THREE from "three";
import { ACTORS, CHECKS, KEYFRAMES, POSES, type ActorId, type LayoutKind, type Pose } from "./poses";

/**
 * Motor 3D da home APROVUM.
 *
 * Mesma lógica do projeto de referência (Butterly): um canvas fixo em tela cheia, uma cena com hierarquia de grupos
 * (root → float → malhas), poses-chave por seção, interpolação easeInOutCubic entre elas e amortecimento exponencial
 * do progresso de rolagem. Rolar para cima reproduz as mesmas transições ao contrário.
 *
 * As artes oficiais são planos com textura (não são modelos 3D): ganham profundidade por camadas, rotação, sombra,
 * paralaxe e objetos 3D reais ao redor (órbitas, satélite com a marca, marcas de aprovação).
 */

const CAMZ = 10;
const FOV = 32;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const rad = (d: number) => (d * Math.PI) / 180;

export type Assets = { hero: string; concursos: string; materias: string; questoes: string; esfera: string; mentor: string; marca: string };

export type EngineOptions = {
  canvas: HTMLCanvasElement;
  host: HTMLElement;
  /** scrollY (coordenada do documento) em que cada keyframe fica exatamente na tela. */
  tops: () => number[];
  reduced: boolean;
  lowPower: boolean;
  assets: Assets;
  onReady: () => void;
  onFail: () => void;
};

export type Engine = { destroy: () => void; kick: () => void; setProgressListener: (fn: (kf: number) => void) => void };

type Fade = (o: number) => void;
type Actor = {
  id: string;
  aspect: number;
  cap?: number;
  root: THREE.Group;
  float: THREE.Group;
  fades: Fade[];
  phase: number;
  /** quanto este ator acompanha o movimento do ponteiro (profundidade) */
  depth: number;
};

const VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = /* glsl */ `
uniform sampler2D map; uniform float uOpacity; uniform float uRadius; uniform float uAspect; uniform float uFeather;
varying vec2 vUv;
float sdRoundRect(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
void main(){
  vec4 c = texture2D(map, vUv);
  float a = 1.0;
  if (uRadius > 0.0) { vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0); a = 1.0 - smoothstep(-0.0025, 0.0025, sdRoundRect(p, vec2(uAspect * 0.5, 0.5), uRadius)); }
  if (uFeather > 0.0) { a *= smoothstep(0.0, uFeather, vUv.x) * smoothstep(0.0, uFeather, 1.0 - vUv.x) * smoothstep(0.0, uFeather, vUv.y) * smoothstep(0.0, uFeather, 1.0 - vUv.y); }
  gl_FragColor = vec4(c.rgb, c.a * a * uOpacity);
  #include <colorspace_fragment>
}`;

function roundRectPath(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** Sombra suave e realista sob um plano retangular (desenhada uma vez, reutilizada). */
function makeShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 288;
  const g = c.getContext("2d")!;
  g.shadowColor = "rgba(17,17,17,0.9)";
  g.shadowBlur = 38;
  g.shadowOffsetX = 2000;
  roundRectPath(g, 70 - 2000, 52, 372, 184, 26);
  g.fillStyle = "#000";
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeEllipseShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 96;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(128, 48, 4, 128, 48, 124);
  grd.addColorStop(0, "rgba(17,17,17,0.55)");
  grd.addColorStop(1, "rgba(17,17,17,0)");
  g.save();
  g.scale(1, 0.38);
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 96 / 0.38);
  g.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Painel de vidro (informativo) desenhado em canvas: ícone, título e legenda. */
function makePanelTexture(label: string, sub: string, icon: "escudo" | "edital"): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 760;
  c.height = 262;
  const g = c.getContext("2d")!;
  g.shadowColor = "rgba(17,17,17,0.30)";
  g.shadowBlur = 34;
  g.shadowOffsetY = 14;
  roundRectPath(g, 30, 24, 700, 186, 36);
  g.fillStyle = "rgba(255,255,255,0.86)";
  g.fill();
  g.shadowColor = "transparent";
  g.lineWidth = 2.5;
  g.strokeStyle = "rgba(255,255,255,0.95)";
  g.stroke();
  roundRectPath(g, 36, 30, 688, 174, 31);
  g.lineWidth = 1.5;
  g.strokeStyle = "rgba(17,17,17,0.08)";
  g.stroke();
  // bloco do ícone
  roundRectPath(g, 68, 62, 110, 110, 28);
  g.fillStyle = "#111111";
  g.fill();
  g.save();
  g.translate(123, 117);
  g.fillStyle = "#D71920";
  g.strokeStyle = "#D71920";
  g.lineWidth = 7;
  g.lineJoin = "round";
  if (icon === "escudo") {
    g.beginPath();
    g.moveTo(0, -36);
    g.lineTo(30, -24);
    g.lineTo(30, 4);
    g.quadraticCurveTo(28, 26, 0, 40);
    g.quadraticCurveTo(-28, 26, -30, 4);
    g.lineTo(-30, -24);
    g.closePath();
    g.stroke();
    g.beginPath();
    g.moveTo(-12, 2);
    g.lineTo(-3, 12);
    g.lineTo(14, -10);
    g.stroke();
  } else {
    roundRectPath(g, -32, -30, 64, 62, 10);
    g.stroke();
    g.beginPath();
    g.moveTo(-32, -10);
    g.lineTo(32, -10);
    g.stroke();
    g.beginPath();
    g.arc(0, 12, 9, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  g.fillStyle = "#111111";
  g.textBaseline = "alphabetic";
  g.font = '800 44px "Sora Variable", Sora, Inter, sans-serif';
  g.fillText(label, 206, 108);
  g.fillStyle = "#858585";
  g.font = '500 28px Inter, sans-serif';
  g.fillText(sub, 207, 150);
  // fio vermelho de destaque
  g.fillStyle = "#D71920";
  roundRectPath(g, 207, 170, 84, 6, 3);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Polígono de uma linha poligonal com espessura (miter). */
function thickPolyline(pts: Array<[number, number]>, w: number): THREE.Shape {
  const n = pts.length;
  const left: Array<[number, number]> = [];
  const right: Array<[number, number]> = [];
  const norm = (a: [number, number], b: [number, number]): [number, number] => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    return [-dy / l, dx / l];
  };
  for (let i = 0; i < n; i++) {
    const pi = pts[i]!;
    const n1 = i > 0 ? norm(pts[i - 1]!, pi) : norm(pi, pts[i + 1]!);
    const n2 = i < n - 1 ? norm(pi, pts[i + 1]!) : n1;
    let mx = n1[0] + n2[0];
    let my = n1[1] + n2[1];
    const ml = Math.hypot(mx, my) || 1;
    mx /= ml;
    my /= ml;
    const dot = mx * n1[0] + my * n1[1] || 1;
    const k = w / 2 / dot;
    left.push([pi[0] + mx * k, pi[1] + my * k]);
    right.push([pi[0] - mx * k, pi[1] - my * k]);
  }
  const poly = [...left, ...right.reverse()];
  const s = new THREE.Shape();
  poly.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return s;
}

function ellipsePoints(rx: number, ry: number, n = 160): Float32Array {
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    a[i * 3] = Math.cos(t) * rx;
    a[i * 3 + 1] = Math.sin(t) * ry;
    a[i * 3 + 2] = 0;
  }
  return a;
}

export function createEngine(o: EngineOptions): Engine {
  let destroyed = false;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: o.canvas, antialias: !o.lowPower, alpha: true, powerPreference: "high-performance" });
  } catch {
    o.onFail();
    return { destroy() {}, kick() {}, setProgressListener() {} };
  }
  renderer.setClearColor(0xffffff, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const dprCap = o.lowPower ? 1.5 : 2;
  let dpr = Math.min(window.devicePixelRatio || 1, dprCap);
  renderer.setPixelRatio(dpr);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  camera.position.set(0, 0, CAMZ);

  // Luzes (só afetam os objetos 3D reais: marcas, satélite).
  scene.add(new THREE.AmbientLight(0xffffff, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(3, 4, 6);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xd71920, 1.1);
  rim.position.set(-4, -2, 3);
  scene.add(rim);

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => (disposables.push(d), d);

  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const loader = new THREE.TextureLoader();
  function loadTexture(url: string): Promise<THREE.Texture> {
    return new Promise((resolve, reject) =>
      loader.load(
        url,
        (t) => {
          if (destroyed) { t.dispose(); reject(new Error("destroyed")); return; }
          t.colorSpace = THREE.SRGBColorSpace;
          t.anisotropy = maxAniso;
          track(t);
          resolve(t);
        },
        undefined,
        reject,
      ),
    );
  }

  const shadowTex = track(makeShadowTexture());
  const ellipseTex = track(makeEllipseShadowTexture());

  // ───────────────────────── atores ─────────────────────────
  const actors = new Map<ActorId, Actor>();
  const planeMats: Array<{ mat: THREE.ShaderMaterial; id: ActorId }> = [];

  function newActor(id: ActorId): Actor {
    const root = new THREE.Group();
    const float = new THREE.Group();
    root.add(float);
    root.visible = false;
    scene.add(root);
    const def = ACTORS[id];
    const a: Actor = { id, aspect: def.aspect, cap: def.cap, root, float, fades: [], phase: Math.random() * 6.28, depth: 1 };
    actors.set(id, a);
    return a;
  }

  function addImagePlane(a: Actor, tex: THREE.Texture, radius: number, withShadow: boolean, feather = 0) {
    const geo = track(new THREE.PlaneGeometry(a.aspect, 1));
    const mat = track(
      new THREE.ShaderMaterial({
        uniforms: { map: { value: tex }, uOpacity: { value: 0 }, uRadius: { value: radius }, uAspect: { value: a.aspect }, uFeather: { value: feather } },
        vertexShader: VERT,
        fragmentShader: FRAG,
        transparent: true,
        depthWrite: false,
      }),
    );
    const mesh = new THREE.Mesh(geo, mat);
    a.float.add(mesh);
    a.fades.push((v) => { mat.uniforms.uOpacity!.value = v; });
    planeMats.push({ mat, id: a.id as ActorId });
    if (withShadow) {
      const sgeo = track(new THREE.PlaneGeometry(a.aspect * 1.22, 1.3));
      const smat = track(new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0 }));
      const sh = new THREE.Mesh(sgeo, smat);
      sh.position.set(0.0, -0.05, -0.02);
      a.float.add(sh);
      a.fades.push((v) => { smat.opacity = v * 0.34; });
    }
  }

  function buildOrbit(parent: THREE.Object3D, radius: number, satRadius: number, markTex: THREE.Texture, count: number) {
    const rings: THREE.LineLoop[] = [];
    const ringGroup = new THREE.Group();
    parent.add(ringGroup);
    const mats: THREE.LineBasicMaterial[] = [];
    const specs = [
      { rx: 1.0, ry: 0.28, tilt: [0.5, 0.2, 0.3], op: 0.7 },
      { rx: 1.18, ry: 0.4, tilt: [-0.4, 0.3, -0.5], op: 0.45 },
      { rx: 0.86, ry: 0.22, tilt: [0.15, -0.35, 1.1], op: 0.4 },
    ].slice(0, count);
    specs.forEach((s, i) => {
      const geo = track(new THREE.BufferGeometry());
      geo.setAttribute("position", new THREE.BufferAttribute(ellipsePoints(radius * s.rx, radius * s.ry), 3));
      const mat = track(new THREE.LineBasicMaterial({ color: 0xd71920, transparent: true, opacity: 0, depthWrite: false }));
      mats.push(mat);
      const ring = new THREE.LineLoop(geo, mat);
      ring.rotation.set(s.tilt[0]!, s.tilt[1]!, s.tilt[2]!);
      ring.userData = { i, base: s.op };
      ringGroup.add(ring);
      rings.push(ring);
    });
    // satélite: esfera preta com a marca (objeto 3D independente que orbita)
    const sat = new THREE.Group();
    const sgeo = track(new THREE.SphereGeometry(satRadius, 32, 24));
    const smat = track(new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.18, metalness: 0.35, transparent: true, opacity: 0 }));
    sat.add(new THREE.Mesh(sgeo, smat));
    const dgeo = track(new THREE.PlaneGeometry(satRadius * 1.7, satRadius * 1.7 * (348 / 800)));
    const dmat = track(new THREE.MeshBasicMaterial({ map: markTex, transparent: true, depthWrite: false, opacity: 0 }));
    const decal = new THREE.Mesh(dgeo, dmat);
    decal.position.z = satRadius * 1.01;
    sat.add(decal);
    parent.add(sat);
    return { rings, mats, sat, smat, dmat, radius };
  }

  type Orbit = ReturnType<typeof buildOrbit>;
  const orbits: Array<{ orbit: Orbit; speed: number; tilt: number; hostOpacity: () => number }> = [];
  let introT = 0;

  /** Plano de vidro com texto: ator próprio. */
  function addPanel(id: "painelA" | "painelB", label: string, sub: string, icon: "escudo" | "edital") {
    const a = newActor(id);
    const tex = track(makePanelTexture(label, sub, icon));
    tex.anisotropy = maxAniso;
    const geo = track(new THREE.PlaneGeometry(a.aspect, 1));
    const mat = track(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
    a.float.add(new THREE.Mesh(geo, mat));
    a.fades.push((v) => { mat.opacity = v; });
    a.depth = 1.8;
  }

  // Marcas de aprovação 3D (cenário)
  const checkShape = thickPolyline([[-0.5, 0.02], [-0.2, -0.3], [0.5, 0.44]], 0.17);
  const checkGeo = track(
    new THREE.ExtrudeGeometry(checkShape, {
      depth: 0.09,
      bevelEnabled: !o.lowPower,
      bevelSize: 0.014,
      bevelThickness: 0.014,
      bevelSegments: 2,
    }),
  );
  checkGeo.center();
  const checks: Array<{ mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }> = [];

  // Fundo: grande chevron "A" translúcido (arquitetura) em paralaxe
  const chevShape = new THREE.Shape();
  ([[-1, -1], [-0.56, -1], [0, 0.06], [0.56, -1], [1, -1], [0.24, 1], [-0.24, 1]] as Array<[number, number]>).forEach(([x, y], i) => (i ? chevShape.lineTo(x, y) : chevShape.moveTo(x, y)));
  chevShape.closePath();
  const chevGeo = track(new THREE.ShapeGeometry(chevShape));
  const chevMat = track(new THREE.MeshBasicMaterial({ color: 0xf1f1f1, transparent: true, opacity: 0.0, depthWrite: false }));
  const chev = new THREE.Mesh(chevGeo, chevMat);
  chev.position.z = -7;
  scene.add(chev);
  const chev2Mat = track(new THREE.MeshBasicMaterial({ color: 0xd71920, transparent: true, opacity: 0, depthWrite: false }));
  const chev2 = new THREE.Mesh(chevGeo, chev2Mat);
  chev2.position.z = -7.2;
  scene.add(chev2);

  // Partículas discretas
  const pCount = o.lowPower ? 36 : 90;
  const ppos = new Float32Array(pCount * 3);
  const pcol = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    ppos[i * 3] = (Math.random() - 0.5) * 16;
    ppos[i * 3 + 1] = (Math.random() - 0.5) * 18;
    ppos[i * 3 + 2] = -3 + Math.random() * 5;
    const red = Math.random() < 0.14;
    pcol[i * 3] = red ? 0.84 : 0.52;
    pcol[i * 3 + 1] = red ? 0.1 : 0.52;
    pcol[i * 3 + 2] = red ? 0.12 : 0.52;
  }
  const pgeo = track(new THREE.BufferGeometry());
  pgeo.setAttribute("position", new THREE.BufferAttribute(ppos, 3));
  pgeo.setAttribute("color", new THREE.BufferAttribute(pcol, 3));
  const pmat = track(new THREE.PointsMaterial({ size: 0.045, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, sizeAttenuation: true }));
  const points = new THREE.Points(pgeo, pmat);
  scene.add(points);

  // ───────────────────────── estado ─────────────────────────
  const tmp: Pose = { x: 0, y: 0, z: 0, w: 0, rx: 0, ry: 0, rz: 0, o: 0 };
  let layout: LayoutKind = "wide";
  let visW = 1;
  let visH = 1;
  let cur = 0; // keyframe suavizado
  let target = 0;
  let listener: ((kf: number) => void) | null = null;
  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
  let raf = 0;
  let running = false;
  let ready = false;
  let introStart = 0;
  let last = 0;
  let clock = 0;
  let lastRendered = -1;
  const frameBuf: number[] = [];
  let degraded = false;

  function resize() {
    const w = Math.max(1, o.host.clientWidth);
    const h = Math.max(1, o.host.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    visH = 2 * CAMZ * Math.tan(rad(FOV / 2));
    visW = visH * camera.aspect;
    const next: LayoutKind = camera.aspect < 0.95 ? "tall" : "wide";
    if (next !== layout || checks.length === 0) { layout = next; rebuildChecks(); }
    lastRendered = -1;
    kick();
  }

  function rebuildChecks() {
    for (const c of checks) { scene.remove(c.mesh); c.mat.dispose(); }
    checks.length = 0;
    const defs = CHECKS[layout].slice(0, o.lowPower ? 2 : 4);
    defs.forEach((d) => {
      const mat = new THREE.MeshStandardMaterial({ color: d.color, roughness: 0.32, metalness: 0.2, transparent: true, opacity: 0 });
      const mesh = new THREE.Mesh(checkGeo, mat);
      scene.add(mesh);
      checks.push({ mesh, mat });
    });
  }

  function kfFromScroll(y: number): number {
    const tops = o.tops();
    const t0 = tops[0] ?? 0;
    if (tops.length < 2 || y <= t0) return 0;
    for (let i = 0; i < tops.length - 1; i++) {
      const a = tops[i]!;
      const b = tops[i + 1]!;
      if (y < b) return i + (y - a) / Math.max(1, b - a);
    }
    return tops.length - 1;
  }

  function isVisible(): boolean {
    const tops = o.tops();
    const end = (tops[tops.length - 1] ?? 0) + window.innerHeight * 1.02;
    return window.scrollY < end;
  }

  function applyActors(dt: number) {
    const i = Math.min(KEYFRAMES - 2, Math.floor(cur));
    const t = easeInOutCubic(clamp(cur - i));
    const table = POSES[layout];
    const intro = o.reduced ? 1 : easeInOutCubic(introT);
    const px = ptr.x;
    const py = ptr.y;
    // retrato largo (tablet): sobra altura para o texto; desce a composição um pouco
    const yShift = layout === "tall" ? clamp((camera.aspect - 0.5) * 0.4, 0, 0.12) : 0;

    for (const [id, a] of actors) {
      const A = table[id][i]!;
      const B = table[id][i + 1]!;
      tmp.x = lerp(A.x, B.x, t);
      tmp.y = lerp(A.y, B.y, t);
      tmp.z = lerp(A.z, B.z, t);
      tmp.w = lerp(A.w, B.w, t);
      tmp.rx = lerp(A.rx, B.rx, t);
      tmp.ry = lerp(A.ry, B.ry, t);
      tmp.rz = lerp(A.rz, B.rz, t);
      tmp.o = lerp(A.o, B.o, t);
      if (id === "hero") {
        // abertura: o personagem emerge do fundo, com profundidade
        tmp.o *= intro;
        tmp.z -= (1 - intro) * 2.2;
        tmp.y -= (1 - intro) * 0.04;
      }
      a.root.visible = tmp.o > 0.004;
      if (!a.root.visible) continue;
      const k = (CAMZ - tmp.z) / CAMZ;
      const sizeK = lerp(1, k, 0.6);
      let width = tmp.w * visW * sizeK;
      if (a.cap) width = Math.min(width, a.cap * visH * sizeK * a.aspect);
      const s = width / a.aspect;
      a.root.position.set(tmp.x * visW * k, (tmp.y - yShift) * visH * k, tmp.z);
      a.root.scale.setScalar(s);
      a.root.rotation.set(rad(tmp.rx), rad(tmp.ry), rad(tmp.rz));
      // movimentos próprios (flutuação + paralaxe do ponteiro)
      const fl = o.reduced ? 0 : Math.sin(clock * 0.9 + a.phase) * 0.012;
      a.float.position.y = fl;
      a.float.rotation.y = px * 0.05 * a.depth;
      a.float.rotation.x = -py * 0.035 * a.depth;
      for (const f of a.fades) f(tmp.o);
    }

    // satélites e órbitas
    for (const orb of orbits) {
      const hostO = orb.hostOpacity();
      const sp = o.reduced ? 0 : clock * orb.speed;
      orb.orbit.rings.forEach((r, n) => {
        r.rotation.z = (r.userData.i === 2 ? 1.1 : r.userData.i === 1 ? -0.5 : 0.3) + sp * (0.35 + n * 0.12);
        (r.material as THREE.LineBasicMaterial).opacity = (r.userData.base as number) * hostO * (0.82 + Math.sin(clock * 1.4 + n) * 0.18);
      });
      const ang = sp * 1.5 + 1.2;
      const rr = orb.orbit.radius;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      // satélite no anel 0: elipse (rx, ry) com a inclinação do anel
      const spec = orb.orbit.rings[0]!;
      const ex = ca * rr * 1.0;
      const ey = sa * rr * 0.28;
      const v = new THREE.Vector3(ex, ey, 0).applyEuler(spec.rotation);
      orb.orbit.sat.position.set(v.x, v.y, 0.04 + v.z * 0.5);
      const near = 0.88 + clamp((v.z / rr + 1) / 2) * 0.35;
      orb.orbit.sat.scale.setScalar(near);
      // metade de trás da órbita: o satélite some (a esfera o oculta)
      const front = clamp((v.z / rr + 0.15) / 0.35);
      orb.orbit.smat.opacity = hostO * front;
      orb.orbit.dmat.opacity = hostO * front;
    }

    // marcas de aprovação e partículas (cenário)
    const sceneO = intro * (o.reduced ? 0.8 : 1);
    checks.forEach((c, n) => {
      const d = CHECKS[layout][n];
      if (!d) return;
      const k = (CAMZ - d.z) / CAMZ;
      const driftY = d.drift * Math.sin(cur * 1.1 + n * 1.7);
      const driftX = 0.016 * Math.cos(cur * 0.9 + n);
      c.mesh.position.set((d.x + driftX + px * 0.02 * d.z) * visW * k, (d.y + driftY - py * 0.015 * d.z) * visH * k, d.z);
      const sz = d.w * visW * lerp(1, k, 0.6);
      c.mesh.scale.setScalar(sz);
      c.mesh.rotation.set(0.3 + Math.sin(clock * 0.5 + n) * 0.14, (o.reduced ? 0 : Math.sin(clock * d.spin + n * 2) * 0.55) + Math.sin(cur * 0.8 + n) * 0.25, -0.18 + Math.sin(clock * 0.4 + n) * 0.1);
      c.mat.opacity = clamp(sceneO * 0.95 * (1 - clamp((cur - 3.2) / 0.8) * 0.6));
    });
    chev.position.set(visW * 0.26 - cur * 0.5, -visH * 0.08 + cur * 0.7, -7);
    chev.scale.setScalar(visH * 0.7);
    chev.rotation.z = -0.08 + cur * 0.04;
    chevMat.opacity = 0.55 * intro;
    chev2.position.set(visW * 0.26 - cur * 0.5 + 0.22, -visH * 0.08 + cur * 0.7 - 0.1, -7.2);
    chev2.scale.setScalar(visH * 0.7);
    chev2.rotation.z = chev.rotation.z;
    chev2Mat.opacity = 0.05 * intro;
    pmat.opacity = 0.5 * intro * (degraded ? 0 : 1);
    points.position.y = cur * 0.9;
    points.rotation.y = o.reduced ? 0 : clock * 0.02;
    void dt;
  }

  function frame(now: number) {
    raf = 0;
    if (destroyed) return;
    running = false;
    if (document.hidden || !isVisible()) return;
    const dt = Math.min(0.1, last ? (now - last) / 1000 : 0.016);
    last = now;
    clock += dt;
    target = kfFromScroll(window.scrollY);
    const k = o.reduced ? 1 : 1 - Math.exp(-dt * 5.5);
    cur = Math.abs(target - cur) < 0.0005 ? target : cur + (target - cur) * k;
    ptr.x += (ptr.tx - ptr.x) * (1 - Math.exp(-dt * 4));
    ptr.y += (ptr.ty - ptr.y) * (1 - Math.exp(-dt * 4));
    if (ready && introT < 1) introT = clamp((now - introStart) / 2600);
    if (listener) listener(cur);

    const idle = !o.reduced; // animações contínuas (flutuação, órbitas)
    const moved = Math.abs(cur - lastRendered) > 0.00005 || introT < 1;
    if (idle || moved) {
      applyActors(dt);
      camera.position.x = ptr.x * 0.18;
      camera.position.y = ptr.y * 0.12;
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
      lastRendered = cur;
    }

    // Degradação adaptativa: se o aparelho não acompanha, reduz resolução e cenário.
    frameBuf.push(dt);
    if (frameBuf.length >= 90) {
      const avg = frameBuf.reduce((s, v) => s + v, 0) / frameBuf.length;
      frameBuf.length = 0;
      if (avg > 0.03 && !degraded) {
        degraded = true;
        dpr = Math.min(dpr, 1);
        renderer.setPixelRatio(dpr);
        resize();
      }
    }
    if (idle || Math.abs(target - cur) > 0.0005 || introT < 1) schedule();
  }

  function schedule() {
    if (running || destroyed) return;
    running = true;
    raf = requestAnimationFrame(frame);
  }
  function kick() {
    last = 0;
    schedule();
  }

  // ───────────────────────── listeners ─────────────────────────
  const onScroll = () => kick();
  const onPtr = (e: PointerEvent) => {
    if (o.lowPower || o.reduced || e.pointerType === "touch") return;
    ptr.tx = (e.clientX / window.innerWidth - 0.5) * 2;
    ptr.ty = (e.clientY / window.innerHeight - 0.5) * 2;
    kick();
  };
  const onVis = () => { if (!document.hidden) kick(); };
  const onLost = (e: Event) => { e.preventDefault(); o.onFail(); };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("pointermove", onPtr, { passive: true });
  document.addEventListener("visibilitychange", onVis);
  o.canvas.addEventListener("webglcontextlost", onLost);
  const ro = new ResizeObserver(() => resize());
  ro.observe(o.host);

  // ───────────────────────── carregamento ─────────────────────────
  (async () => {
    try {
      const heroTex = await loadTexture(o.assets.hero);
      if (destroyed) return;
      const hero = newActor("hero");
      hero.depth = 1;
      addImagePlane(hero, heroTex, 0, false, 0.06);
      // sombra de contato (elipse suave) sob o personagem
      const egeo = track(new THREE.PlaneGeometry(0.96, 0.15));
      const emat = track(new THREE.MeshBasicMaterial({ map: ellipseTex, transparent: true, depthWrite: false, opacity: 0 }));
      const eMesh = new THREE.Mesh(egeo, emat);
      eMesh.position.set(0.02, -0.465, -0.02);
      hero.float.add(eMesh);
      hero.fades.push((v) => { emat.opacity = v * 0.3; });

      const markTex = await loadTexture(o.assets.marca);
      if (destroyed) return;
      // Órbita discreta em torno da esfera Mentor (posição da esfera na arte: ≈ 25,7% × 74% do plano)
      const heroOrbitHost = new THREE.Group();
      heroOrbitHost.position.set((0.257 - 0.5) * hero.aspect, 0.74 - 0.5, 0.05);
      hero.float.add(heroOrbitHost);
      const heroOrbit = buildOrbit(heroOrbitHost, 0.21, 0.026, markTex, o.lowPower ? 2 : 3);
      orbits.push({ orbit: heroOrbit, speed: 0.55, tilt: 0, hostOpacity: () => (actors.get("hero")!.root.visible ? Math.max(0, tmpHeroO()) * clamp((introT - 0.35) / 0.65) : 0) });

      ready = true;
      introStart = performance.now();
      resize();
      kick();
      o.onReady();

      // demais artes: carregadas em sequência, sem travar a abertura
      const idle = (fn: () => void) => ("requestIdleCallback" in window ? (window as unknown as { requestIdleCallback: (f: () => void, o?: { timeout: number }) => void }).requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 250));
      const queue: Array<() => Promise<void>> = [
        async () => {
          await document.fonts.load('800 44px "Sora Variable"').catch(() => undefined);
          const tex = await loadTexture(o.assets.concursos);
          const a = newActor("concursos");
          a.depth = 0.8;
          addImagePlane(a, tex, 0.035, true);
          addPanel("painelA", "POLÍCIA PENAL", "Carreira policial", "escudo");
          addPanel("painelB", "EDITAIS", "Abertos e previstos", "edital");
        },
        async () => {
          const tex = await loadTexture(o.assets.materias);
          const a = newActor("materias");
          a.depth = 0.7;
          addImagePlane(a, tex, 0.035, true);
          const tq = await loadTexture(o.assets.questoes);
          const q = newActor("questoes");
          q.depth = 1.4;
          addImagePlane(q, tq, 0.035, true);
        },
        async () => {
          const te = await loadTexture(o.assets.esfera);
          const e = newActor("esfera");
          e.depth = 0.9;
          addImagePlane(e, te, 0.035, true);
          const tm = await loadTexture(o.assets.mentor);
          const m = newActor("mentor");
          m.depth = 0.9;
          addImagePlane(m, tm, 0.035, true);
          // órbita independente (rings + satélite) em torno da esfera central do Mentor
          const orb = newActor("orbita");
          orb.depth = 1.5;
          const host = new THREE.Group();
          host.position.set(0, 0.075, 0);
          orb.float.add(host);
          const o3 = buildOrbit(host, 0.37, 0.036, markTex, o.lowPower ? 2 : 3);
          orbits.push({ orbit: o3, speed: 0.4, tilt: 0, hostOpacity: () => tmpOrbitO() });
        },
      ];
      const runNext = () => {
        const job = queue.shift();
        if (!job || destroyed) return;
        job()
          .then(() => { if (!destroyed) { kick(); idle(runNext); } })
          .catch(() => { if (!destroyed) idle(runNext); });
      };
      idle(runNext);
    } catch {
      if (!destroyed) o.onFail();
    }
  })();

  // opacidade atual (pós-interpolação) de atores usados como "hospedeiros" das órbitas
  function currentOpacity(id: ActorId): number {
    const i = Math.min(KEYFRAMES - 2, Math.floor(cur));
    const t = easeInOutCubic(clamp(cur - i));
    const tb = POSES[layout][id];
    return lerp(tb[i]!.o, tb[i + 1]!.o, t);
  }
  function tmpHeroO() { return currentOpacity("hero"); }
  function tmpOrbitO() { return currentOpacity("orbita"); }

  resize();

  return {
    kick,
    setProgressListener(fn) { listener = fn; },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onPtr);
      document.removeEventListener("visibilitychange", onVis);
      o.canvas.removeEventListener("webglcontextlost", onLost);
      ro.disconnect();
      for (const c of checks) c.mat.dispose();
      for (const d of disposables) { try { d.dispose(); } catch { /* já liberado */ } }
      scene.clear();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
