import * as THREE from "three";

/**
 * Esfera do Mentor em three.js: vidro preto com reflexos de estúdio (cromo) calculados no shader, luz vermelha interna,
 * borda prateada e partículas microscópicas em órbita. A logo continua sendo a imagem original, por cima (HTML).
 * Repouso: giro muito lento dos reflexos, pulsação vermelha sutil. Voz: o nível do áudio abre o brilho interno.
 * Toque: `pulsar()` acende os reflexos e expande a esfera por instantes (não bloqueia nada: é só desenho).
 * Fallback: se o WebGL falhar, `aoPerder` é chamado e a imagem original da esfera volta a aparecer.
 */
export type OrbOpcoes = {
  canvas: HTMLCanvasElement;
  /** energia do áudio (0..1), lida a cada quadro */
  nivel: () => number;
  leve: boolean;
  reduz: boolean;
  aoPronto: () => void;
  aoPerder: () => void;
};
export type OrbGL = { pulsar: () => void; destruir: () => void };

const VERT = `varying vec3 vN;varying vec3 vV;
void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=-mv.xyz;gl_Position=projectionMatrix*mv;}`;

const FRAG = `precision highp float;varying vec3 vN;varying vec3 vV;uniform float t,pulse,nv,rot;
// estúdio procedural: caixas de luz brancas + faixa vermelha, vistos pelo reflexo (gira devagar com "rot")
vec3 studio(vec3 r){
 float c=cos(rot),s=sin(rot);r=vec3(c*r.x+s*r.z,r.y,-s*r.x+c*r.z);
 float w=0.;
 w+=smoothstep(.62,.93,dot(r,normalize(vec3(-.55,.68,.5))))*1.15;
 w+=smoothstep(.05,.0,abs(r.x-.62))*smoothstep(-.1,.4,r.z)*smoothstep(.95,.3,abs(r.y))*.9;
 w+=smoothstep(.025,.0,abs(r.y-.42))*smoothstep(-.3,.5,r.z)*.55;
 w+=smoothstep(.88,.99,r.y)*.7;
 float a=atan(r.z,r.x);
 float rd=smoothstep(.03,.0,abs(r.y+.28))*(.55+.45*sin(a*2.+t*.4))*1.1;
 rd+=smoothstep(.55,.92,dot(r,normalize(vec3(.6,-.45,.55))))*1.3;
 rd+=smoothstep(.02,.0,abs(r.y+.5+.06*sin(a*3.)))*.5;
 vec3 base=mix(vec3(.012,.013,.018),vec3(.05,.052,.06),smoothstep(-.4,.9,r.y));
 return base+vec3(.92,.95,1.)*w+vec3(1.,.07,.05)*rd;
}
void main(){
 vec3 N=normalize(vN),V=normalize(vV);
 float nd=clamp(dot(N,V),0.,1.);
 float fr=pow(1.-nd,3.);
 vec3 R=reflect(-V,N);
 vec3 env=studio(R);
 float k=mix(.1,1.,fr)*(1.+pulse*1.6);
 vec3 col=vec3(.0015,.0018,.0025)+env*k;
 // luz vermelha interna: respira devagar e abre com a voz
 float core=pow(nd,3.)*(.0025+.0012*sin(t*1.5)+nv*.14+pulse*.12);
 col+=vec3(1.,.06,.04)*core;
 // borda: vermelho profundo + fio de prata cromada
 col+=vec3(1.,.07,.05)*pow(1.-nd,3.)*(.075+.03*sin(t*1.5+1.)+nv*.25+pulse*.3);
 col+=vec3(.88,.9,.95)*pow(1.-nd,5.)*1.1;
 col=1.-exp(-col*1.1);
 col=pow(col,vec3(1./2.2));
 gl_FragColor=vec4(col,1.);
}`;

const PV = `attribute vec4 o;attribute vec2 q;uniform float t,sc,pr;varying float vA;varying float vM;
void main(){
 float a=o.x+t*o.y;vec3 p=vec3(cos(a),0.,sin(a))*o.z;
 float cx=cos(q.x),sx=sin(q.x);p=vec3(p.x,p.y*cx-p.z*sx,p.y*sx+p.z*cx);
 float cz=cos(q.y),sz=sin(q.y);p=vec3(p.x*cz-p.y*sz,p.x*sz+p.y*cz,p.z);
 vec4 mv=modelViewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*mv;
 gl_PointSize=o.w*sc*pr/(-mv.z);
 vA=.45+.55*sin(t*1.7+o.x*5.);vM=step(.5,fract(o.x*7.31));
}`;
const PF = `precision mediump float;varying float vA;varying float vM;
void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.05,d)*vA;
 vec3 c=mix(vec3(.9,.92,.96),vec3(1.,.18,.12),vM);gl_FragColor=vec4(c*a,a);}`;

