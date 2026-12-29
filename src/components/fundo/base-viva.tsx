"use client";

import { useEffect, useRef } from "react";
import { corGL, ligar, programa, semMovimento, TELA, type Prog } from "@/components/meu-estudo/laminas/motor";

/**
 * A base da esfera em movimento. São 8 quadros renderizados com luz física de um passo da roda de lâminas; como a roda tem 22 lâminas
 * iguais, um passo repetido é uma volta sem fim. Entre um quadro e outro o shader gira os pontos sobre o plano da roda (a câmera é
 * nivelada, então a conta é exata), e o movimento fica contínuo em qualquer velocidade. A imagem parada por baixo é a do FundoArte.
 */
const QUADROS = 8, PASSO = (2 * Math.PI) / 22 / QUADROS;
/** O recorte dos quadros na arte vertical (760 x 1560), e a distância focal dela em px. */
export const RECORTE = { x: 0, y: 975, w: 760, h: 367 } as const;
export const FOCAL = { m: 1140.1, d: 899.6 } as const;
export interface Vida { gira: number; brilho: number; som: number }

const FRAG = `#version 300 es
precision highp float; uniform vec2 uTela; uniform float uF, uEscuro, uLuz, uVida; uniform vec3 uCor; uniform sampler2D uA, uB; out vec4 o;
float gr(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056,.00583715)))); }
const vec4 REC = vec4(${RECORTE.x}., ${RECORTE.y}., ${RECORTE.w}., ${RECORTE.h}.); const float F = ${FOCAL.m}, ALT = 2.2 - .175, D = 6.9;
vec2 gira(vec2 px, float a, float anel){ float dp = F*ALT/max(px.y - 780., 1.); vec2 c = vec2((px.x - 380.)*dp/F, dp - D); float s = sin(a), k = cos(a); vec2 r = mat2(k, s, -s, k)*c; dp = r.y + D; return mix(px, vec2(380. + F*r.x/dp, 780. + F*ALT/dp), anel); }
vec3 ler(sampler2D t, vec2 px){ return texture(t, clamp((px - REC.xy)/REC.zw, .001, .999)).rgb; }
void main(){
  vec2 u = vec2(gl_FragCoord.x, uTela.y - gl_FragCoord.y)/uTela, px = REC.xy + u*REC.zw; float dp = F*ALT/max(px.y - 780., 1.), R = length(vec2((px.x - 380.)*dp/F, dp - D)), anel = smoothstep(1.015, 1.05, R)*smoothstep(1.79, 1.755, R);
  vec3 v = mix(ler(uA, gira(px, uF*${PASSO.toFixed(6)}, anel)), ler(uB, gira(px, (uF - 1.)*${PASSO.toFixed(6)}, anel)), smoothstep(.0, 1., uF));
  // a mesma leitura de cor do FundoArte, para casar com a parede nos dois temas
  float n = min(v.g, v.b), r = max(v.r - n, 0.), cl = n*1.04*smoothstep(.10, .80, n), es = .034 + .20*pow(smoothstep(.25, .98, n), 2.2)*.72; vec3 base = mix(vec3(cl, cl, cl + .006), vec3(es, es, es*1.12), uEscuro);
  float luz = r*uLuz; vec3 c = mix(mix(base, uCor, clamp(luz*1.55, 0., .92)), base + uCor*luz*1.45 + vec3(.9)*pow(luz, 3.)*.5, uEscuro); c += vec3(1., .45, .3)*pow(max(luz - .55, 0.), 2.)*.8;
  c = mix(c, mix(vec3(.955,.956,.964), vec3(.045,.045,.053), uEscuro), .13); c += (gr(gl_FragCoord.xy) - .5)/170.;
  vec2 b = smoothstep(vec2(0.), vec2(.012, .05), u)*smoothstep(vec2(0.), vec2(.012, .05), 1. - u); float al = b.x*b.y*uVida; o = vec4(c*al, al);
}`;
type Pecas = { p: Prog | null; a: WebGLTexture; b: WebGLTexture; qa: number; qb: number };
const pecas = new WeakMap<WebGL2RenderingContext, Pecas>();

