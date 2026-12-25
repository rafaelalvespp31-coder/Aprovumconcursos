"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "@/motion/gsap";
import { corGL, densidade, ligar, programa, semMovimento, TELA, type Prog } from "./motor";
import { estadoTema } from "./tema";

/** Cena 3D de cada ícone de pasta (public/estudo/cenas). As imagens vêm em grafite com luz vermelha; o shader troca a luz pela cor da pasta. */
export const CENAS = ["balanca", "escudo", "calculadora", "conversa", "livro", "colunas", "predio", "monitor", "alvo", "globo"] as const;
export type EstadoCena = "repouso" | "perto" | "toque" | "abrindo";
/** ponto da imagem que nunca sai do quadro (x, y de 0 a 1) */
const FOCO: Record<string, [number, number]> = { balanca: [0.5, 0.36], escudo: [0.5, 0.40], calculadora: [0.45, 0.45], conversa: [0.5, 0.62], livro: [0.4, 0.4], colunas: [0.6, 0.3], predio: [0.4, 0.3], monitor: [0.45, 0.5], alvo: [0.45, 0.45], globo: [0.5, 0.4] };

const FRAG = `#version 300 es
precision highp float; uniform vec2 uTela, uFoco, uDesl; uniform float uS, uAsp, uZoom, uRaio, uLuzP, uT, uVida, uLarga, uNasce; uniform vec3 uCor, uToque; uniform sampler2D uTex; out vec4 o;
float D(vec2 p, vec2 c, vec2 m, float r){ vec2 q = abs(p - c) - m + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r + (1. - uNasce)*2.4*(sin(p.x*.05 + uT*6.)*.6 + sin(p.y*.06 - uT*5.)*.5); }
vec3 tinge(vec3 v){ float n = min(v.g, v.b), r = max(v.r - n, 0.); float pico = smoothstep(.55, 1., v.r); return vec3(n) + (uCor*(1. - .35*pico) + .35*pico)*r*uLuzP; }
void main(){
  vec2 T = uTela/uS, p = vec2(gl_FragCoord.x, uTela.y - gl_FragCoord.y)/uS, c = T*.5 - vec2(0., 5.), m = (T*.5 - vec2(8., 13.))*mix(.72, 1., uNasce); float ra = min(uRaio, min(m.x, m.y));
  float d = D(p, c, m, ra), ds = D(p - vec2(0., 10.), c, m, ra);
  vec4 fora = vec4(0., 0., 0., (.30*exp(-max(ds, 0.)/6.) + .12*exp(-max(d, 0.)/3.))*uVida*smoothstep(0., 7., min(min(p.x, p.y), min(T.x - p.x, T.y - p.y))));
  float k = smoothstep(.75, -.75, d)*uVida; vec3 v = vec3(0.);
  if (k > 0.) {
    vec2 g = normalize(vec2(D(p + vec2(1.,0.), c, m, ra) - D(p - vec2(1.,0.), c, m, ra), D(p + vec2(0.,1.), c, m, ra) - D(p - vec2(0.,1.), c, m, ra)) + 1e-5);
    float t = clamp(-d/24., 0., 1.), b = pow(1. - t, 2.4); vec2 uv = clamp((p - c)/m*.5 + .5, 0., 1.);
    vec2 tq = p - uToque.xy; float rt = length(tq), fa = rt - uToque.z*430., on = uToque.z < 0. ? 0. : sin(fa*.055)*exp(-pow(fa/66., 2.))*exp(-uToque.z*2.2);
    vec2 q = p - c - g*b*30. + tq/max(rt, 1.)*on*24.;
    // cobre o cartão inteiro, em torno do foco da cena
    vec2 M = m + 10.; float cheio = M.x; M.x = min(M.x, M.y*uAsp*1.32); q.x -= cheio - M.x; // cartão muito largo: a cena fica inteira à direita e se apaga para a esquerda
    float ac = M.x/M.y; vec2 e = (ac > uAsp ? vec2(1., uAsp/ac) : vec2(ac/uAsp, 1.))/uZoom, f = clamp(uFoco + uDesl*(1. - e*.6), e*.5, 1. - e*.5);
    vec2 w = f + q/(2.*M)*e, px = e/(2.*M);
    // o texto mora embaixo (cartão estreito) ou embaixo à esquerda (cartão largo): ali a cena desfoca e escurece
    float ler = mix(smoothstep(.34, .80, uv.y), smoothstep(.42, 1.02, uv.y*.80 + (1. - uv.x)*.46), uLarga);
    float l = log2(max(float(textureSize(uTex, 0).x)*px.x/uS, 1.)) + 3.6*ler*smoothstep(0., .8, t), r = exp2(3.6*ler)*.7; vec2 s = px*r;
    vec3 R = vec3(0.); for (int i = 0; i < 5; i++) { float a = float(i)*1.2566; vec2 j = w + vec2(cos(a), sin(a))*s*step(.05, ler); vec2 ch = g*b*px*2.6; R += vec3(textureLod(uTex, j + ch, l).r, textureLod(uTex, j, l).g, textureLod(uTex, j - ch, l).b); }
    v = tinge(R/5.); v = mix(v, v*v*1.7, .45)*1.16; if (cheio > M.x + 1.) v = mix(vec3(.030,.030,.036) + uCor*.03, v, smoothstep(.0, .42, w.x + (1. - w.x)*0.)); v = mix(v, vec3(.020,.020,.025) + uCor*.012, ler*.80);
    // luz que passa pela cena, de tempos em tempos
    float fx = p.x*.86 + p.y*.5 - mod(uT*120., (T.x + T.y)*2.6) + 90.; v += v*.9*exp(-pow(fx/52., 2.))*(1. - ler) + .035*exp(-pow(fx/40., 2.));
    v += vec3(.62,.64,.70)*.10*pow(1. - uv.y, 3.);
    float lz = dot(g, normalize(vec2(-.55, -.84)));
    v += exp(-pow((d + 1.3)/1.05, 2.))*(.92*pow(max(lz, 0.), 1.5) + .50*pow(max(-lz, 0.), 2.4) + .13) + .18*exp(-pow((d + 9.)/4.5, 2.))*pow(max(lz, 0.), 2.);
    v *= 1. - .24*exp(-pow((d + 5.)/4.2, 2.))*pow(max(-lz, 0.), 1.1); v += on*.07;
  }
  o = vec4(v*k, mix(fora.a, 1., k));
}`;

