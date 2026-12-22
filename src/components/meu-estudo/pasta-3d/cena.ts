import * as THREE from "three";

/**
 * Cena de estúdio que filma as pastas. Existe UMA só (um contexto WebGL): o palco (palco.ts) muda cor, símbolo e pose,
 * pinta e copia o quadro para o canvas 2D de cada cartão. Assim o cartão rola junto com a página, sem atraso.
 */
export interface Pose {
  /** rotação da pasta (rad) e altura */
  giro: number; tomba: number; rola: number; x: number; y: number; z: number;
  /** capa: 0 fechada, 1 aberta para a frente */
  abre: number;
  /** folhas: chegada de cada uma (0 fora, 1 no lugar), quanto sobem e quanto abrem em leque */
  f0: number; f1: number; f2: number; sobe: number; leque: number;
  /** luz: posição da lâmina que varre (−1 a 2), nível geral e brilho do símbolo */
  lamina: number; nivel: number; acende: number;
  /** câmera: distância (1 = repouso) e mergulho na folha da frente (0 a 1) */
  dist: number; mergulho: number;
  /** 0 = pasta no terço direito do quadro, 1 = no centro */
  centro: number;
  /** poeira: avanço das partículas */
  po: number;
}
export const REPOUSO: Pose = { giro: -0.52, tomba: 0.13, rola: 0, x: 0, y: 0, z: 0, abre: 0.13, f0: 1, f1: 1, f2: 1, sobe: 0.2, leque: 0.12, lamina: -1, nivel: 1, acende: 1, dist: 1, mergulho: 0, centro: 0, po: 1 };

export interface Visual { cor: string; escura: string; clara: string; simbolo: THREE.Texture; folha: THREE.Texture; folhas: number }
export interface Janela { x: number; y: number; w: number; h: number }

const L = 2.3, A = 1.62;
const FOV = 26;

function arredondado(w: number, h: number, r: number | [number, number], s: THREE.Shape | THREE.Path = new THREE.Shape()) {
  const [rc, rb] = Array.isArray(r) ? r : [r, r];
  const x = -w / 2, y = 0;
  s.moveTo(x + rb, y); s.lineTo(x + w - rb, y); s.quadraticCurveTo(x + w, y, x + w, y + rb);
  s.lineTo(x + w, y + h - rc); s.quadraticCurveTo(x + w, y + h, x + w - rc, y + h);
  s.lineTo(x + rc, y + h); s.quadraticCurveTo(x, y + h, x, y + h - rc);
  s.lineTo(x, y + rb); s.quadraticCurveTo(x, y, x + rb, y);
  return s;
}

function texturaRuido() {
  const n = 256, c = document.createElement("canvas");
  c.width = c.height = n;
  const g = c.getContext("2d")!, d = g.createImageData(n, n);
  for (let i = 0; i < n * n; i++) {
    const trama = ((i % n) + Math.floor(i / n)) % 4 < 2 ? 18 : 0;
    const v = 110 + trama + Math.random() * 60;
    d.data.set([v, v, v, 255], i * 4);
  }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  return t;
}

/** Estúdio para os reflexos: caixa escura com três painéis de luz. */
function estudio(r: THREE.WebGLRenderer) {
  const cena = new THREE.Scene();
  cena.background = new THREE.Color(0x07070a);
  const painel = (w: number, h: number, i: number, p: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i), side: THREE.DoubleSide }));
    m.position.set(...p); m.lookAt(0, 0, 0); cena.add(m);
  };
  painel(7, 2.4, 9, [0, 6, 2.5]);
  painel(1.1, 6, 14, [-6, 1.5, 2]);
  painel(0.7, 6, 10, [6, 1, -1]);
  painel(9, 0.5, 2.4, [0, -4, 5]);
  const pm = new THREE.PMREMGenerator(r);
  const alvo = pm.fromScene(cena, 0.035);
  pm.dispose();
  cena.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
  return alvo;
}

