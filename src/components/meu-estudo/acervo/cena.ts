import * as THREE from "three";
import { gsap } from "@/motion/gsap";
import { ALTURA, curto, F, HORIZONTE, LARGURA, naPagina, OLHO, vaga } from "./camera";

/** Pastas do acervo em WebGL: capa e contracapa de laca, folhas de acrílico no meio, etiqueta e ícone de metal na frente. Só desenha quando algo se mexe. */
export interface PastaCena { id: string; nome: string; info: string; cor: string; icone: string; /** null = ainda sem aulas */ pct: number | null }
export interface Medida { /** px por u */ k: number; /** centro do cenário em px, dentro do canvas */ cx: number; largura: number; altura: number; grande: boolean }
export interface Caixa { x: number; y: number; w: number; h: number; z: number; visivel: boolean }
export interface Cena { pastas: (ps: PastaCena[], i: number, entrada?: boolean) => void; medir: (m: Medida) => void; girar: (s: number) => void; irPara: (i: number, dur?: number) => void; abrir: (i: number, sim: boolean, pronto?: () => void, jaAberta?: boolean) => void; olhar: (x: number, y: number) => void; onde: () => number; fim: () => void }
const CORES: Record<string, [string, string]> = { vermelho: ["#a80202", "#3c0101"], azul: ["#062f96", "#020f38"], verde: ["#044a27", "#011a0e"], amarelo: ["#a84203", "#411602"], preto: ["#121215", "#050506"], cinza: ["#74757e", "#26272b"] };
const FONTE = '"Mona Sans Variable", system-ui, sans-serif', C = 1024, H = Math.round((C * 1.52) / 1.8);

function forma(w: number, h: number, aba: number, r = 0.1): THREE.Shape {
  const s = new THREE.Shape(), x0 = -w / 2, x1 = w / 2, t = h - aba, a = x0 + w * 0.33; s.moveTo(x0 + r, 0); s.lineTo(x1 - r, 0); s.quadraticCurveTo(x1, 0, x1, r); s.lineTo(x1, t - r); s.quadraticCurveTo(x1, t, x1 - r, t);
  s.lineTo(a + aba * 1.5, t); s.bezierCurveTo(a + aba * 0.7, t, a + aba * 0.7, h, a - aba * 0.15, h); s.lineTo(x0 + r, h); s.quadraticCurveTo(x0, h, x0, h - r); s.lineTo(x0, r); s.quadraticCurveTo(x0, 0, x0 + r, 0); return s;
}
const chapa = (s: THREE.Shape, e: number, b: number) => { const g = new THREE.ExtrudeGeometry(s, { depth: e, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 4, curveSegments: 10 }); g.translate(0, 0, -e / 2); return g; };