interface Item { cv: HTMLCanvasElement; cena: string; cor: [number, number, number]; luz: number; larga: boolean; e: { zoom: number; brilho: number; nasce: number; vida: number; mx: number; my: number }; toque: [number, number, number]; visto: boolean; visivel: boolean; fase: number; pronto: () => void }
const itens = new Set<Item>();
const imagens = new Map<string, HTMLImageElement | "carregando">();
const progs = new WeakMap<WebGL2RenderingContext, { p: Prog | null; t: Map<string, WebGLTexture> }>();
let raf = 0, T = 0, ant = 0, par = false, lentos = 0, economia = false, yAnt = -1;

function pintar(i: Item): void {
  const m = ligar(), ctx = i.cv.getContext("2d"), im = imagens.get(i.cena), w = i.cv.width, h = i.cv.height;
  if (!m || !ctx || !w || !(im instanceof HTMLImageElement)) return;
  const { gl } = m; let g = progs.get(gl); if (!g) { g = { p: programa(gl, TELA, FRAG), t: new Map() }; progs.set(gl, g); }
  if (!g.p) return;
  if (m.cv.width < w || m.cv.height < h) { m.cv.width = Math.max(m.cv.width, w); m.cv.height = Math.max(m.cv.height, h); }
  gl.activeTexture(gl.TEXTURE0); let t = g.t.get(i.cena);
  if (!t) {
    t = gl.createTexture()!; g.t.set(i.cena, t); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  const r = i.cv.getBoundingClientRect(), pos = semMovimento() ? 0 : Math.max(-1, Math.min(1, ((r.top + r.height / 2) / window.innerHeight - 0.5) * 2)), u = g.p.u, e = i.e;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.useProgram(g.p.p); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u("uTex"), 0);
  gl.uniform2f(u("uTela"), w, h); gl.uniform1f(u("uS"), w / i.cv.clientWidth); gl.uniform1f(u("uAsp"), im.naturalWidth / im.naturalHeight); gl.uniform2f(u("uFoco"), ...(FOCO[i.cena] ?? [0.5, 0.5])); gl.uniform2f(u("uDesl"), e.mx * 0.10, pos * -0.16 + e.my * 0.08);
  gl.uniform1f(u("uZoom"), 1.06 + e.zoom); gl.uniform1f(u("uRaio"), 28); gl.uniform1f(u("uLarga"), i.larga ? 1 : 0); gl.uniform1f(u("uNasce"), e.nasce); gl.uniform1f(u("uVida"), e.vida); gl.uniform1f(u("uT"), T + i.fase);
  // quanto mais o aluno estuda, mais a cena acende
  gl.uniform1f(u("uLuzP"), (0.62 + 0.55 * i.luz) * (0.35 + 0.65 * e.brilho) * (1 + (economia ? 0 : 0.10 * Math.sin((T + i.fase) * 1.7)))); gl.uniform3f(u("uCor"), ...i.cor); gl.uniform3f(u("uToque"), ...i.toque);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  ctx.globalCompositeOperation = "copy"; ctx.drawImage(m.cv, 0, m.cv.height - h, w, h, 0, 0, w, h); i.pronto();
}
/** Um laço só para todos os cartões: 30 quadros por segundo em repouso, taxa cheia ao rolar ou tocar, nada fora da tela. */
function quadro(t: number) {
  raf = 0; const dt = Math.min(0.05, ant ? (t - ant) / 1000 : 0.016);
  if (ant && !economia) { lentos = t - ant > 27 ? lentos + 1 : Math.max(0, lentos - 0.5); if (lentos > 40) economia = true; }
  ant = t; T += dt; par = !par; const rola = window.scrollY !== yAnt; yAnt = window.scrollY; let vivos = 0, agiu = rola;
  for (const i of itens) {
    if (!i.visivel) continue; vivos++; const onda = i.toque[2] >= 0; if (onda) { i.toque[2] += dt; if (i.toque[2] > 1.8) i.toque = [0, 0, -1]; }
    const agir = onda || gsap.isTweening(i.e); agiu ||= agir; if (agir || rola || (!economia && par)) pintar(i);
  }
  if (vivos && (!economia || agiu)) raf = requestAnimationFrame(quadro); else ant = 0;
}
const pedir = (i?: Item) => { if (semMovimento()) { if (i) pintar(i); else itens.forEach((x) => x.visivel && pintar(x)); return; } raf ||= requestAnimationFrame(quadro); };
const aoRolar = () => pedir();

