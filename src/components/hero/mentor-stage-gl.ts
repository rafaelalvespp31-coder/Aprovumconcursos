import * as THREE from "three";
import { ELEV, type Palco } from "./stage-geom";
import { LOGO_A, LOGO_ASPECT, LOGO_CHECK } from "./logo-3d-shapes";

/**
 * Palco do Mentor em three.js (câmera ortográfica inclinada, alinhada à arte HTML):
 * esfera de vidro preto/cromo com reflexos físicos de um estúdio procedural (PMREM) que gira devagar, logo original em plano,
 * plataforma de camadas (aço grafite, cromo, vidro escuro, anel de neon vermelho, anel de marcas girando), reflexo da esfera no vidro,
 * mini esferas cromadas e partículas em órbita. Toque: onda de luz na plataforma, reflexos intensificados e expansão curta.
 * Sem WebGL / contexto perdido: `aoPerder` devolve a arte original. Fora da tela, aba escondida ou movimento reduzido: não desenha em loop.
 */
export type PalcoOpcoes = {
  canvas: HTMLCanvasElement;
  palco: Palco;
  casca: string;
  nivel: () => number;
  leve: boolean;
  reduz: boolean;
  aoPronto: () => void;
  aoPerder: () => void;
};
export type PalcoGL = { pulsar: () => void; inclinar: (x: number, y: number) => void; destruir: () => void };

const sat = (v: number) => Math.min(1, Math.max(0, v));

function criarEnv(r: THREE.WebGLRenderer) {
  const s = new THREE.Scene();
  const c = document.createElement("canvas");
  c.width = 4; c.height = 256;
  const g = c.getContext("2d")!;
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, "#b4bac4"); gr.addColorStop(0.45, "#3a3d44"); gr.addColorStop(0.62, "#101114"); gr.addColorStop(1, "#050506");
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  s.add(new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, toneMapped: false })));
  // caixa de luz com borda suave (sem quinas duras no reflexo)
  const pc = document.createElement("canvas"); pc.width = pc.height = 64;
  const pctx = pc.getContext("2d")!, im = pctx.createImageData(64, 64);
  const sm = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const u = x / 63, v = y / 63, k = Math.round(255 * sm(0, 0.3, u) * sm(0, 0.3, 1 - u) * sm(0, 0.3, v) * sm(0, 0.3, 1 - v));
    const i = (y * 64 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = k; im.data[i + 3] = 255;
  }
  pctx.putImageData(im, 0, 0);
  const softTex = new THREE.CanvasTexture(pc);
  const painel = (px: number, py: number, pz: number, w: number, h: number, rgb: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: softTex, color: new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2]), side: THREE.DoubleSide, toneMapped: false }));
    m.position.set(px, py, pz); m.lookAt(0, 0, 0); s.add(m);
  };
  painel(-7, 22, 9, 22, 10, [3.6, 3.6, 3.8]);          // caixa de luz de cima
  painel(-24, 3, 8, 6, 22, [2.6, 2.6, 2.8]);       // faixa alta à esquerda
  painel(23, 4, 6, 2.2, 26, [5, 5, 5.2]);          // fio de luz à direita
  painel(0, 7, -24, 30, 3.4, [4, 4, 4.2]);         // contraluz
  painel(16, -9, 12, 14, 1.4, [6, 0.35, 0.22]);      // faixa vermelha baixa
  painel(-19, -7, 10, 7, 0.9, [3, 0.2, 0.12]);      // fio vermelho à esquerda
  painel(-8, 11, 26, 38, 18, [2.7, 2.7, 2.8]);     // luz frontal suave (faces planas da logo)
  painel(14, 2, 24, 14, 10, [1.6, 0.35, 0.3]);      // reflexo quente à direita
  painel(0, -26, 0, 36, 36, [0.3, 0.3, 0.32]);     // rebatida do piso
  const pm = new THREE.PMREMGenerator(r);
  const rt = pm.fromScene(s, 0.02);
  pm.dispose(); tex.dispose();
  softTex.dispose();
  s.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
  return rt;
}