export function BaseViva({ vida, parada = false, cor = "#ea0d06" }: { vida: () => Vida | null; /** coberta por outra tela */ parada?: boolean; cor?: string }) {
  const cv = useRef<HTMLCanvasElement>(null), props = useRef({ vida, parada }), acorda = useRef(() => {});
  useEffect(() => { props.current = { vida, parada }; acorda.current(); });
  useEffect(() => {
    const c = cv.current, html = document.documentElement; if (!c || !ligar() || semMovimento() || html.hasAttribute("data-leve")) return;
    const conexao = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection; if (conexao?.saveData) return;
    const imgs: HTMLImageElement[] = [], rgb = corGL(cor); let raf = 0, morto = false, visto = true, fase = 0, vel = 0.5, luz = 1, surge = 0, ant = 0, prox = 0, rolou = 0;
    const ctx = c.getContext("2d")!;
    const pintar = () => {
      const m = ligar(); if (!m) return; const { gl } = m; let g = pecas.get(gl);
      if (!g) { const nova = () => { const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; }; g = { p: programa(gl, TELA, FRAG), a: nova(), b: nova(), qa: -1, qb: -1 }; pecas.set(gl, g); }
      if (!g.p) return; const w = c.width, h = c.height, i = Math.floor(fase) % QUADROS, j = (i + 1) % QUADROS; if (m.cv.width < w || m.cv.height < h) { m.cv.width = Math.max(m.cv.width, w); m.cv.height = Math.max(m.cv.height, h); }
      if (g.qb === i) { [g.a, g.b, g.qa, g.qb] = [g.b, g.a, g.qb, g.qa]; }
      const por = (t: WebGLTexture, q: number) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, imgs[q]!); };
      gl.activeTexture(gl.TEXTURE0); if (g.qa !== i) { por(g.a, i); g.qa = i; } if (g.qb !== j) { por(g.b, j); g.qb = j; }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.useProgram(g.p.p); const u = g.p.u;
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, g.b); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, g.a); gl.uniform1i(u("uA"), 0); gl.uniform1i(u("uB"), 1);
      gl.uniform2f(u("uTela"), w, h); gl.uniform1f(u("uF"), fase - Math.floor(fase)); gl.uniform1f(u("uEscuro"), html.dataset.tema === "escuro" ? 1 : 0); gl.uniform1f(u("uLuz"), luz); gl.uniform1f(u("uVida"), surge); gl.uniform3f(u("uCor"), ...rgb);
      gl.drawArrays(gl.TRIANGLES, 0, 3); ctx.clearRect(0, 0, w, h); ctx.drawImage(m.cv, 0, m.cv.height - h, w, h, 0, 0, w, h);
    };
    const laco = (t: number) => {
      raf = 0; if (morto || !visto || document.hidden || props.current.parada || !imgs.length) return; raf = requestAnimationFrame(laco); if (t < rolou) return; const v = props.current.vida();
      const alvo = 1.3 + (v ? v.gira * 26 + v.som * 16 : 0); if (alvo < 3 && vel < 3.4 && t < prox) return; prox = t + 30; // devagar, 30 quadros por segundo bastam
      const dt = Math.min(0.06, Math.max(0, ant ? (t - ant) / 1000 : 0.016)); ant = t; vel += (alvo - vel) * (1 - Math.exp(-dt * 3)); luz += ((v ? 0.62 + v.brilho * 0.8 + v.som * 1.1 : 1) - luz) * (1 - Math.exp(-dt * 6)); surge = Math.min(1, surge + dt * 1.6); fase = (fase + vel * dt) % QUADROS; pintar();
    };
    const pedir = () => { if (!raf && !morto) { ant = 0; raf = requestAnimationFrame(laco); } }; acorda.current = pedir;
    const rolar = () => { rolou = performance.now() + 120; }; window.addEventListener("scroll", rolar, { passive: true }); // a rolagem tem prioridade
    const medir = () => { const S = Math.min(2, window.devicePixelRatio || 1), w = Math.min(1100, Math.round(c.clientWidth * S)); if (w) { c.width = w; c.height = Math.round((w * RECORTE.h) / RECORTE.w); pedir(); } };
    // os quadros chegam depois que a página já abriu
    const t = setTimeout(() => void Promise.all([...Array(QUADROS)].map((_, i) => { const im = new Image(); im.src = `/fundos/base/${String(i).padStart(2, "0")}.webp`; return im.decode().then(() => im); })).then((l) => { if (!morto) { imgs.push(...l); medir(); } }, () => {}), 900);
    const ro = new ResizeObserver(medir); ro.observe(c); const io = new IntersectionObserver((e) => { visto = e[e.length - 1]!.isIntersecting; if (visto) pedir(); }); io.observe(c); document.addEventListener("visibilitychange", pedir);
    const mo = new MutationObserver(() => { if (html.hasAttribute("data-leve")) { morto = true; ctx.clearRect(0, 0, c.width, c.height); } }); mo.observe(html, { attributes: true, attributeFilter: ["data-leve"] });
    return () => { morto = true; clearTimeout(t); cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); mo.disconnect(); window.removeEventListener("scroll", rolar); document.removeEventListener("visibilitychange", pedir); const m = ligar(), g = m && pecas.get(m.gl); if (m && g) { m.gl.deleteTexture(g.a); m.gl.deleteTexture(g.b); pecas.delete(m.gl); } };
  }, [cor]);
  return <canvas ref={cv} className="base-viva" aria-hidden="true" />;
}