const FUNDO_V = `varying vec2 vU; void main(){ vU = position.xy*.5+.5; gl_Position = vec4(position.xy, .9999, 1.); }`;
/** Fundo: ciclorama escuro com a luz da cor da pasta atrás dela, chão que reflete e granulado fino (evita faixas). */
const FUNDO_F = `precision highp float; varying vec2 vU;
uniform vec3 uCor; uniform vec4 uJan; uniform float uNivel, uLam, uAsp; uniform vec2 uFoco;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec2 u = (vU - uJan.xy) / uJan.zw;            // coordenada do cartão, mesmo com a janela em tela cheia
  vec2 q = vec2((u.x-uFoco.x)*uAsp, u.y-uFoco.y);
  float halo = exp(-dot(q,q)*2.6);
  float nucleo = exp(-dot(q*vec2(1.,1.5),q*vec2(1.,1.5))*9.);
  float chao = smoothstep(.30,.0,u.y);
  float linha = exp(-pow((u.y-.215)*26.,2.)) * exp(-q.x*q.x*2.2);
  vec3 c = vec3(.021,.021,.026) + uCor*(halo*.21 + nucleo*.36 + linha*.30 + chao*halo*.10);
  float feixe = exp(-pow((q.x*.92+q.y*.55 - (uLam-.5)*2.4)*4.2,2.));
  c += (uCor*.55+.10)*feixe*.42*smoothstep(-.2,.9,u.y);
  c *= uNivel;
  c += (h(gl_FragCoord.xy)-.5)*.007;
  gl_FragColor = vec4(pow(max(c,0.), vec3(1./2.2)), 1.);
}`;

const POEIRA = 46;