function carregar(cena: string) {
  if (imagens.has(cena)) return; imagens.set(cena, "carregando"); const im = new Image();
  im.onload = () => { imagens.set(cena, im); itens.forEach((i) => { if (i.cena === cena) { nascer(i); pedir(i); } }); }; im.onerror = () => imagens.delete(cena); im.src = `/estudo/cenas/${cena}.webp`;
}
function nascer(i: Item) {
  if (i.visto || !i.visivel || !(imagens.get(i.cena) instanceof HTMLImageElement)) return; i.visto = true;
  gsap.timeline().to(i.e, { vida: 1, duration: 0.25 }, 0).to(i.e, { nasce: 1, duration: 0.95, ease: "elastic.out(1,0.85)" }, 0).to(i.e, { brilho: 1, duration: 0.9, ease: "power2.inOut" }, 0.15);
}

/** Cartão de vidro líquido preenchido por uma cena 3D. Decorativo: o conteúdo vem por cima, em HTML. */
export function CenaVidro({ cena, cor, luz, larga, estado = "repouso" }: { cena: string; cor: string; luz: number; larga?: boolean; estado?: EstadoCena }) {
  const cv = useRef<HTMLCanvasElement>(null), item = useRef<Item | null>(null);
  const [gl, setGl] = useState(false);
  useEffect(() => {
    const c = cv.current, dono = c?.parentElement?.parentElement; if (!c || !dono || !ligar()) return;
    const calmo = semMovimento(); economia ||= estadoTema.leve();
    const i: Item = { cv: c, cena, cor: corGL(cor), luz, larga: !!larga, e: { zoom: 0, brilho: calmo ? 1 : 0, nasce: calmo ? 1 : 0, vida: calmo ? 1 : 0, mx: 0, my: 0 }, toque: [0, 0, -1], visto: calmo, visivel: false, fase: (itens.size * 1.9) % 7, pronto: () => setGl(true) };
    item.current = i; itens.add(i); carregar(cena); if (itens.size === 1) window.addEventListener("scroll", aoRolar, { passive: true });
    const medir = () => { const S = economia ? 1 : Math.min(1.75, densidade()), w = Math.round(c.clientWidth * S), h = Math.round(c.clientHeight * S); if (w && (c.width !== w || c.height !== h)) { c.width = w; c.height = h; if (i.visivel) pintar(i); } };
    const ro = new ResizeObserver(medir); ro.observe(c); medir();
    const io = new IntersectionObserver(([x]) => { i.visivel = !!x?.isIntersecting; if (i.visivel) { nascer(i); pedir(i); } }, { rootMargin: "60px" }); io.observe(c);
    const local = (ev: PointerEvent) => { const r = c.getBoundingClientRect(), z = r.width / c.clientWidth || 1; return [(ev.clientX - r.left) / z, (ev.clientY - r.top) / z] as const; };
    const baixo = (ev: PointerEvent) => { const [x, y] = local(ev); i.toque = [x, y, 0]; pedir(); };
    const move = (ev: PointerEvent) => { if (ev.pointerType !== "mouse") return; const [x, y] = local(ev); gsap.to(i.e, { mx: x / c.clientWidth - 0.5, my: y / c.clientHeight - 0.5, duration: 0.8, ease: "power2.out", overwrite: "auto" }); pedir(); };
    const sai = () => { gsap.to(i.e, { mx: 0, my: 0, duration: 0.9, ease: "power2.out", overwrite: "auto" }); };
    dono.addEventListener("pointerdown", baixo); dono.addEventListener("pointermove", move); dono.addEventListener("pointerleave", sai);
    return () => { itens.delete(i); item.current = null; gsap.killTweensOf(i.e); ro.disconnect(); io.disconnect(); dono.removeEventListener("pointerdown", baixo); dono.removeEventListener("pointermove", move); dono.removeEventListener("pointerleave", sai); if (!itens.size) window.removeEventListener("scroll", aoRolar); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- cor, luz e largura entram pelo efeito abaixo, sem refazer a cena
  }, [cena]);
  useEffect(() => { const i = item.current; if (!i) return; i.cor = corGL(cor); i.luz = luz; i.larga = !!larga; pedir(i); }, [cor, luz, larga]);
  useEffect(() => { const i = item.current; if (!i) return; gsap.to(i.e, { zoom: estado === "abrindo" ? 0.5 : estado === "repouso" ? 0 : 0.09, duration: semMovimento() ? 0 : estado === "abrindo" ? 0.34 : 0.6, ease: estado === "abrindo" ? "power2.in" : "power3.out", overwrite: "auto" }); pedir(i); }, [estado]);
  return <span className="lm-cena" data-gl={gl ? "" : undefined} style={{ "--cena": `url(/estudo/cenas/${cena}.webp)` } as React.CSSProperties} aria-hidden><canvas ref={cv} /></span>;
}