const radial = (stops: [number, string][]) => {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d")!, gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  stops.forEach(([o, col]) => gr.addColorStop(o, col));
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};

function texMarcas() {
  const c = document.createElement("canvas"); c.width = c.height = 1024;
  const g = c.getContext("2d")!; g.translate(512, 512);
  for (let i = 0; i < 240; i++) {
    const a = (i / 240) * Math.PI * 2, longo = i % 20 === 0, med = i % 5 === 0;
    g.strokeStyle = longo ? "rgba(255,255,255,.95)" : med ? "rgba(225,228,234,.6)" : "rgba(200,204,212,.28)";
    g.lineWidth = longo ? 5 : 3;
    g.beginPath(); g.moveTo(Math.cos(a) * (longo ? 430 : 470), Math.sin(a) * (longo ? 430 : 470)); g.lineTo(Math.cos(a) * 500, Math.sin(a) * 500); g.stroke();
  }
  g.strokeStyle = "rgba(255,40,30,.95)"; g.lineWidth = 8;
  for (const [a0, a1] of [[0.2, 0.62], [3.34, 3.76]] as const) { g.beginPath(); g.arc(0, 0, 505, a0, a1); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

const PV = `attribute vec4 o;attribute vec2 q;uniform float t,sc,pr,R;varying float vA;varying float vM;
void main(){float a=o.x+t*o.y;vec3 p=vec3(cos(a),0.,sin(a))*o.z*R;
 float cx=cos(q.x),sx=sin(q.x);p=vec3(p.x,p.y*cx-p.z*sx,p.y*sx+p.z*cx);
 float cz=cos(q.y),sz=sin(q.y);p=vec3(p.x*cz-p.y*sz,p.x*sz+p.y*cz,p.z);
 vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=o.w*sc*pr;
 vA=.4+.6*sin(t*1.7+o.x*5.);vM=step(.55,fract(o.x*7.31));}`;
const PF = `precision mediump float;varying float vA;varying float vM;
void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.05,d)*vA;
 vec3 c=mix(vec3(.95,.96,1.),vec3(1.,.2,.14),vM);gl_FragColor=vec4(c*a,a);}`;

export function criarPalcoGL(o: PalcoOpcoes): PalcoGL | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: o.canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  } catch { return null; }
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const { r, cx, cy, rp, queda, reg } = o.palco;
  const cena = new THREE.Scene();
  const envRT = criarEnv(renderer);
  cena.environment = envRT.texture;
  const cam = new THREE.OrthographicCamera(-(cx - reg.x), reg.x + reg.w - cx, cy - reg.y, -(reg.y + reg.h - cy), -4000, 4000);
  const D = 1800;
  cam.position.set(0, Math.sin(ELEV) * D, Math.cos(ELEV) * D);
  cam.lookAt(0, 0, 0);
  cam.updateProjectionMatrix();

  const un = { t: { value: 0 }, pulse: { value: 0 }, nv: { value: 0 } };
  const topoY = -queda; // topo da plataforma (mundo)
  const lixo: Array<{ dispose: () => void }> = [envRT];
  const guardar = <T extends { dispose: () => void }>(x: T) => { lixo.push(x); return x; };

  // ---- esfera: fundo escuro (metade de trás) + logo 3D por dentro + casca de vidro aditiva por cima ----
  const texCasca = guardar(new THREE.TextureLoader().load(o.casca, () => acordar()));
  texCasca.colorSpace = THREE.SRGBColorSpace; texCasca.anisotropy = 4;
  const matCasca = guardar(new THREE.MeshPhysicalMaterial({ color: 0x000000, metalness: 0.6, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 0.5, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  matCasca.onBeforeCompile = (sh) => {
    sh.uniforms.uT = un.t; sh.uniforms.uNv = un.nv; sh.uniforms.uPulse = un.pulse; sh.uniforms.uCasca = { value: texCasca };
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uT,uNv,uPulse;uniform sampler2D uCasca;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      { vec3 Vv=normalize(vViewPosition); float nd=clamp(dot(normal,Vv),0.,1.);
        vec3 oc=texture2D(uCasca,vec2(.5+normal.x*.5,.5+normal.y*.5)).rgb;
        float fe=1.-nd;
        float vivo=1.+.12*sin(uT*1.6)+uNv*.9+uPulse*1.1;
        totalEmissiveRadiance+=oc*1.15*vivo;
        totalEmissiveRadiance+=vec3(1.,.07,.05)*pow(fe,9.)*(.45+uNv*.6+uPulse*.9); }`);
  };
  const geoEsfera = guardar(new THREE.SphereGeometry(r, o.leve ? 64 : 128, o.leve ? 40 : 80));
  const matFundo = guardar(new THREE.MeshStandardMaterial({ color: 0x030304, roughness: 0.55, metalness: 0.2, envMapIntensity: 0.35, side: THREE.BackSide }));
  const grpEsfera = new THREE.Group();
  const miolo = new THREE.Mesh(geoEsfera, matFundo); miolo.scale.setScalar(0.985);
  const casca = new THREE.Mesh(geoEsfera, matCasca); casca.renderOrder = 6;
  grpEsfera.add(miolo, casca);
  cena.add(grpEsfera);
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(-500, 700, 1000); cena.add(key);
  const rimL = new THREE.DirectionalLight(0xff3a2a, 1.1); rimL.position.set(700, -200, 600); cena.add(rimL);

  // logo em 3D: o "A" cromado e o check vermelho, extrudados (com chanfro) a partir do contorno da logo original.
  // Gira de leve (balanço lento + resposta ao ponteiro) para a luz do estúdio correr pelas faces.
  const lw = r * 1.52, lh = lw / LOGO_ASPECT;
  const formas = (polys: number[][][]) => polys.map((pl) => {
    const s = new THREE.Shape();
    pl.forEach((pt, i) => { const x = pt[0] ?? 0, y = pt[1] ?? 0; const X = (x - 0.5) * lw, Y = (0.5 - y) * lh; if (i) s.lineTo(X, Y); else s.moveTo(X, Y); });
    s.closePath(); return s;
  });
  const extr = (polys: number[][][], prof: number) => guardar(new THREE.ExtrudeGeometry(formas(polys), { depth: prof, bevelEnabled: true, bevelThickness: r * 0.014, bevelSize: r * 0.011, bevelSegments: 5, curveSegments: 1 }));
  const matA = guardar(new THREE.MeshPhysicalMaterial({ color: 0xf1f3f7, metalness: 0.82, roughness: 0.16, clearcoat: 0.6, clearcoatRoughness: 0.08, envMapIntensity: 2.3 }));
  const matCheck = guardar(new THREE.MeshPhysicalMaterial({ color: 0xee0a1c, metalness: 0.1, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.04, emissive: 0x7a0008, emissiveIntensity: 1, envMapIntensity: 1.5 }));
  const logo = new THREE.Group();
  const meshA = new THREE.Mesh(extr(LOGO_A, r * 0.07), matA);
  const meshCk = new THREE.Mesh(extr(LOGO_CHECK, r * 0.085), matCheck);
  meshCk.position.z = r * 0.05;
  logo.add(meshA, meshCk);
  // brilho vermelho atrás da logo: dá volume e a separa do vidro
  const texAura = guardar(radial([[0, "rgba(255,40,28,.2)"], [0.5, "rgba(255,30,22,.07)"], [1, "rgba(255,20,14,0)"]]));
  const aura = new THREE.Mesh(guardar(new THREE.PlaneGeometry(r * 1.9, r * 1.9)), guardar(new THREE.MeshBasicMaterial({ map: texAura, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })));
  aura.position.set(r * 0.1, -r * 0.03, r * 0.05); aura.rotation.x = -ELEV;
  grpEsfera.add(aura);
  logo.position.set(r * 0.115, -r * 0.04, r * 0.2);
  const baseRotX = -ELEV;
  logo.rotation.x = baseRotX;
  grpEsfera.add(logo);
  let tiltX = 0, tiltY = 0, tx = 0, ty = 0;

  // mini esferas cromadas em órbita (passam por trás e pela frente)
  const matCromo = guardar(new THREE.MeshStandardMaterial({ color: 0xdfe3ea, metalness: 1, roughness: 0.07, envMapIntensity: 1.5 }));
  const geoMini = guardar(new THREE.SphereGeometry(1, 48, 32));
  const minis = [0.07, 0.052, 0.04].map((k, i) => {
    const m = new THREE.Mesh(geoMini, matCromo); m.scale.setScalar(r * k); grpEsfera.add(m);
    return { m, k, a: i * 2.1 + 0.6, w: (i % 2 ? -1 : 1) * (0.3 + i * 0.07), rx: r * (1.42 + i * 0.1), ry: r * (0.3 + i * 0.07), tilt: (i - 1) * 0.35 };
  });

  // partículas
  const N = o.leve ? 30 : 70;
  const orb = new Float32Array(N * 4), incl = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    orb.set([Math.random() * 6.283, (Math.random() < 0.5 ? -1 : 1) * (0.07 + Math.random() * 0.2), 1.12 + Math.random() * 0.4, 0.8 + Math.random() * 1.5], i * 4);
    incl.set([(Math.random() - 0.5) * 1.7, (Math.random() - 0.5) * 1.1], i * 2);
  }
  const pg = guardar(new THREE.BufferGeometry());
  pg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  pg.setAttribute("o", new THREE.BufferAttribute(orb, 4));
  pg.setAttribute("q", new THREE.BufferAttribute(incl, 2));
  const pu = { t: un.t, sc: { value: 2.4 }, pr: { value: 1 }, R: { value: r } };
  const pts = new THREE.Points(pg, guardar(new THREE.ShaderMaterial({ vertexShader: PV, fragmentShader: PF, uniforms: pu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
  pts.frustumCulled = false; grpEsfera.add(pts);

  // ---- plataforma ----
  const plat = new THREE.Group(); plat.position.y = topoY; cena.add(plat);
  const metal = (cor: number, rug: number) => guardar(new THREE.MeshStandardMaterial({ color: cor, metalness: 1, roughness: rug, envMapIntensity: 1.3 }));
  const matGraf = metal(0x23252a, 0.38), matCr = metal(0xe3e6ec, 0.1), matCr2 = metal(0xaeb3bc, 0.18);
  const esp = rp * 0.075;
  const lateral = new THREE.Mesh(guardar(new THREE.CylinderGeometry(rp, rp * 0.96, esp, 128, 1, true)), matGraf); lateral.position.y = -esp / 2; plat.add(lateral);
  const fundo = new THREE.Mesh(guardar(new THREE.CircleGeometry(rp * 0.96, 96)), guardar(new THREE.MeshBasicMaterial({ color: 0x050506 }))); fundo.rotation.x = -Math.PI / 2; fundo.position.y = -esp; plat.add(fundo);
  const toro = (raio: number, tubo: number, mat: THREE.Material, y: number) => {
    const t = new THREE.Mesh(guardar(new THREE.TorusGeometry(raio, tubo, 24, 192)), mat); t.rotation.x = Math.PI / 2; t.position.y = y; plat.add(t); return t;
  };
  toro(rp * 0.992, rp * 0.02, matCr, 0);
  toro(rp * 0.935, rp * 0.007, matCr2, rp * 0.004);
  toro(rp * 0.62, rp * 0.011, matCr, rp * 0.006);
  const matNeon = guardar(new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(3, 0.2, 0.14), toneMapped: false }));
  toro(rp * 0.53, rp * 0.006, matNeon, rp * 0.007);
  // vidro escuro (deixa ver o reflexo e o brilho vermelho por baixo)
  const matVidro = guardar(new THREE.MeshPhysicalMaterial({ color: 0x020203, metalness: 0.2, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.82, envMapIntensity: 1.1 }));
  const vidro = new THREE.Mesh(guardar(new THREE.CylinderGeometry(rp * 0.93, rp * 0.93, rp * 0.006, 128)), matVidro); vidro.position.y = rp * 0.001; vidro.renderOrder = 2; plat.add(vidro);
  // brilho vermelho sob o vidro e sombra de contato sobre ele
  const texBrilho = guardar(radial([[0, "rgba(255,50,36,.95)"], [0.35, "rgba(255,30,22,.4)"], [1, "rgba(255,20,14,0)"]]));
  const matBrilho = guardar(new THREE.MeshBasicMaterial({ map: texBrilho, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  const brilho = new THREE.Mesh(guardar(new THREE.PlaneGeometry(rp * 1.5, rp * 1.5)), matBrilho); brilho.rotation.x = -Math.PI / 2; brilho.position.y = -rp * 0.003; plat.add(brilho);
  const texSom = guardar(radial([[0, "rgba(0,0,0,.85)"], [0.5, "rgba(0,0,0,.35)"], [1, "rgba(0,0,0,0)"]]));
  const matSom = guardar(new THREE.MeshBasicMaterial({ map: texSom, transparent: true, depthWrite: false, toneMapped: false }));
  const som = new THREE.Mesh(guardar(new THREE.PlaneGeometry(r * 2.2, r * 2.2)), matSom); som.rotation.x = -Math.PI / 2; som.position.y = rp * 0.009; som.renderOrder = 3; plat.add(som);
  // anel de marcas que gira devagar
  const texMar = guardar(texMarcas());
  const matMar = guardar(new THREE.MeshBasicMaterial({ map: texMar, transparent: true, depthWrite: false, toneMapped: false, opacity: 0.9 }));
  const marcas = new THREE.Mesh(guardar(new THREE.RingGeometry(rp * 0.66, rp * 0.8, 192)), matMar); marcas.rotation.x = -Math.PI / 2; marcas.position.y = rp * 0.0085; marcas.renderOrder = 3; plat.add(marcas);
  // onda do toque
  const matOnda = guardar(new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(3, 0.25, 0.18), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
  const onda = new THREE.Mesh(guardar(new THREE.RingGeometry(0.97, 1, 160)), matOnda); onda.rotation.x = -Math.PI / 2; onda.position.y = rp * 0.01; onda.renderOrder = 4; plat.add(onda);

  // reflexo da esfera no vidro (cópia espelhada abaixo do topo)
  const espelho = o.leve ? null : new THREE.Group();
  if (espelho) { const f2 = new THREE.Mesh(geoEsfera, matFundo); f2.scale.setScalar(0.985); const c2 = new THREE.Mesh(geoEsfera, matCasca); c2.renderOrder = 6; espelho.add(f2, c2); cena.add(espelho); }

  let raf = 0, vivo = true, visivel = true, ant = performance.now(), t = 0, nvS = 0, pul = 0, pronto = false, w = 0, h = 0;
  const ajustar = () => {
    const cw = o.canvas.clientWidth, ch = o.canvas.clientHeight;
    if (!cw || !ch || (cw === w && ch === h)) return;
    w = cw; h = ch;
    const pr = Math.min(window.devicePixelRatio || 1, o.leve ? 1.25 : 1.75);
    renderer.setPixelRatio(pr); renderer.setSize(cw, ch, false);
    pu.pr.value = pr; pu.sc.value = (cw / reg.w) * 3.4;
  };
  const quadro = (agora: number) => {
    raf = 0;
    if (!vivo) return;
    const dt = Math.min(0.05, (agora - ant) / 1000); ant = agora;
    ajustar();
    if (!o.reduz) t += dt;
    pul = Math.max(0, pul - dt * 1.25);
    const e = pul * pul * (3 - 2 * pul), onde01 = 1 - pul;
    const alvo = sat(o.nivel());
    nvS += (alvo - nvS) * (alvo > nvS ? 0.35 : 0.08);
    un.t.value = t; un.pulse.value = e; un.nv.value = nvS;
    cena.environmentRotation.y = 0.5 + t * 0.1;
    cena.environmentIntensity = 1 + e * 0.35;
    const flut = Math.sin(t * 0.9) * r * 0.03 + Math.sin(t * 0.37) * r * 0.012;
    grpEsfera.position.y = flut;
    tiltX += (tx - tiltX) * Math.min(1, dt * 4); tiltY += (ty - tiltY) * Math.min(1, dt * 4);
    logo.rotation.y = Math.sin(t * 0.55) * 0.3 + tiltX * 0.38;
    logo.rotation.x = baseRotX + Math.sin(t * 0.4 + 1) * 0.07 - tiltY * 0.2;
    logo.scale.setScalar(1 + e * 0.07);
    matCheck.emissiveIntensity = 1 + nvS * 2.2 + e * 2.5;
    const sc = 1 + e * 0.05 + nvS * 0.02;
    grpEsfera.scale.setScalar(sc);
    if (espelho) { espelho.position.y = 2 * topoY - flut * 1; espelho.scale.set(sc, -sc, sc); }
    for (const k of minis) {
      const a = k.a + t * k.w;
      const x = Math.cos(a) * k.rx, y = Math.sin(a) * k.ry, z = Math.sin(a) * r * 0.9;
      const px = x * Math.cos(k.tilt) - y * Math.sin(k.tilt), py = x * Math.sin(k.tilt) + y * Math.cos(k.tilt) + r * 0.05;
      k.m.position.set(px, py, z);
      // atrás da esfera grande: escorrega para dentro da borda e some (o vidro da frente não deixa vê-la através)
      const rm = r * k.k, dist = Math.hypot(px, py), fora = Math.min(1, Math.max(0, (dist - (r - rm)) / (rm * 2)));
      k.m.scale.setScalar(rm * (z < 0 ? fora : 1));
      k.m.visible = z >= 0 || fora > 0.01;
    }
    marcas.rotation.z = -t * 0.12;
    matNeon.color.setRGB(2.4 + Math.sin(t * 1.5) * 0.5 + nvS * 2 + e * 3, 0.18 + e * 0.5, 0.12 + e * 0.4);
    matBrilho.opacity = 0.5 + Math.sin(t * 1.5) * 0.08 + nvS * 0.4 + e * 0.35;
    som.scale.setScalar(1 - (flut / r) * 3);
    matSom.opacity = 0.9 - flut / r * 3;
    if (pul > 0) { onda.scale.setScalar(rp * (0.25 + onde01 * 0.78)); matOnda.opacity = pul * 0.9; } else matOnda.opacity = 0;
    renderer.render(cena, cam);
    if (!pronto) { pronto = true; o.aoPronto(); }
    if (visivel && (!o.reduz || pul > 0)) raf = requestAnimationFrame(quadro);
  };
  const acordar = () => { if (!raf && vivo && visivel) { ant = performance.now(); raf = requestAnimationFrame(quadro); } };
  const io = new IntersectionObserver((es) => { visivel = es.some((x) => x.isIntersecting); if (visivel) acordar(); }, { threshold: 0 });
  io.observe(o.canvas);
  const vis = () => { visivel = !document.hidden; if (visivel) acordar(); };
  document.addEventListener("visibilitychange", vis);
  const perdeu = (ev: Event) => { ev.preventDefault(); vivo = false; o.aoPerder(); };
  o.canvas.addEventListener("webglcontextlost", perdeu);
  const ro = new ResizeObserver(() => { w = 0; acordar(); });
  ro.observe(o.canvas);
  acordar();
  return {
    pulsar: () => { pul = 1; acordar(); },
    inclinar: (x, y) => { tx = Math.max(-1, Math.min(1, x)); ty = Math.max(-1, Math.min(1, y)); acordar(); },
    destruir: () => {
      vivo = false; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect();
      document.removeEventListener("visibilitychange", vis);
      o.canvas.removeEventListener("webglcontextlost", perdeu);
      lixo.forEach((x) => x.dispose());
      renderer.dispose(); renderer.forceContextLoss();
    },
  };
}