export class CenaPastas {
  readonly renderer: THREE.WebGLRenderer;
  private cena = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1.5, 0.05, 40);
  private pasta = new THREE.Group();
  private capa = new THREE.Group();
  private folhas: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshPhysicalMaterial>[] = [];
  private mCouro: THREE.MeshPhysicalMaterial;
  private mFundoPasta: THREE.MeshPhysicalMaterial;
  private mFriso: THREE.MeshStandardMaterial;
  private mSimbolo: THREE.MeshStandardMaterial;
  private mSombraSimbolo: THREE.MeshBasicMaterial;
  private fundo: THREE.ShaderMaterial;
  private poeira: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private chave: THREE.SpotLight;
  private varre: THREE.SpotLight;
  private contra: THREE.PointLight;
  private mancha: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private curva = { value: 0 };
  private descartar: { dispose(): void }[] = [];

  constructor(sombras: boolean) {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.08;
    r.shadowMap.enabled = sombras;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.setPixelRatio(1);
    this.renderer = r;
    const env = estudio(r);
    this.cena.environment = env.texture;
    this.descartar.push(env);

    this.fundo = new THREE.ShaderMaterial({ vertexShader: FUNDO_V, fragmentShader: FUNDO_F, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uCor: { value: new THREE.Color() }, uJan: { value: new THREE.Vector4(0, 0, 1, 1) }, uNivel: { value: 1 }, uLam: { value: -1 }, uAsp: { value: 1.5 }, uFoco: { value: new THREE.Vector2(0.7, 0.5) } } });
    const ceu = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.fundo);
    ceu.frustumCulled = false; ceu.renderOrder = -10;
    this.cena.add(ceu);

    const ruido = texturaRuido();
    this.descartar.push(ruido);
    const couro = () => new THREE.MeshPhysicalMaterial({ roughness: 0.5, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.2, bumpMap: ruido, bumpScale: 1.6, envMapIntensity: 1 });
    this.mCouro = couro();
    this.mFundoPasta = couro();
    this.mFriso = new THREE.MeshStandardMaterial({ metalness: 0.55, roughness: 0.3, envMapIntensity: 1.6, emissiveIntensity: 0.5 });
    this.mSimbolo = new THREE.MeshStandardMaterial({ color: 0xf4f4f6, metalness: 0.7, roughness: 0.26, transparent: true, envMapIntensity: 2.2, emissive: 0xffffff, emissiveIntensity: 0 });
    this.mSombraSimbolo = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.45 });

    // contracapa com aba
    const s = new THREE.Shape(), m = L / 2, aba = 0.17;
    s.moveTo(-m + 0.1, 0); s.lineTo(m - 0.1, 0); s.quadraticCurveTo(m, 0, m, 0.1); s.lineTo(m, A - 0.1); s.quadraticCurveTo(m, A, m - 0.1, A);
    s.lineTo(-m + 1.06, A); s.bezierCurveTo(-m + 0.95, A, -m + 0.95, A + aba, -m + 0.82, A + aba); s.lineTo(-m + 0.1, A + aba); s.quadraticCurveTo(-m, A + aba, -m, A + aba - 0.1); s.lineTo(-m, 0.1); s.quadraticCurveTo(-m, 0, -m + 0.1, 0);
    const ext = { depth: 0.03, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3, curveSegments: 10 };
    const tras = new THREE.Mesh(new THREE.ExtrudeGeometry(s, ext), this.mFundoPasta);
    tras.position.z = -0.1;
    // capa
    const hc = A * 0.8;
    const frente = new THREE.Mesh(new THREE.ExtrudeGeometry(arredondado(L, hc, [0.13, 0.1]) as THREE.Shape, ext), this.mCouro);
    // friso metálico embutido
    const anel = arredondado(L - 0.16, hc - 0.16, [0.08, 0.06]) as THREE.Shape;
    anel.holes.push(arredondado(L - 0.178, hc - 0.178, [0.074, 0.054], new THREE.Path()) as THREE.Path);
    // o furo nasce em y=0 como o contorno: recua para centralizar
    anel.holes[0] = new THREE.Path(anel.holes[0]!.getPoints(10).map((p) => new THREE.Vector2(p.x, p.y + 0.009)));
    const friso = new THREE.Mesh(new THREE.ExtrudeGeometry(anel, { depth: 0.004, bevelEnabled: false, curveSegments: 10 }), this.mFriso);
    friso.position.set(0, 0.08, 0.043);
    const plano = new THREE.PlaneGeometry(0.74, 0.74);
    const simbolo = new THREE.Mesh(plano, this.mSimbolo);
    simbolo.position.set(0, hc * 0.5, 0.058); simbolo.renderOrder = 4;
    const sombraS = new THREE.Mesh(plano, this.mSombraSimbolo);
    sombraS.position.set(0.014, hc * 0.5 - 0.018, 0.046); sombraS.renderOrder = 3;
    this.capa.add(frente, friso, sombraS, simbolo);
    this.capa.position.z = 0.03;

    // folhas: curvam levemente (vértice), como papel de verdade
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.55, alphaTest: 0.5 });
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.uCurva = this.curva;
        sh.vertexShader = "uniform float uCurva;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  transformed.z += uCurva * pow(max(uv.y,0.),2.) * (1. + .35*sin(uv.x*3.1416));");
      };
      const g = new THREE.PlaneGeometry(L - 0.26, A - 0.12, 10, 14);
      g.translate(0, (A - 0.12) / 2, 0);
      const f = new THREE.Mesh(g, mat);
      f.position.set(0, 0.05, -0.045 + i * 0.022);
      this.folhas.push(f);
      this.pasta.add(f);
    }
    this.pasta.add(tras, this.capa);
    for (const o of [tras, frente, ...this.folhas]) { o.castShadow = true; o.receiveShadow = true; }
    const eixo = new THREE.Group();
    this.pasta.position.y = -A / 2;
    eixo.add(this.pasta);
    this.cena.add(eixo);
    this.eixo = eixo;

    // luzes
    this.chave = new THREE.SpotLight(0xffffff, 0, 0, 0.27, 1, 2);
    this.chave.castShadow = sombras;
    this.chave.shadow.mapSize.set(1024, 1024);
    this.chave.shadow.camera.near = 2; this.chave.shadow.camera.far = 12;
    this.chave.shadow.radius = 5; this.chave.shadow.bias = -0.0004; this.chave.shadow.normalBias = 0.02;
    this.varre = new THREE.SpotLight(0xffffff, 0, 12, 0.3, 0.9, 1.2);
    this.contra = new THREE.PointLight(0xffffff, 14, 8, 1.8);
    this.cena.add(this.chave, this.chave.target, this.varre, this.varre.target, this.contra, new THREE.HemisphereLight(0xffffff, 0x101014, 0.25));

    // sombra de contato
    const cm = document.createElement("canvas"); cm.width = 128; cm.height = 128;
    const g2 = cm.getContext("2d")!; const gr = g2.createRadialGradient(64, 64, 2, 64, 64, 64);
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.5, "rgba(255,255,255,.42)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g2.fillStyle = gr; g2.fillRect(0, 0, 128, 128);
    const tm = new THREE.CanvasTexture(cm); this.descartar.push(tm);
    this.mancha = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 1.5), new THREE.MeshBasicMaterial({ color: 0, map: tm, transparent: true, opacity: 0.85, depthWrite: false }));
    this.mancha.rotation.x = -Math.PI / 2; this.mancha.renderOrder = -5;
    this.cena.add(this.mancha);

    // poeira no feixe
    const gp = new THREE.BufferGeometry(), pos = new Float32Array(POEIRA * 3), sem = new Float32Array(POEIRA);
    for (let i = 0; i < POEIRA; i++) { pos[i * 3] = (Math.random() - 0.5) * 4.4; pos[i * 3 + 1] = (Math.random() - 0.5) * 2.6; pos[i * 3 + 2] = (Math.random() - 0.3) * 2.4; sem[i] = Math.random(); }
    gp.setAttribute("position", new THREE.BufferAttribute(pos, 3)); gp.setAttribute("s", new THREE.BufferAttribute(sem, 1));
    this.poeira = new THREE.Points(gp, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      uniforms: { uPo: { value: 0 }, uCor: { value: new THREE.Color() }, uT: { value: 2 }, uN: { value: 1 } },
      vertexShader: `attribute float s; uniform float uPo,uT; varying float vA; void main(){ vec3 p=position; float k=1.-uPo; p*=1.+k*(.4+s); p.y+=(uPo-1.)*(.5+s*.8)+sin(s*40.+uPo*5.)*.05; vec4 v=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=uT*(1.+s*2.6)*(5./-v.z); vA=(.18+.5*fract(s*7.))*(1.+k*1.4); }`,
      fragmentShader: `uniform vec3 uCor; uniform float uN; varying float vA; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(mix(uCor,vec3(1.),.45),smoothstep(.5,.0,d)*vA*uN); }`,
    }));
    this.poeira.frustumCulled = false;
    this.cena.add(this.poeira);
  }
  private eixo: THREE.Group;

  /** Pinta um quadro. `cartao` é o tamanho lógico do cartão; `janela`, o recorte que aparece (tela cheia no voo). */
  pintar(v: Visual, p: Pose, cartao: { w: number; h: number }, px: { w: number; h: number }, janela?: Janela, tela?: { w: number; h: number }) {
    const r = this.renderer, cv = r.domElement;
    if (cv.width !== px.w || cv.height !== px.h) r.setSize(px.w, px.h, false);
    const asp = cartao.w / cartao.h;
    const cor = new THREE.Color(v.cor), esc = new THREE.Color(v.escura), clara = new THREE.Color(v.clara);

    this.mCouro.color.copy(cor).lerp(esc, 0.45);
    this.mFundoPasta.color.copy(esc).multiplyScalar(0.62);
    this.mFriso.color.copy(clara).lerp(new THREE.Color(1, 1, 1), 0.35); this.mFriso.emissive.copy(clara).multiplyScalar(0.5);
    if (this.mSimbolo.map !== v.simbolo) { this.mSimbolo.map = v.simbolo; this.mSombraSimbolo.map = v.simbolo; this.mSimbolo.needsUpdate = this.mSombraSimbolo.needsUpdate = true; }
    this.mSimbolo.emissive.copy(clara).lerp(new THREE.Color(1, 1, 1), 0.35);
    this.mSimbolo.emissiveIntensity = 0.1 + Math.max(0, p.acende - 0.8) * 0.8;
    this.folhas.forEach((f, i) => {
      const e = [p.f2, p.f1, p.f0][i]!; // 2 = da frente
      const frente = i === 2;
      const ha = frente || v.folhas > 2 - i;
      f.visible = ha && e > 0.001;
      const m = f.material;
      if (m.map !== v.folha) { m.map = v.folha; m.needsUpdate = true; }
      m.color.setScalar(frente ? 1 : 0.86 + i * 0.04);
      const fora = 1 - e, lado = i === 1 ? -1 : 1;
      f.position.x = lado * fora * 1.5 + (i - 1) * p.leque * 0.2;
      f.position.y = 0.05 + (0.1 + i * -0.035) * 1 + p.sobe * (0.34 - (2 - i) * -0.13) + fora * 1.9 + (frente ? p.mergulho * 0.42 : 0);
      f.position.z = -0.045 + i * 0.022 + fora * 0.9 + (frente ? p.mergulho * 0.5 : 0);
      f.rotation.z = lado * fora * 0.9 + (1 - i) * p.leque * 0.13;
      f.rotation.x = -fora * 0.8;
      f.rotation.y = lado * fora * 1.2;
    });
    this.curva.value = 0.02 + p.sobe * 0.1 * (1 - p.mergulho) + (3 - p.f0 - p.f1 - p.f2) * 0.12;
    this.capa.rotation.x = 0.03 + p.abre * 1.25;

    // enquadramento: pasta no terço direito do cartão; no mergulho ela vem para o centro
    const dBase = 7.05 * Math.max(1, 1.5 / asp);
    const meiaA = Math.tan((FOV * Math.PI) / 360) * dBase, meiaL = meiaA * asp;
    const xr = Math.max(0, meiaL - 1.36);
    const mg = p.mergulho, lado = (1 - mg) * (1 - p.centro);
    this.eixo.position.set((xr + p.x) * lado, p.y + 0.12 * (1 - mg), p.z);
    this.eixo.rotation.set(p.tomba * (1 - mg), p.giro * (1 - mg), p.rola * (1 - mg));
    const alvoY = mg * 0.62;
    const d = THREE.MathUtils.lerp(dBase * p.dist, 1.05, mg);
    this.camera.position.set(0, 0.2 * (1 - mg) + alvoY, d);
    this.camera.lookAt(0, alvoY, 0);
    this.camera.aspect = asp;
    if (janela && tela) {
      const k = cartao.w / janela.w;
      this.camera.setViewOffset(cartao.w, cartao.h, -janela.x * k, -janela.y * k, tela.w * k, tela.h * k);
      this.fundo.uniforms.uJan!.value.set(janela.x / tela.w, 1 - (janela.y + janela.h) / tela.h, janela.w / tela.w, janela.h / tela.h);
    } else { this.camera.clearViewOffset(); this.fundo.uniforms.uJan!.value.set(0, 0, 1, 1); }
    this.camera.updateProjectionMatrix();

    const u = this.fundo.uniforms;
    u.uCor!.value.copy(cor).lerp(clara, 0.15); u.uNivel!.value = p.nivel; u.uLam!.value = p.lamina; u.uAsp!.value = asp;
    u.uFoco!.value.set(0.5 + ((xr * lado) / meiaL) * 0.5, 0.52);
    const ex = this.eixo.position.x;
    this.mancha.position.set(ex, -A / 2 + 0.07, 0.1); this.mancha.material.opacity = 0.85 * (1 - mg) * Math.max(0, 1 - Math.abs(p.y) * 1.2) * p.nivel;
    this.chave.position.set(ex - 2.1, 3.7, 4.1); this.chave.target.position.set(ex - 0.55 * (1 - mg), 0.42 + mg * 0.3, 0); this.chave.angle = 0.27 + mg * 0.25; this.chave.intensity = 185 * p.nivel + mg * 90;
    this.contra.position.set(ex + 1.5, 0.7, -1.3); this.contra.color.copy(clara); this.contra.intensity = 46 * p.nivel;
    const lx = (p.lamina - 0.5) * 3.4;
    this.varre.position.set(ex + lx, 1.4, 3.2); this.varre.target.position.set(ex + lx * 0.9, -0.1, 0);
    this.varre.intensity = 95 * Math.max(0, 1 - Math.abs(p.lamina - 0.5) * 1.15);
    this.cena.environmentIntensity = 0.15 + 0.85 * p.nivel;
    const po = this.poeira.material.uniforms;
    po.uPo!.value = p.po; po.uCor!.value.copy(clara); po.uT!.value = px.h / 420; po.uN!.value = p.nivel * (1 - mg);
    this.poeira.position.x = ex * 0.5;
    r.render(this.cena, this.camera);
  }

  texturaSimbolo(img: CanvasImageSource) {
    const c = document.createElement("canvas"); c.width = c.height = 256;
    c.getContext("2d")!.drawImage(img, 8, 8, 240, 240);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }

  /** Folha impressa: cabeçalho na cor da pasta, título da próxima aula e linhas de texto. */
  texturaFolha(titulo: string | null, cor: string) {
    const w = 640, h = 470, c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d")!;
    g.beginPath(); g.roundRect(1, 1, w - 2, h - 2, 16); g.fillStyle = "#fbfbfc"; g.fill();
    g.fillStyle = cor; g.beginPath(); g.roundRect(36, 34, 54, 9, 4); g.fill();
    g.fillStyle = "#17181c"; g.font = '700 32px "Space Grotesk", system-ui, sans-serif';
    let y = 90; const linhas: string[] = []; let l = "";
    for (const p of (titulo ?? "Tudo concluído").split(" ")) { const t = l ? `${l} ${p}` : p; if (g.measureText(t).width > w - 80 && l) { linhas.push(l); l = p; } else l = t; }
    linhas.push(l);
    linhas.slice(0, 2).forEach((t, i) => { g.fillText(i === 1 && linhas.length > 2 ? `${t}…` : t, 36, y); y += 40; });
    g.fillStyle = "#c9ccd3";
    for (let i = 0; y + 14 < h - 30; i++, y += 27) { g.beginPath(); g.roundRect(36, y, (w - 72) * [1, 0.94, 0.98, 0.6][i % 4]!, 8, 4); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }

  dispose() {
    this.cena.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      for (const x of ([] as THREE.Material[]).concat(m.material ?? [])) x.dispose();
    });
    this.chave.shadow.map?.dispose();
    this.descartar.forEach((d) => d.dispose());
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