export function criarOrbGL(o: OrbOpcoes): OrbGL | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: o.canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  renderer.setClearColor(0x000000, 0);
  const cena = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(20, 1, 0.1, 50);
  cam.position.z = 7.37; // a esfera (raio 1) ocupa 1/1,3 da altura da tela: sobra margem para as partículas

  const un = { t: { value: 0 }, pulse: { value: 0 }, nv: { value: 0 }, rot: { value: 0.6 } };
  const esfera = new THREE.Mesh(
    new THREE.SphereGeometry(1, o.leve ? 48 : 96, o.leve ? 32 : 64),
    new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: un }),
  );
  cena.add(esfera);

  // partículas orbitando em planos inclinados (a posição é calculada no shader)
  const N = o.leve ? 36 : 80;
  const orb = new Float32Array(N * 4), incl = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    const s = Math.random() < 0.5 ? -1 : 1;
    orb.set([Math.random() * Math.PI * 2, s * (0.08 + Math.random() * 0.22), 1.16 + Math.random() * 0.38, 0.9 + Math.random() * 1.7], i * 4);
    incl.set([(Math.random() - 0.5) * 1.7, (Math.random() - 0.5) * 1.1], i * 2);
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  pg.setAttribute("o", new THREE.BufferAttribute(orb, 4));
  pg.setAttribute("q", new THREE.BufferAttribute(incl, 2));
  const pu = { t: un.t, sc: { value: 420 }, pr: { value: 1 } };
  const pm = new THREE.ShaderMaterial({ vertexShader: PV, fragmentShader: PF, uniforms: pu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(pg, pm);
  pts.frustumCulled = false;
  cena.add(pts);

  let w = 0, h = 0;
  const ajustar = () => {
    const pr = Math.min(window.devicePixelRatio || 1, o.leve ? 1.25 : 1.75);
    const cw = o.canvas.clientWidth, ch = o.canvas.clientHeight;
    if (!cw || !ch || (cw === w && ch === h)) return;
    w = cw; h = ch;
    renderer.setPixelRatio(pr);
    renderer.setSize(cw, ch, false);
    cam.aspect = cw / ch; cam.updateProjectionMatrix();
    pu.pr.value = pr; pu.sc.value = ch * 0.019;
  };

  let raf = 0, vivo = true, visivel = true, ant = performance.now(), pul = 0, t = 0, nvS = 0, pronto = false;
  const quadro = (agora: number) => {
    raf = 0;
    if (!vivo) return;
    const dt = Math.min(0.05, (agora - ant) / 1000); ant = agora;
    ajustar();
    t += o.reduz ? 0 : dt;
    pul = Math.max(0, pul - dt * 1.6);
    const alvo = o.nivel();
    nvS += (alvo - nvS) * (alvo > nvS ? 0.35 : 0.08);
    const ease = pul * pul * (3 - 2 * pul);
    un.t.value = t; un.pulse.value = ease; un.nv.value = nvS; un.rot.value = 0.6 + t * 0.12;
    esfera.scale.setScalar(1 + ease * 0.045 + nvS * 0.02);
    renderer.render(cena, cam);
    if (!pronto) { pronto = true; o.aoPronto(); }
    // reduzir movimento: um quadro estático (e só redesenha quando há toque)
    if (visivel && (!o.reduz || pul > 0)) raf = requestAnimationFrame(quadro);
  };
  const acordar = () => { if (!raf && vivo && visivel) { ant = performance.now(); raf = requestAnimationFrame(quadro); } };

  // fora da tela ou aba escondida: suspende o desenho
  const io = new IntersectionObserver((es) => { visivel = es.some((e) => e.isIntersecting); if (visivel) acordar(); }, { threshold: 0 });
  io.observe(o.canvas);
  const vis = () => { visivel = !document.hidden; if (visivel) acordar(); };
  document.addEventListener("visibilitychange", vis);
  const perdeu = (e: Event) => { e.preventDefault(); vivo = false; o.aoPerder(); };
  o.canvas.addEventListener("webglcontextlost", perdeu);
  const ro = new ResizeObserver(() => { w = 0; acordar(); });
  ro.observe(o.canvas);

  acordar();
  return {
    pulsar: () => { pul = 1; acordar(); },
    destruir: () => {
      vivo = false; cancelAnimationFrame(raf);
      io.disconnect(); ro.disconnect();
      document.removeEventListener("visibilitychange", vis);
      o.canvas.removeEventListener("webglcontextlost", perdeu);
      esfera.geometry.dispose(); (esfera.material as THREE.Material).dispose();
      pg.dispose(); pm.dispose();
      renderer.dispose(); renderer.forceContextLoss();
    },
  };
}