function etiqueta(p: PastaCena, sub: boolean): HTMLCanvasElement {
  const c = document.createElement("canvas"); c.width = C; c.height = H; const g = c.getContext("2d")!, m = 78; g.fillStyle = "#fff"; g.textBaseline = "alphabetic";
  if (sub) { g.font = `520 60px ${FONTE}`; (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = "-1.2px"; g.globalAlpha = 0.94; p.info.split("\n").forEach((l, i) => g.fillText(l, m, H * 0.545 + i * 72)); return c; }
  // o nome ocupa no máximo duas linhas ao lado do ícone, no maior corpo que couber
  const ps = p.nome.split(/\s+/), linhas = (tam: number): string[] | null => { g.font = `700 ${tam}px ${FONTE}`; const r: string[] = []; let l = ""; for (const w of ps) { const x = l ? `${l} ${w}` : w; if (g.measureText(x).width > 800 && l) { r.push(l); l = w; } else l = x; } r.push(l); return r.every((y) => g.measureText(y).width <= 800) && r.length <= 2 ? r : null; };
  (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = "-4px"; let tam = 158, ls = linhas(tam); while (tam > 54 && (!ls || (ls.length > 1 && tam > 126))) { tam -= 4; ls = linhas(tam); }
  (ls ?? [p.nome]).forEach((l, i) => g.fillText(l, m - 4, m + tam * 0.86 + i * tam * 0.98));
  const y = H - 118, pct = p.pct ?? 0, txt = p.pct === null ? "Vazia" : `${pct}%`; g.font = `680 96px ${FONTE}`; const w = g.measureText(txt).width; g.fillText(txt, C - m - w, y + 34); const b = C - m * 2 - w - 46;
  g.globalAlpha = 0.28; g.beginPath(); g.roundRect(m, y - 11, b, 22, 11); g.fill(); g.globalAlpha = 1; if (pct > 0) { g.beginPath(); g.roundRect(m, y - 11, Math.max(22, (b * pct) / 100), 22, 11); g.fill(); }
  return c;
}
const textura = (c: HTMLCanvasElement | THREE.Texture, an: number) => { const t = c instanceof THREE.Texture ? c : new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = an; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };
/** folha de estudo: título e linhas, sem texto inventado */
const folha = () => { const c = document.createElement("canvas"); c.width = 512; c.height = 428; const g = c.getContext("2d")!; g.fillStyle = "#fbfbfa"; g.fillRect(0, 0, 512, 428); g.fillStyle = "#c40a04"; g.fillRect(34, 34, 7, 30); g.fillStyle = "#1a1a1f"; g.fillRect(54, 40, 190, 17); g.fillStyle = "#c3c3cb"; for (let i = 0; i < 11; i++) g.fillRect(34, 92 + i * 29, i % 4 === 3 ? 280 : 444, 7); return c; };
/** Laca de verdade não é chapada: a face é levemente almofadada (o reflexo se curva), a cor acende embaixo e fecha em cima, e a beirada pega luz por dentro. */
function vestir(m: THREE.MeshPhysicalMaterial, almofada: number, claro: number, brilho: THREE.Color) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uAlm = { value: almofada }; sh.uniforms.uCl = { value: claro }; sh.uniforms.uBr = { value: brilho };
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vLoc; varying vec3 vNl;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvLoc = position; vNl = normal;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vLoc; varying vec3 vNl; uniform float uAlm, uCl; uniform vec3 uBr;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 q = vec2(vLoc.x/.95, (vLoc.y - .8)/.8); float face = smoothstep(.9, .99, vNl.z);
        float gr = smoothstep(1.15, -1.45, q.y*.95 + q.x*.5); float beira = smoothstep(.80, 1.0, max(abs(q.x), abs(q.y)));
        diffuseColor.rgb *= mix(1., mix(.045, 1.0, gr*gr*(1.6 - .6*gr)), face*uCl); diffuseColor.rgb += diffuseColor.rgb*beira*face*uCl*.8;`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        { vec2 a = vec2(vLoc.x/.95, (vLoc.y - .8)/.8); vec3 cv = vec3(a*abs(a)*uAlm*smoothstep(.9, .99, vNl.z), 0.); normal = normalize(normal + normalMatrix2*cv); }`)
      // fio de luz na quina chanfrada, mais forte onde ela olha para o alto e para a esquerda
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        { float z = vNl.z, quina = smoothstep(.30, .62, z)*(1. - smoothstep(.74, .97, z)); float alto = .5 + .5*dot(normalize(vNl.xy + 1e-4), normalize(vec2(-.55, .85))); totalEmissiveRadiance += (uBr*2.4 + vec3(.24))*quina*(.14 + 1.05*alto*alto); }`)
      .replace("#include <clearcoat_normal_fragment_begin>", "vec3 clearcoatNormal = normal;")
      .replace("void main() {", "uniform mat3 uNm; \n#define normalMatrix2 uNm\nvoid main() {");
    sh.uniforms.uNm = { value: (m.userData.nm ??= new THREE.Matrix3()) };
  };
  m.customProgramCacheKey = () => "laca-acervo";
}
const mancha = () => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!, r = g.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, "rgba(0,0,0,.9)"); r.addColorStop(0.45, "rgba(0,0,0,.42)"); r.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return c; };

interface Peca { p: PastaCena; g: THREE.Group; capa: THREE.Group; folhas: THREE.Mesh[]; vidros: THREE.Object3D[]; sub: THREE.MeshBasicMaterial; sombra: THREE.Mesh; brilho: THREE.Mesh; larga: THREE.Material[] }

export async function criarCena(canvas: HTMLCanvasElement, o: { base: string; leve: boolean; aoPintar: (caixas: Map<string, Caixa>) => void; aoMudar: (i: number) => void }): Promise<Cena> {
  const rd = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" }); rd.setClearColor(0, 0); rd.toneMapping = THREE.NeutralToneMapping; rd.toneMappingExposure = 1.05;
  const cena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(), an = Math.min(8, rd.capabilities.getMaxAnisotropy()), carga = new THREE.TextureLoader(); cam.position.set(0, OLHO, 0);
  const luz = new THREE.DirectionalLight(0xffffff, 0.9); luz.position.set(-3, 6, 4); cena.add(luz, luz.target); luz.target.position.set(0, 0, -8);
  // o que as pastas refletem: a própria sala, mais escura, e por cima as luzes de um estúdio de produto. São elas que deslizam pela laca quando a pasta gira
  const amb = await carga.loadAsync(`${o.base}/ambiente.webp`), im = amb.image as HTMLImageElement, L = 768, A = 384, tela = document.createElement("canvas"); tela.width = L; tela.height = A; const tg = tela.getContext("2d", { willReadFrequently: true })!; tg.drawImage(im, 0, 0, L, A); const px = tg.getImageData(0, 0, L, A).data, hdr = new Uint16Array(px.length);
  const mac = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  /** caixa de luz: centro (az, el) e meia medida em graus, borda macia, inclinada */
  const LUZES: [az: number, el: number, w: number, h: number, borda: number, giro: number, forca: number][] = [[74, 26, 6, 34, 6, 20, 0.14], [98, 34, 9, 24, 8, 20, 0.2], [24, 62, 46, 8, 8, 0, 1.4], [116, 6, 5, 46, 6, 8, 1.0], [-52, 26, 9, 40, 8, -10, 1.3], [-84, 4, 4, 44, 5, 0, 1.2], [40, -34, 40, 8, 10, 6, 1.6], [-150, 30, 24, 22, 10, 0, 5], [160, 40, 30, 14, 9, 0, 6]];
  for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) {
    const i = (y * L + x) * 4, el = 90 - ((y + 0.5) / A) * 180, az = ((x + 0.5) / L) * 360 - 180; let luzes = 0; // az 0 = atrás de quem olha
    for (const [a, e, w, h, b, g, f] of LUZES) { let dx = az - a; dx -= Math.round(dx / 360) * 360; const c = Math.cos((g * Math.PI) / 180), s2 = Math.sin((g * Math.PI) / 180), u = Math.abs(dx * c + (el - e) * s2), v = Math.abs((el - e) * c - dx * s2); luzes += f * (1 - mac(w - b, w + b, u)) * (1 - mac(h - b, h + b, v)); }
    const ceu = 0.05 + 0.16 * mac(-10, 80, el); for (let k = 0; k < 3; k++) { const q = Math.pow(px[i + k]! / 255, 2.2), sala = Math.min(8, q / (1.03 - q)); hdr[i + k] = THREE.DataUtils.toHalfFloat(sala * 0.075 + ceu + luzes); } hdr[i + 3] = THREE.DataUtils.toHalfFloat(1);
  }
  // u da imagem = 0.5 + atan2(z, x) / 2π: gira para o azimute 0 cair em +z
  const eq = new THREE.DataTexture(hdr, L, A, THREE.RGBAFormat, THREE.HalfFloatType); eq.mapping = THREE.EquirectangularReflectionMapping; eq.flipY = true; eq.minFilter = eq.magFilter = THREE.LinearFilter; eq.needsUpdate = true; const pm = new THREE.PMREMGenerator(rd), env = pm.fromEquirectangular(eq); cena.environment = env.texture; cena.environmentRotation.set(0, Math.PI / 2, 0); amb.dispose(); eq.dispose(); pm.dispose();
  const FR = forma(LARGURA, ALTURA - 0.05, 0.16), gCapa = chapa(FR, 0.05, 0.028), gMeio = chapa(forma(LARGURA, ALTURA, 0.17), 0.022, 0.012), gFolha = new THREE.PlaneGeometry(1.7, 1.42), gFace = new THREE.PlaneGeometry(1.8, 1.52), gIcone = new THREE.PlaneGeometry(0.68, 0.68), gChao = new THREE.PlaneGeometry(1, 1), tMancha = textura(mancha(), 1);
  const acrilico = new THREE.MeshPhysicalMaterial({ color: 0xf4f6fb, emissive: 0xffffff, emissiveIntensity: 0.10, roughness: 0.06, transparent: true, opacity: 0.34, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.4, depthWrite: false }), papel = new THREE.MeshStandardMaterial({ map: textura(folha(), an), roughness: 0.8 });
  const icones = new Map<string, Promise<THREE.Texture>>(), icone = (n: string) => { let t = icones.get(n); if (!t) { t = carga.loadAsync(`${o.base}/i-${n}.webp`).then((x) => textura(x, an)); icones.set(n, t); } return t; };
  let pecas: Peca[] = [], m: Medida | null = null, s = 0, vivo = true, raf = 0, sujo = true, aberta = -1, escolhida = 0; const ab = { t: 0 }, ol = { x: 0, y: 0 }, giro = { s: 0 };
  const lixo = (x: Peca) => { cena.remove(x.g, x.sombra, x.brilho); x.larga.forEach((y) => { (y as THREE.MeshBasicMaterial).map?.dispose(); y.dispose(); }); (x.sombra.material as THREE.Material).dispose(); (x.brilho.material as THREE.Material).dispose(); };

  const montar = (p: PastaCena): Peca => {
    const g = new THREE.Group(), [c1, c2] = CORES[p.cor] ?? CORES.cinza!, larga: THREE.Material[] = [], laca = (cor: string, o2: { r?: number; almofada?: number; claro?: number } = {}) => { const x = new THREE.MeshPhysicalMaterial({ color: cor, roughness: o2.r ?? 0.34, metalness: 0.36, clearcoat: 1, clearcoatRoughness: 0.045, envMapIntensity: 1 }); vestir(x, o2.almofada ?? 0, o2.claro ?? 0, new THREE.Color(c1)); larga.push(x); return x; }, frente = laca(c1, { almofada: 0.2, claro: 1 }), fundo = laca(c1, { almofada: 0.12 }), dentro = laca(c2), borda = laca(c2, { r: 0.2 });
    const add = (geo: THREE.BufferGeometry, mt: THREE.Material | THREE.Material[], x: number, y: number, z: number, pai: THREE.Object3D = g) => { const q = new THREE.Mesh(geo, mt); q.position.set(x, y, z); pai.add(q); return q; };
    add(gCapa, [fundo, borda], -0.09, 0.055, -0.44); add(gMeio, acrilico, -0.07, 0.04, -0.34).renderOrder = 2; add(gMeio, [dentro, borda], -0.05, 0.028, -0.26); add(gMeio, acrilico, -0.025, 0.014, -0.15).renderOrder = 2;
    const vidros = g.children.filter((q) => (q as THREE.Mesh).material === acrilico), folhas = [0, 1, 2].map((i) => { const f = add(gFolha, papel, 0.02 * i, 0.74, -0.21 + i * 0.014); f.visible = false; return f; });
    const capa = new THREE.Group(); capa.position.z = -0.02; g.add(capa); add(gCapa, [frente, borda], 0, 0, 0, capa); const zf = 0.056;
    const face = (cv: HTMLCanvasElement) => { const x = new THREE.MeshBasicMaterial({ map: textura(cv, an), transparent: true, toneMapped: false, depthWrite: false }); larga.push(x); return x; }, mEt = face(etiqueta(p, false)), sub = face(etiqueta(p, true)); add(gFace, mEt, 0, 0.765, zf, capa).renderOrder = 3; add(gFace, sub, 0, 0.765, zf + 0.001, capa).renderOrder = 3;
    void icone(p.icone).then((t) => { if (!vivo) return; const a = new THREE.MeshBasicMaterial({ map: t, transparent: true, color: 0x000000, opacity: 0.42, toneMapped: false, depthWrite: false }), b = new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthWrite: false }); larga.push(a, b); add(gIcone, a, 0.475, 0.655, zf + 0.002, capa).renderOrder = 4; add(gIcone, b, 0.44, 0.695, zf + 0.09, capa).renderOrder = 5; pintar(); }, () => {});
    g.traverse((q) => { if (q instanceof THREE.Mesh) q.onBeforeRender = (_r, _s, _c, _g, mt2) => { const nm = (mt2 as THREE.Material).userData.nm as THREE.Matrix3 | undefined; if (nm) nm.copy(q.normalMatrix); }; });
    const chao = (cor: number | string, op: number) => { const x = new THREE.MeshBasicMaterial({ map: tMancha, color: cor, transparent: true, opacity: op, depthWrite: false, toneMapped: false }), q = new THREE.Mesh(gChao, x); q.rotation.x = -Math.PI / 2; q.renderOrder = -1; cena.add(q); return q; };
    // a mancha é compartilhada: some só com a cena
    cena.add(g); return { p, g, capa, folhas, vidros, sub, sombra: chao(0x000000, 0.62), brilho: chao(c1, 0.75), larga };
  };
  const pousar = () => {
    if (!m) return; const n = pecas.length, caixas = new Map<string, Caixa>(), A = ab.t, e = A * A * (3 - 2 * A);
    pecas.forEach((x, i) => {
      const v = vaga(i - s, n, m!.grande), eu = i === aberta; let { x: X, d: D, b: B, g: G, e: E } = v; const longe = Math.min(1, Math.max(0, (D - 7.9) / 3));
      if (eu) { X += (0 - X) * e; D += (7.0 - D) * e; B += (1.9 - B) * e; G += (0 - G) * e; } else if (A) { D += 3.2 * e; X *= 1 + 0.12 * e; }
      E = Math.max(0.001, E); x.g.visible = E > 0.03; x.g.position.set(X, B, -D); x.g.scale.setScalar(E); x.g.rotation.set(ol.y * 0.05 * (1 - e), THREE.MathUtils.degToRad(G) + ol.x * 0.09, 0);
      const f = eu ? e : 0; x.capa.rotation.x = f * 1.36; x.vidros.forEach((q) => { q.visible = f < 0.15; }); x.folhas.forEach((q, j) => { q.visible = f > 0.02; q.position.y = 0.74 + f * (0.1 + j * 0.05); q.rotation.z = f * (j - 1) * 0.035; });
      x.sub.opacity = Math.max(0, 1 - longe * 2.4); const alto = B > 0.9, sm = x.sombra.material as THREE.MeshBasicMaterial, bm = x.brilho.material as THREE.MeshBasicMaterial; sm.opacity = (alto ? 0 : 0.66) * (1 - f) * Math.min(1, E * 1.2); bm.opacity = (alto ? 0 : 0.8) * (1 - f) * Math.min(1, E * 1.2); x.sombra.visible = sm.opacity > 0.02; x.brilho.visible = bm.opacity > 0.02;
      const base = Math.min(B, v.b) - 0.006, ry = x.g.rotation.y; for (const [q, w, h, z] of [[x.sombra, 2.3, 0.62, -0.17], [x.brilho, 2.5, 0.9, 0.16]] as const) { q.position.set(X + Math.sin(ry) * z, base + (q === x.sombra ? 0 : 0.002), -D + Math.cos(ry) * z); q.scale.set(w * E, h * E, 1); q.rotation.z = ry; }
      // o alvo de toque em HTML acompanha a pasta
      const co = Math.cos(ry), si = Math.sin(ry), pts = [-1, 1].flatMap((lx) => [0, 1].map((ly) => { const px2 = X + co * lx * 0.95 * E, pz = D + si * lx * 0.95 * E; return naPagina(px2, B + ly * ALTURA * E, pz); })), xs = pts.map((q) => q.x), ys = pts.map((q) => q.y), k = m!.k;
      caixas.set(x.p.id, { x: m!.cx + Math.min(...xs) * k, y: Math.min(...ys) * k, w: (Math.max(...xs) - Math.min(...xs)) * k, h: (Math.max(...ys) - Math.min(...ys)) * k, z: Math.round(400 - D * 10), visivel: E > 0.6 });
    });
    o.aoPintar(caixas);
  };
  const passo = () => { raf = 0; if (!vivo || !m) return; if (sujo) { sujo = false; pousar(); rd.render(cena, cam); } };
  const pintar = () => { sujo = true; if (!raf && vivo) raf = requestAnimationFrame(passo); };
  const perdeu = (e: Event) => e.preventDefault(), voltou = () => pintar(); canvas.addEventListener("webglcontextlost", perdeu); canvas.addEventListener("webglcontextrestored", voltou);
  return {
    pastas(ps, i, entrada) { gsap.killTweensOf([giro, ab]); pecas.forEach(lixo); pecas = ps.map(montar); s = giro.s = i; escolhida = i; if (entrada && ps.length > 1) { s = giro.s = i + 0.85; gsap.to(giro, { s: i, duration: 1.5, ease: "power3.out", onUpdate: () => { s = giro.s; pintar(); } }); } pintar(); },
    medir(x) { m = x; const dpr = Math.min(devicePixelRatio || 1, o.leve ? 1.25 : 2); rd.setPixelRatio(dpr); rd.setSize(x.largura, x.altura, false); const f = F * x.k, pr = 0.5, l = (-x.cx / f) * pr, r = ((x.largura - x.cx) / f) * pr, t = ((HORIZONTE * x.k) / f) * pr, b = ((HORIZONTE * x.k - x.altura) / f) * pr; cam.near = pr; cam.far = 60; cam.projectionMatrix.makePerspective(l, r, t, b, pr, 60); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); pintar(); },
    girar(v) { gsap.killTweensOf(giro); s = giro.s = v; const n = pecas.length, i = n ? ((Math.round(v) % n) + n) % n : 0; if (i !== escolhida) { escolhida = i; o.aoMudar(i); } pintar(); },
    irPara(i, dur = 0.75) { const n = pecas.length; if (!n) return; const alvo = s + curto(i - s, n); if (i !== escolhida) { escolhida = i; o.aoMudar(i); } gsap.killTweensOf(giro); giro.s = s; gsap.to(giro, { s: alvo, duration: dur, ease: "power3.out", onUpdate: () => { s = giro.s; pintar(); }, onComplete: () => { s = giro.s = ((Math.round(alvo) % n) + n) % n; pintar(); } }); },
    abrir(i, sim, pronto, jaAberta) { gsap.killTweensOf(ab); if (sim) aberta = i; const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches; gsap.to(ab, { t: sim ? 1 : 0, duration: calmo || jaAberta ? 0 : sim ? 0.95 : 0.7, ease: "power2.inOut", onUpdate: pintar, onComplete: () => { if (!sim) aberta = -1; pintar(); pronto?.(); } }); },
    olhar(x, y) { gsap.to(ol, { x, y, duration: 0.7, ease: "power3.out", overwrite: true, onUpdate: pintar }); },
    onde: () => s,
    fim() { vivo = false; cancelAnimationFrame(raf); gsap.killTweensOf([giro, ab, ol]); canvas.removeEventListener("webglcontextlost", perdeu); canvas.removeEventListener("webglcontextrestored", voltou); pecas.forEach(lixo); [gCapa, gMeio, gFolha, gFace, gIcone, gChao].forEach((g) => g.dispose()); acrilico.dispose(); papel.map?.dispose(); papel.dispose(); tMancha.dispose(); env.dispose(); void Promise.allSettled([...icones.values()]).then((r) => r.forEach((x) => x.status === "fulfilled" && x.value.dispose())); rd.dispose(); },
  };
}
