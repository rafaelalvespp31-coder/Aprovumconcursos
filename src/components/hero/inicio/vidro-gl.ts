import { gsap } from "@/motion/gsap";
import { corGL, densidade, desenhar, IRIS_GLSL, ligar, programa, semMovimento, TELA, type Lamina, type Prog } from "@/components/meu-estudo/laminas/motor";
import { estadoIris } from "./fundo-iris";

/**
 * O vidro da página inicial: UMA peça líquida para as quatro células. As distâncias das células são fundidas (smooth-min): com `liga` alto
 * elas são uma gota só; com `liga` em zero, quatro cartões. Nasce como gota e se divide; rolar ou tocar volta a puxar as bordas.
 * Dois passos: 1) o que está atrás (o diafragma do fundo na posição real + os objetos 3D); 2) o vidro que dobra essa imagem.
 */
export const FOLGA = { x: 16, t: 18, b: 40 };
const N = 4, NO = 3;

const CENA = `#version 300 es
precision highp float; uniform vec2 uTela, uOrig; uniform float uS; uniform sampler2D uT0, uT1, uT2; uniform vec4 uO[${NO}]; out vec4 o;${IRIS_GLSL}
void por(inout vec4 c, sampler2D t, vec4 b, vec2 p){
  if (b.z < 1.) return; float s = sin(b.w), k = cos(b.w); vec2 q = mat2(k, -s, s, k)*(p - b.xy)/b.z + .5;
  if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) { vec4 v = texture(t, q); c = vec4(c.rgb*(1. - v.a) + v.rgb, max(c.a, v.a)); }
}
void main(){
  vec2 p = vec2(gl_FragCoord.x, uTela.y - gl_FragCoord.y)/uS; vec4 c = vec4(iris(p + uOrig), 0.);
  por(c, uT0, uO[0], p); por(c, uT1, uO[1], p); por(c, uT2, uO[2], p); o = c;
}`;
const VIDRO = `#version 300 es
precision highp float; uniform vec2 uTela; uniform float uS; uniform sampler2D uTex; uniform vec4 uCx[${N}], uBt[${N}], uO[${NO}]; uniform vec3 uBtC[${N}]; uniform float uRaio, uLiga, uMole, uT, uVida, uClaro, uLuz; uniform vec3 uToque, uFundo, uFiltro; out vec4 o;
vec4 am(vec2 p, float l){ return textureLod(uTex, vec2(p.x/uTela.x*uS, 1. - p.y/uTela.y*uS), l + log2(uS)); }
vec3 fosco(vec2 p, float l){ float e = exp2(l)*.85; return (am(p, l).rgb*2. + am(p + vec2(e, e*.4), l).rgb + am(p + vec2(-e, -e*.4), l).rgb + am(p + vec2(-e*.4, e), l).rgb + am(p + vec2(e*.4, -e), l).rgb)/6.; }
float cx(vec2 p, vec4 b, float r){ vec2 q = abs(p - b.xy) - b.zw + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float funde(float a, float b, float k){ float h = max(k - abs(a - b), 0.)/k; return min(a, b) - h*h*k*.25; }
float D(vec2 p){
  float k = max(uLiga, .01), d = 1e4;
  for (int i = 0; i < ${N}; i++) d = funde(d, cx(p, uCx[i], min(uRaio, min(uCx[i].z, uCx[i].w))), k);
  return d + uMole*(sin(p.x*.031 + uT*2.1)*.6 + sin(p.y*.037 - uT*1.7)*.5);
}
void main(){
  vec2 p = vec2(gl_FragCoord.x, uTela.y - gl_FragCoord.y)/uS; float d = D(p);
  // sombra curta, e uma claridade logo abaixo: a luz que atravessa o cristal e cai no fundo
  float ds = D(p - vec2(0., 12.)); vec2 bo = min(p, uTela/uS - p); float bz = smoothstep(0., 18., min(bo.x, bo.y))*uVida;
  float sb = (.24*exp(-max(ds, 0.)/9.) + .13*exp(-max(d, 0.)/3.5))*bz; vec4 fora = vec4(0., 0., 0., sb);
  float m = smoothstep(.75, -.75, d)*min(1., uVida*1.6); vec3 v = vec3(0.);
  if (m > 0.) {
    vec2 g = normalize(vec2(D(p + vec2(1.,0.)) - D(p - vec2(1.,0.)), D(p + vec2(0.,1.)) - D(p - vec2(0.,1.))) + 1e-5);
    vec4 b = uCx[0]; float mi = 1e4; for (int i = 0; i < ${N}; i++) { float q = cx(p, uCx[i], 20.); if (q < mi) { mi = q; b = uCx[i]; } }
    float t = clamp(-d/22., 0., 1.), k = pow(1. - t, 2.5), y = clamp((p.y - b.y)/b.w*.5 + .5, 0., 1.);
    vec2 off = -g*k*27.;
    vec2 tq = p - uToque.xy; float rt = length(tq), fa = rt - uToque.z*430., on = uToque.z < 0. ? 0. : sin(fa*.055)*exp(-pow(fa/66., 2.))*exp(-uToque.z*2.2);
    off += tq/max(rt, 1.)*on*24. + vec2(sin(p.y*.021 + uT*.9), cos(p.x*.019 - uT*.7))*2.2;
    // vidro limpo em volta dos objetos, fosco no resto (onde está o texto)
    float limpo = 0.; for (int i = 0; i < ${NO}; i++) { float q = length(p - uO[i].xy)/max(uO[i].z, 1.); limpo = max(limpo, smoothstep(.70, .44, q)); }
    float l = mix(4.4, .1, limpo)*smoothstep(.0, .8, t);
    v.r = fosco(p + off*1.06, l).r; v.g = fosco(p + off, l).g; v.b = fosco(p + off*.94, l).b;
    float ob = am(p + off, l).a*limpo, yy = dot(v, vec3(.3,.6,.1)); v = mix(vec3(yy), v, 1.25);
    v = mix(v*mix(vec3(1.), uFiltro, 1. - .9*ob), uFundo, mix(.64, .10, limpo)*(1. - .6*k)*(1. - ob));
    v += mix(.075, .0, uClaro)*(1. - y)*(1. - y); v *= 1. - .055*smoothstep(.35, 1., y)*(1. - ob);
    // faixa de estúdio única, que atravessa a peça inteira
    float fx = p.x*.86 + p.y*.5 - (uLuz*.5 + .5)*(uTela.x + uTela.y)/uS*.8; v += mix(.05, .10, uClaro)*exp(-pow(fx/70., 2.))*(1. - .5*uClaro);
    // botões: lentes redondas
    for (int i = 0; i < ${N}; i++) {
      float r = uBt[i].w; if (r < 1.) continue; float db = cx(p, uBt[i], r); if (db > 12.) continue;
      vec2 gb = normalize(p - vec2(clamp(p.x, uBt[i].x - uBt[i].z + r, uBt[i].x + uBt[i].z - r), uBt[i].y) + 1e-4);
      float mb = smoothstep(.7, -.7, db), kb = pow(1. - clamp(-db/12., 0., 1.), 2.2), lb = dot(gb, vec2(-.5, -.86));
      v *= 1. - .26*exp(-max(cx(p - vec2(0., 4.), uBt[i], r), 0.)/5.)*(1. - mb);
      vec3 vb = mix(fosco(p - gb*kb*20. + off, 2.2), uBtC[i], .95 - .22*kb); vb += .09*(1. - (p.y - uBt[i].y)/uBt[i].w)*.5;
      vb += exp(-pow((db + 1.2)/1., 2.))*(.72*pow(max(lb, 0.), 1.5) + .34*pow(max(-lb, 0.), 2.4) + .10);
      v = mix(v, vb + on*.05, mb);
    }
    vec2 L = normalize(vec2(-.55 + uLuz*.5, -.84)); float lz = dot(g, L);
    v += exp(-pow((d + 1.3)/1.05, 2.))*(.92*pow(max(lz, 0.), 1.5) + .55*pow(max(-lz, 0.), 2.4) + .15);
    v += .20*exp(-pow((d + 9.)/4.5, 2.))*pow(max(lz, 0.), 2.);
    v *= 1. - mix(.24, .15, uClaro)*exp(-pow((d + 5.)/4.2, 2.))*pow(max(-lz, 0.), 1.1);
    v += on*.07;
  }
  o = vec4(v*m, mix(fora.a, 1., m));
}`;

