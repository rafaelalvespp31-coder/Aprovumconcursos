import * as THREE from "three";
import type { QualidadeEsfera } from "./qualidade";

function aleatorio(semente: number) {
  let a = semente >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/**
 * Um filamento é uma curva 3D de verdade: um arco que contorna a esfera num plano inclinado, com raio que ondula entre 0,78 e 0,97 do raio
 * (fica sempre por dentro do vidro). Sementes fixas: a esfera tem sempre o mesmo desenho, sem depender de sorte.
 */
export function curvaFilamento(i: number, raio: number): THREE.CatmullRomCurve3 {
  const rnd = aleatorio(9173 + i * 7919);
  const eixo = new THREE.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, (rnd() * 2 - 1) * 0.6).normalize();
  const ref = Math.abs(eixo.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const e1 = new THREE.Vector3().crossVectors(eixo, ref).normalize();
  const e2 = new THREE.Vector3().crossVectors(eixo, e1).normalize();
  const a0 = rnd() * Math.PI * 2, varre = 2.0 + rnd() * 2.2;
  const fase = rnd() * 6.28, fase2 = rnd() * 6.28, ond = 0.1 + rnd() * 0.16;
  const base = 0.9 + rnd() * 0.07;
  const n = 14, pts: THREE.Vector3[] = [];
  for (let k = 0; k < n; k++) {
    const u = k / (n - 1), a = a0 + varre * u;
    const lat = Math.sin(u * 5.2 + fase) * ond;           // sobe e desce em relação ao plano
    const rr = raio * Math.min(0.975, Math.max(0.84, base + Math.sin(u * 4.1 + fase2) * 0.05));
    const d = new THREE.Vector3().addScaledVector(e1, Math.cos(a)).addScaledVector(e2, Math.sin(a));
    pts.push(d.multiplyScalar(Math.cos(lat)).addScaledVector(eixo, Math.sin(lat)).multiplyScalar(rr));
  }
  return new THREE.CatmullRomCurve3(pts, false, "centripetal");
}

const VERT = /* glsl */ `
uniform float uRaioTubo;
attribute float aU;
varying float vU; varying vec3 vN; varying vec3 vV; varying float vFrente;
void main(){
  vU = aU;
  float afina = pow(sin(3.14159 * clamp(aU, 0., 1.)), 0.55);          // fino nas pontas, cheio no meio
  vec3 p = position + normal * uRaioTubo * (afina - 1.);
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  // quanto este ponto olha para a câmera: filamentos do lado de trás aparecem fracos, vistos através do vidro
  vec3 pc = normalize((modelViewMatrix * vec4(position, 1.)).xyz - (modelViewMatrix * vec4(0., 0., 0., 1.)).xyz);
  vFrente = 0.28 + 0.72 * smoothstep(-0.25, 0.45, dot(pc, vec3(0., 0., 1.)));
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */ `
precision highp float;
uniform float uT, uForca, uBrilho, uNv, uPulso, uFase, uVel, uNucleo;
varying float vU; varying vec3 vN; varying vec3 vV; varying float vFrente;
void main(){
  float nd = clamp(dot(normalize(vN), normalize(vV)), 0., 1.);
  // pulso que corre ao longo do fio (dois comprimentos de onda, fases diferentes por filamento)
  float fluxo = 0.72 + 0.28 * sin(vU * 17. - uT * uVel * 1.4 + uFase) * sin(vU * 6. + uT * uVel * 0.5 + uFase * 1.7);
  float pontas = smoothstep(0., 0.1, vU) * smoothstep(1., 0.9, vU);
  float miolo = pow(nd, mix(5., 1.4, uNucleo));
  vec3 rubi = vec3(1., 0.045, 0.03);
  vec3 quente = vec3(1., 0.78, 0.7);
  vec3 cor = mix(rubi, quente, miolo * (0.35 + uNv * 0.4 + uPulso * 0.5));
  float I = uForca * uBrilho * fluxo * pontas * vFrente * (0.8 + uNv * 1.2 + uPulso * 1.4) * mix(0.35, 1., miolo);
  gl_FragColor = vec4(cor * I, 1.);
}`;

const VERT_PT = /* glsl */ `
uniform float uT, uPx, uForca; attribute float aF; varying float vB;
void main(){
  float pisca = .35 + .65 * pow(.5 + .5 * sin(uT * (2.2 + aF * 2.) + aF * 40.), 3.);
  vB = pisca * uForca;
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  gl_PointSize = (9. + aF * 12.) * uPx * (.6 + pisca * .6);
  gl_Position = projectionMatrix * mv;
}`;
// brilho em estrela: núcleo branco-quente, cruz fina e halo vermelho
const FRAG_PT = /* glsl */ `
precision mediump float; varying float vB;
void main(){
  vec2 p = gl_PointCoord - .5; float d = length(p);
  float nuc = smoothstep(.16, 0., d);
  float cruz = (smoothstep(.04, 0., abs(p.x)) + smoothstep(.04, 0., abs(p.y))) * smoothstep(.5, .05, d) * .8;
  float halo = smoothstep(.5, 0., d) * .35;
  vec3 c = vec3(1., .12, .08) * halo + vec3(1., .85, .8) * (nuc + cruz);
  gl_FragColor = vec4(c * vB, 1.);
}`;

export interface FiosEsfera {
  grupo: THREE.Group;
  /** atualiza o tempo e as intensidades (0..1+) de uma vez */
  atualizar: (d: { t: number; nv: number; pulso: number; fio: number; neon: number; vel: number }) => void;
  liberar: () => void;
  /** pixels de tela por unidade de cena (os brilhos em estrela são desenhados em pixels) */
  definirEscala: (px: number) => void;
}

export function criarFilamentos(raio: number, q: QualidadeEsfera): FiosEsfera {
  const grupo = new THREE.Group();
  const lixo: Array<{ dispose: () => void }> = [];
  const comuns = { uT: { value: 0 }, uNv: { value: 0 }, uPulso: { value: 0 }, uVel: { value: 1 } };
  const pontos = { uT: comuns.uT, uPx: { value: 1 }, uForca: { value: 1 } };
  const mats: Array<{ fio: THREE.ShaderMaterial; neon: THREE.ShaderMaterial | null; filho: THREE.Group; w: number }> = [];

  const novoMat = (tubo: number, brilho: number, fase: number, nuc: number) => {
    const m = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG,
      uniforms: { ...comuns, uRaioTubo: { value: tubo }, uForca: { value: 1 }, uBrilho: { value: brilho }, uFase: { value: fase }, uNucleo: { value: nuc } },
      transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, toneMapped: false,
    });
    lixo.push(m); return m;
  };

  for (let i = 0; i < q.filamentos; i++) {
    const rnd = aleatorio(31 + i * 131);
    const curva = curvaFilamento(i, raio);
    const tubo = raio * (0.0105 + rnd() * 0.009);
    const geo = new THREE.TubeGeometry(curva, q.segmentosFio, tubo, q.ladosFio, false);
    // coordenada ao longo do fio (0..1) por vértice
    const n = geo.attributes.position!.count, u = new Float32Array(n), cols = q.ladosFio + 1;
    for (let v = 0; v < n; v++) u[v] = Math.floor(v / cols) / q.segmentosFio;
    geo.setAttribute("aU", new THREE.BufferAttribute(u, 1));
    lixo.push(geo);
    const filho = new THREE.Group();
    const fase = rnd() * 6.28;
    const fio = novoMat(tubo, 1.9, fase, 1);
    filho.add(new THREE.Mesh(geo, fio));
    let neon: THREE.ShaderMaterial | null = null;
    if (q.brilhoNeon) {
      // segundo tubo, bem mais grosso e fraco: é o brilho que o fio espalha (controle próprio)
      const geoN = new THREE.TubeGeometry(curva, Math.round(q.segmentosFio * 0.6), tubo * 4.2, 6, false);
      const nn = geoN.attributes.position!.count, uu = new Float32Array(nn);
      for (let v = 0; v < nn; v++) uu[v] = Math.floor(v / 7) / Math.round(q.segmentosFio * 0.6);
      geoN.setAttribute("aU", new THREE.BufferAttribute(uu, 1));
      lixo.push(geoN);
      neon = novoMat(tubo * 4.2, 0.62, fase, 0);
      filho.add(new THREE.Mesh(geoN, neon));
    }
    const nb = q.nivel === "leve" ? 2 : 3, pos = new Float32Array(nb * 3), af = new Float32Array(nb);
    for (let k = 0; k < nb; k++) { const pt = curva.getPointAt(0.18 + rnd() * 0.64); pos.set([pt.x, pt.y, pt.z], k * 3); af[k] = rnd(); }
    const geoP = new THREE.BufferGeometry();
    geoP.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geoP.setAttribute("aF", new THREE.BufferAttribute(af, 1));
    const matP = new THREE.ShaderMaterial({ vertexShader: VERT_PT, fragmentShader: FRAG_PT, uniforms: pontos, transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, toneMapped: false });
    lixo.push(geoP, matP);
    const estrelas = new THREE.Points(geoP, matP); estrelas.frustumCulled = false; filho.add(estrelas);
    filho.rotation.set(0, rnd() * 6.28, 0);
    grupo.add(filho);
    mats.push({ fio, neon, filho, w: (rnd() < 0.5 ? -1 : 1) * (0.05 + rnd() * 0.1) });
  }

  return {
    grupo,
    atualizar: (d) => {
      comuns.uT.value = d.t; comuns.uNv.value = d.nv; comuns.uPulso.value = d.pulso; comuns.uVel.value = d.vel;
      pontos.uForca.value = d.fio * (0.8 + d.nv * 0.8 + d.pulso);
      for (const m of mats) {
        m.fio.uniforms.uForca!.value = d.fio;
        if (m.neon) m.neon.uniforms.uForca!.value = d.neon * d.fio;
      }
      grupo.children.forEach((c, i) => { const m = mats[i]; if (m) c.rotation.y = (i * 1.9) + d.t * m.w * d.vel; });
    },
    liberar: () => lixo.forEach((x) => x.dispose()),
    definirEscala: (px) => { pontos.uPx.value = px; },
  };
}