/** tamanho óptico de cada objeto, para os três pesarem igual */
const PESO = [1, 1.04, 0.98];
interface Peca { cena: Prog; vidro: Prog; fbo: WebGLFramebuffer; tex: WebGLTexture; w: number; h: number; objs: WebGLTexture[] }
const pecas = new WeakMap<WebGL2RenderingContext, Peca | null>();
function pecaDe(gl: WebGL2RenderingContext): Peca | null {
  if (!pecas.has(gl)) {
    const cena = programa(gl, TELA, CENA), vidro = programa(gl, TELA, VIDRO);
    pecas.set(gl, cena && vidro ? { cena, vidro, fbo: gl.createFramebuffer()!, tex: gl.createTexture()!, w: 0, h: 0, objs: [] } : null);
  }
  return pecas.get(gl)!;
}
const macio = (gl: WebGL2RenderingContext) => { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); };

/** As lâminas do Meu Estudo, desenhadas pelo mesmo motor. */
function leque(cv: HTMLCanvasElement, a: number) {
  const L: Lamina[] = [], n = 7, cor = corGL("#f00a04");
  for (let i = 0; i < n; i++) {
    const d = i - (n - 1) / 2, viva = i === 4 ? 1 : 0;
    L.push({ p: [d * (0.10 + 0.105 * a) * 0.92, 0.5 + viva * 0.12 * a, -d * (0.10 + 0.05 * a)], w: 0.78, h: 1, esp: 0.04, raio: 0.10, ry: -0.80 + d * 0.035 * a + viva * 0.30 * a, rx: 0, cor, luz: i < 4 ? 1 : 0, viva, opaca: 1 });
  }
  desenhar(cv, { laminas: L, brilho: a * 0.5, cam: { de: [-0.5, 1.32, 3.7], para: [-0.02, 0.52, 0], fov: 0.42 } });
}

type Q = [number, number, number, number];
/** Monta o vidro sob a grade. Células: [data-cel]; lentes: [data-lente]; lugar dos objetos: [data-obj="0|1|2"] (data-src = imagem). */
export function montarVidro(grade: HTMLElement): () => void {
  const cv = grade.querySelector<HTMLCanvasElement>(".in-vidro");
  if (!cv || !ligar()) return () => {};
  const calmo = semMovimento(), leve = document.documentElement.hasAttribute("data-leve");
  const els = [...grade.querySelectorAll<HTMLElement>("[data-cel]")], lentes = els.map((c) => c.querySelector<HTMLElement>("[data-lente]")), lugares = [...grade.querySelectorAll<HTMLElement>("[data-obj]")];
  const e = { liga: 0, vida: calmo ? 1 : 0, mx: 0, my: 0, abre: calmo ? 0.8 : 0 }, nasce = els.map(() => ({ n: calmo ? 1 : 0, a: 0 })), textos = grade.querySelectorAll(".in-t");
  let cels: Q[] = [], bts: Q[] = [], objs: Q[] = [], raf = 0, vivo = true, visivel = false, par = false, pedido = false, lentos = 0, economia = leve, ant = 0, yAnt = window.scrollY, veloc = 0, T = 0, W = 0, tl: gsap.core.Timeline | null = null;
  const fontes: (TexImageSource | null)[] = [null, null, null], sujos = [false, false, false];
  let toque: [number, number, number] = [0, 0, -1];

  const pintar = () => {
    const m = ligar(), ctx = cv.getContext("2d"), pc = m && pecaDe(m.gl); if (!m || !ctx || !pc || !W || !cv.width) return;
    const { gl } = m, w = cv.width, h = cv.height, r = cv.getBoundingClientRect(), zoom = r.width / cv.clientWidth || 1, S = w / cv.clientWidth;
    if (sujos[2] && fontes[2] instanceof HTMLCanvasElement) leque(fontes[2], e.abre);
    if (m.cv.width < w || m.cv.height < h) { m.cv.width = Math.max(m.cv.width, w); m.cv.height = Math.max(m.cv.height, h); }
    gl.activeTexture(gl.TEXTURE0);
    if (pc.w !== w || pc.h !== h) {
      gl.bindTexture(gl.TEXTURE_2D, pc.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); macio(gl);
      gl.bindFramebuffer(gl.FRAMEBUFFER, pc.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pc.tex, 0); pc.w = w; pc.h = h;
    }
    fontes.forEach((f, i) => {
      const novo = !pc.objs[i]; if (novo) pc.objs[i] = gl.createTexture()!;
      if (!novo && !sujos[i]) return;
      gl.bindTexture(gl.TEXTURE_2D, pc.objs[i]!); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      if (f) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, f); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); macio(gl); sujos[i] = false;
    });
    const esc = estadoIris.escuro, pos = Math.max(-1, Math.min(1, ((r.top + r.height / 2) / window.innerHeight - 0.5) * 1.4)), meio = FOLGA.x + W / 2;
    // cada célula sai do centro da gota e vai para o seu lugar
    const cx = cels.flatMap(([x, y, a, b], i) => { const n = nasce[i]!.n, p = 1 - nasce[i]!.a * 0.014, f = 0.30 + 0.70 * n; return [meio + (x - meio) * n, cels[0]![1] + (y - cels[0]![1]) * n, a * f * p, b * (0.36 + 0.64 * n) * p]; });
    const bt = bts.flatMap(([x, y, a, b], i) => { const n = Math.max(0, nasce[i]!.n * 2 - 1), p = n * (1 - nasce[i]!.a * 0.08); return [x, y, a * p, b * p]; });
    const iObj = [1, 2, 3], ob = objs.flatMap(([x, y, t], i) => { const n = Math.max(0, Math.min(1, nasce[iObj[i]!]!.n * 1.5 - 0.5)); return [x + e.mx * -5, y + (calmo ? 0 : pos * 5) + e.my * -4 + (1 - n) * 14, t * PESO[i]! * (0.72 + 0.28 * n) * (n > 0 ? 1 : 0), calmo ? 0 : pos * -0.05 + e.mx * 0.05]; });
    gl.disable(gl.BLEND); gl.viewport(0, 0, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, pc.fbo); gl.useProgram(pc.cena.p);
    let u = pc.cena.u;
    gl.uniform2f(u("uTela"), w, h); gl.uniform1f(u("uS"), S); gl.uniform2f(u("uOrig"), r.left / zoom, r.top / zoom); gl.uniform4fv(u("uO"), ob);
    gl.uniform2f(u("uC"), estadoIris.cx, estadoIris.cy); gl.uniform1f(u("uR"), Math.max(1, estadoIris.r)); gl.uniform1f(u("uRola"), estadoIris.rola); gl.uniform1f(u("uEscuro"), esc ? 1 : 0); gl.uniform1f(u("uVoz"), estadoIris.voz);
    for (let i = 0; i < NO; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, pc.objs[i]!); gl.uniform1i(u(`uT${i}`), i); }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, pc.tex); gl.generateMipmap(gl.TEXTURE_2D);
    gl.useProgram(pc.vidro.p); u = pc.vidro.u;
    gl.uniform2f(u("uTela"), w, h); gl.uniform1f(u("uS"), S); gl.uniform1i(u("uTex"), 0); gl.uniform4fv(u("uCx"), cx); gl.uniform4fv(u("uBt"), bt); gl.uniform4fv(u("uO"), ob);
    const graf = esc ? [0.95, 0.95, 0.965] : [0.050, 0.050, 0.058]; gl.uniform3fv(u("uBtC"), [0.86, 0.022, 0.012, ...graf, ...graf, ...graf]);
    gl.uniform1f(u("uRaio"), 28); gl.uniform1f(u("uLiga"), e.liga + (calmo ? 0 : Math.min(30, Math.abs(veloc) * 13))); gl.uniform1f(u("uMole"), calmo || economia ? 0 : 0.3); gl.uniform1f(u("uT"), T); gl.uniform1f(u("uVida"), e.vida); gl.uniform1f(u("uClaro"), esc ? 0 : 1); gl.uniform1f(u("uLuz"), pos * 0.9 + e.mx * 0.8);
    gl.uniform3f(u("uToque"), ...toque); gl.uniform3fv(u("uFiltro"), esc ? [0.62, 0.63, 0.70] : [1, 1, 1]); gl.uniform3fv(u("uFundo"), esc ? [0.085, 0.087, 0.102] : [0.985, 0.986, 0.992]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    ctx.globalCompositeOperation = "copy"; ctx.drawImage(m.cv, 0, m.cv.height - h, w, h, 0, 0, w, h);
    grade.dataset.gl = "";
  };

  const quadro = (t: number) => {
    raf = 0; if (!vivo) return;
    if (ant && !economia) { lentos = t - ant > 27 ? lentos + 1 : Math.max(0, lentos - 0.5); if (lentos > 28) { economia = true; medir(); } } // não acompanha: menos resolução, sem movimento em repouso
    const dt = Math.min(0.05, ant ? (t - ant) / 1000 : 0.016), y = window.scrollY, dy = y - yAnt; ant = t; yAnt = y; T += dt;
    veloc += (dy / (dt * 1000) - veloc) * 0.22;
    if (toque[2] >= 0) { toque[2] += dt; if (toque[2] > 1.8) toque = [0, 0, -1]; }
    const agir = dy !== 0 || Math.abs(veloc) > 0.02 || toque[2] >= 0 || !!tl?.isActive() || gsap.isTweening(e) || nasce.some((x) => gsap.isTweening(x));
    par = !par;
    if (agir || pedido || (!economia && par)) pintar(); // em repouso, o líquido segue vivo a 30 quadros por segundo
    pedido = false;
    if (visivel && (!economia || agir)) raf = requestAnimationFrame(quadro); else ant = 0;
  };
  const pedir = () => { if (!visivel) return; if (calmo) return pintar(); pedido = true; raf ||= requestAnimationFrame(quadro); };
  const medir = () => {
    const caixa = (el: HTMLElement | null): Q => { if (!el) return [0, 0, 0, 0]; let x = 0, y = 0, k: HTMLElement | null = el; while (k && k !== grade) { x += k.offsetLeft; y += k.offsetTop; k = k.offsetParent as HTMLElement | null; } return [FOLGA.x + x + el.offsetWidth / 2, FOLGA.t + y + el.offsetHeight / 2, el.offsetWidth / 2, el.offsetHeight / 2]; };
    W = grade.offsetWidth; cels = els.map(caixa); bts = lentes.map(caixa); objs = lugares.map((l) => { const [x, y, a] = caixa(l); return [x, y, a * 2, 0]; });
    const S = economia ? 1 : Math.min(window.innerWidth > 999 ? 1.4 : 1.75, densidade()), w = Math.round((W + FOLGA.x * 2) * S), h = Math.round((grade.offsetHeight + FOLGA.t + FOLGA.b) * S);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    if (visivel) pintar();
  };
  const nascer = () => {
    if (tl || calmo) return;
    tl = gsap.timeline({ onStart: pedir }).to(e, { vida: 1, duration: 0.22, ease: "none" }, 0).fromTo(e, { liga: 74 }, { liga: 0, duration: 1.35, ease: "power3.in" }, 0.05);
    nasce.forEach((x, i) => tl!.to(x, { n: 1, duration: 1.15, ease: "elastic.out(1,0.82)" }, 0.10 + i * 0.09));
    tl.to(e, { abre: 0.85, duration: 1.1, ease: "power2.out", onUpdate: () => { sujos[2] = true; } }, 0.4).fromTo(textos, { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, stagger: 0.035, ease: "power3.out", clearProps: "transform" }, 0.42);
  };
  if (!calmo) gsap.set(textos, { opacity: 0 });

  lugares.forEach((l, i) => {
    if (l.dataset.src) { const im = new Image(); im.onload = () => { fontes[i] = im; sujos[i] = true; pedir(); }; im.src = l.dataset.src; }
    else { const k = document.createElement("canvas"); k.width = k.height = 440; fontes[i] = k; sujos[i] = true; }
  });
  const io = new IntersectionObserver(([x]) => { visivel = !!x?.isIntersecting; if (!visivel) return; const topo = x!.boundingClientRect.top; if (topo < window.innerHeight * 0.86) nascer(); pedir(); }, { threshold: [0, 0.08, 0.16, 0.3] }); io.observe(grade);

  const local = (ev: PointerEvent) => { const r = grade.getBoundingClientRect(), z = r.width / grade.offsetWidth || 1; return [(ev.clientX - r.left) / z, (ev.clientY - r.top) / z] as const; };
  const baixo = (ev: PointerEvent) => { const [x, y] = local(ev), i = els.findIndex((c) => c.contains(ev.target as Node)); toque = [FOLGA.x + x, FOLGA.t + y, 0]; if (i >= 0) gsap.to(nasce[i]!, { a: 1, duration: 0.12 }); if (!tl?.isActive()) gsap.to(e, { liga: 30, duration: 0.16, ease: "power2.out" }); pedir(); };
  const solta = () => { nasce.forEach((x) => { if (x.a) gsap.to(x, { a: 0, duration: 0.7, ease: "elastic.out(1,0.45)" }); }); if (!tl?.isActive()) gsap.to(e, { liga: 0, duration: 0.6, ease: "power2.inOut" }); pedir(); };
  const move = (ev: PointerEvent) => { if (ev.pointerType !== "mouse") return; const [x, y] = local(ev); gsap.to(e, { mx: x / W - 0.5, my: y / grade.offsetHeight - 0.5, duration: 0.7, ease: "power2.out", overwrite: "auto" }); pedir(); };
  const sai = () => { solta(); gsap.to(e, { mx: 0, my: 0, duration: 0.9, ease: "power2.out", overwrite: "auto" }); };
  grade.addEventListener("pointerdown", baixo); grade.addEventListener("pointerup", solta); grade.addEventListener("pointercancel", sai); grade.addEventListener("pointermove", move); grade.addEventListener("pointerleave", sai);
  const ro = new ResizeObserver(medir); ro.observe(grade); els.forEach((c) => ro.observe(c)); medir();
  estadoIris.aviso = pedir;
  return () => {
    vivo = false; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); if (estadoIris.aviso === pedir) estadoIris.aviso = null; tl?.kill(); gsap.killTweensOf(e); nasce.forEach((x) => gsap.killTweensOf(x));
    grade.removeEventListener("pointerdown", baixo); grade.removeEventListener("pointerup", solta); grade.removeEventListener("pointercancel", sai); grade.removeEventListener("pointermove", move); grade.removeEventListener("pointerleave", sai);
    gsap.set(textos, { clearProps: "all" }); delete grade.dataset.gl;
    const m = ligar(), pc = m && pecas.get(m.gl); if (m && pc) { pc.objs.forEach((t) => m.gl.deleteTexture(t)); pc.objs = []; }
  };
}
