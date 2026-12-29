"use client";

import { useEffect, useRef } from "react";
import { corGL, ligar, programa, semMovimento, TELA, type Prog } from "@/components/meu-estudo/laminas/motor";
import { FOCAL, RECORTE } from "./base-viva";
import "./fundo-arte.css";

/**
 * Fundo de página com arte 3D própria. Cada arte é uma imagem de porcelana com luz vermelha e um mapa de profundidade: o shader separa a
 * luz do resto, então a mesma imagem serve ao tema claro, ao escuro e à cor de cada pasta. Ao rolar, a câmera entra na cena: o que está
 * perto se abre mais do que o que está longe. Arte solta (`solto`): não há câmera; a cena rola com a página, presa ao elemento do centro. Só redesenha ao rolar, trocar o tema ou haver voz.
 */
const FRAG = `#version 300 es
precision highp float; uniform vec2 uTela, uAlvo, uFuga; uniform float uAsp, uEntra, uEscuro, uVoz, uVida, uPreto, uGanho; uniform vec3 uCor; uniform sampler2D uArte, uProf; out vec4 o;
float gr(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056,.00583715)))); }
void main(){
  vec2 p = vec2(gl_FragCoord.x, uTela.y - gl_FragCoord.y)/uTela; float ac = uTela.x/uTela.y;
  // cobre a tela com o ponto de fuga da arte sobre o ponto pedido da página
  vec2 e = ac > uAsp ? vec2(1., uAsp/ac) : vec2(ac/uAsp, 1.); vec2 a = clamp(uAlvo, .02, .98), f = clamp(uFuga, .02, .98);
  float k = min(1., min(min(f.x/(a.x*e.x), (1. - f.x)/((1. - a.x)*e.x)), min(f.y/(a.y*e.y), (1. - f.y)/((1. - a.y)*e.y)))); e *= mix(k, 1., uPreto); // estúdio liso: a parede continua além da imagem
  vec2 b = f + (p - a)*e, w = b;
  for (int i = 0; i < 4; i++) { float z = texture(uProf, w).r; w = f + (b - f)/(1. + uEntra*z); }
  vec3 v = texture(uArte, clamp(w, .001, .999)).rgb; float z = texture(uProf, w).r;
  float n = min(v.g, v.b), r = max(v.r - n, 0.);
  // claro: porcelana, sem descer a ponto de atrapalhar a leitura. escuro: a mesma sala com as luzes apagadas
  float cl = mix(mix(.60, 1.0, smoothstep(.34, .97, n)), n*1.04*smoothstep(.10, .80, n), uPreto), es = .034 + .20*pow(smoothstep(.25, .98, n), 2.2)*(.35 + .65*z);
  vec3 base = mix(vec3(cl, cl, cl + .006), vec3(es, es, es*1.12)*uGanho, uEscuro);
  r = mix(max(r - .105, 0.)*1.16, r, uEscuro); // no claro, a luz fica nas linhas; o rosado espalhado sai
  float luz = r*(1. + uVoz*.9); vec3 c = mix(mix(base, uCor*mix(base*1.05, vec3(1.02), uPreto), clamp(luz*1.55, 0., .92)), base + uCor*luz*1.45 + vec3(.9)*pow(luz, 3.)*.5, uEscuro);
  // véu: um pouco mais calmo no meio, onde ficam os textos
  c = mix(c, mix(vec3(.955,.956,.964), vec3(.045,.045,.053), uEscuro), .13);
  c += (gr(gl_FragCoord.xy) - .5)/170.; o = vec4(mix(mix(vec3(.93), vec3(.05), uEscuro), c, uVida), 1.);
}`;

const ARTES: Record<string, { par?: boolean; fuga: [number, number]; preto?: number; ganho?: number; solto?: boolean }> = { perfil: { par: true, fuga: [0.5, 0.41], preto: 1, solto: true }, inicio: { par: true, fuga: [0.5, 0.5] }, estudo: { par: true, fuga: [0.5, 0.47] }, estudio: { par: true, fuga: [0.5, 0.594], preto: 1, solto: true }, sala: { par: true, fuga: [0.5, 0.594], preto: 1, solto: true }, patio: { par: true, fuga: [0.5, 0.78], preto: 1, solto: true }, caneta: { par: true, fuga: [0.5, 0.42], preto: 1, ganho: 2.1, solto: true } };
type Pecas = { p: Prog | null; tex: Map<string, WebGLTexture> };
const pecas = new WeakMap<WebGL2RenderingContext, Pecas>();
const baixar = (src: string) => new Promise<HTMLImageElement>((ok, ruim) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ruim; i.src = src; });

interface Props {
  /** nome da arte em public/fundos: "inicio", "estudo" ou o ícone da matéria */
  arte: string;
  cor?: string;
  /** seletor do elemento que fica sobre o ponto de fuga (a esfera, no início) */
  centro?: string;
  voz?: React.RefObject<number>;
  falando?: boolean;
  /** avisa a cada quadro desenhado (os cartões de vidro acompanham) */
  aoDesenhar?: () => void;
  /** peça viva encaixada na arte "estudio" (a base da esfera): recebe a posição por --bx, --by e --bw */
  children?: React.ReactNode;
}

export function FundoArte({ arte, cor = "#ea0d06", centro, voz, falando = false, aoDesenhar, children }: Props) {
  const cv = useRef<HTMLCanvasElement>(null), pedirRef = useRef<() => void>(() => {});
  const vivo = useRef({ falando, aoDesenhar });
  useEffect(() => { vivo.current = { falando, aoDesenhar }; pedirRef.current(); });
  useEffect(() => {
    const c = cv.current; if (!c || !ligar()) return;
    const info = ARTES[arte] ?? { fuga: [0.5, 0.42] as [number, number], preto: 0, ganho: 1, solto: false }, calmo = !!info.solto || semMovimento() || document.documentElement.hasAttribute("data-leve"), rgb = corGL(cor);
    let raf = 0, morto = false, atual = calmo ? 0 : window.scrollY, nv = 0, alvo: [number, number] = [0.5, 0.42], nome = "", imgs: [HTMLImageElement, HTMLImageElement] | null = null, vida = 0;
    const textura = (gl: WebGL2RenderingContext, g: Pecas, id: string, im: HTMLImageElement) => {
      let t = g.tex.get(id);
      if (!t) { t = gl.createTexture()!; g.tex.set(id, t); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }
      return t;
    };
    const pintar = () => {
      const m = ligar(), ctx = c.getContext("2d", { alpha: false }), w = c.width, h = c.height; if (!m || !ctx || !w || !imgs) return;
      const { gl } = m; let g = pecas.get(gl); if (!g) { g = { p: programa(gl, TELA, FRAG), tex: new Map() }; pecas.set(gl, g); } if (!g.p) return;
      if (m.cv.width < w || m.cv.height < h) { m.cv.width = Math.max(m.cv.width, w); m.cv.height = Math.max(m.cv.height, h); }
      const u = g.p.u; gl.activeTexture(gl.TEXTURE1); const tz = textura(gl, g, `${nome}-z`, imgs[1]); gl.bindTexture(gl.TEXTURE_2D, tz); gl.activeTexture(gl.TEXTURE0); const ta = textura(gl, g, nome, imgs[0]); gl.bindTexture(gl.TEXTURE_2D, ta);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.useProgram(g.p.p); gl.uniform1i(u("uArte"), 0); gl.uniform1i(u("uProf"), 1);
      gl.uniform2f(u("uTela"), w, h); gl.uniform2f(u("uAlvo"), ...alvo); gl.uniform2f(u("uFuga"), ...info.fuga); gl.uniform1f(u("uAsp"), imgs[0].naturalWidth / imgs[0].naturalHeight);
      gl.uniform1f(u("uEntra"), 0.9 * (1 - Math.exp(-Math.max(0, atual) / 1500))); gl.uniform1f(u("uEscuro"), document.documentElement.dataset.tema === "escuro" ? 1 : 0); gl.uniform1f(u("uVoz"), nv); gl.uniform1f(u("uVida"), vida); gl.uniform1f(u("uPreto"), info.preto ?? 0); gl.uniform1f(u("uGanho"), info.ganho ?? 1); gl.uniform3f(u("uCor"), ...rgb);
      gl.drawArrays(gl.TRIANGLES, 0, 3); ctx.drawImage(m.cv, 0, m.cv.height - h, w, h, 0, 0, w, h); c.dataset.gl = ""; vivo.current.aoDesenhar?.();
    };
    const quadro = () => {
      raf = 0; if (morto) return; const y = calmo ? 0 : window.scrollY; atual += (y - atual) * 0.16; if (Math.abs(y - atual) < 0.6) atual = y;
      const v = voz?.current ?? 0; nv += (v - nv) * 0.3; if (imgs) vida = calmo ? 1 : Math.min(1, vida + 0.07); pintar();
      if (atual !== y || vivo.current.falando || nv > 0.01 || (imgs && vida < 1)) raf = requestAnimationFrame(quadro);
    };
    const pedir = () => { raf ||= requestAnimationFrame(quadro); }; pedirRef.current = pedir;
    const medir = () => {
      // a arte é macia: 1,25× no celular e 1× no computador já saem nítidos, e o quadro fica leve
      const S = c.clientWidth > 900 ? 1 : Math.min(1.25, window.devicePixelRatio || 1), w = Math.round(c.clientWidth * S), h = Math.round(c.clientHeight * S); if (!w) return;
      const e = centro ? document.querySelector(centro) : null, r = c.getBoundingClientRect(), z = r.width / (c.clientWidth || 1) || 1; if (e && r.width) { const q = e.getBoundingClientRect(); alvo = [(q.left + q.width / 2 - r.left) / r.width, (q.top + (info.solto ? -r.top : window.scrollY) + q.height / 2) / r.height]; }
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      if (arte === "estudio" && c.parentElement) { // onde o recorte da base cai na tela: o mesmo enquadramento do shader, em px da página
        const v = w <= h, A = v ? [760, 1560, FOCAL.m] as const : [1500, 950, FOCAL.d] as const, asp = A[0] / A[1], ac = w / h, e = ac > asp ? [1, asp / ac] as const : [ac / asp, 1] as const, k = A[2] / FOCAL.m;
        const px = (X: number, Y: number) => [((((X - 380) * k + A[0] / 2) / A[0] - info.fuga[0]) / e[0] + alvo[0]) * r.width / z, ((((Y - 780) * k + A[1] / 2) / A[1] - info.fuga[1]) / e[1] + alvo[1]) * r.height / z] as const, a = px(RECORTE.x, RECORTE.y), b = px(RECORTE.x + RECORTE.w, RECORTE.y + RECORTE.h), st = c.parentElement.style;
        st.setProperty("--bx", `${a[0]}px`); st.setProperty("--by", `${a[1]}px`); st.setProperty("--bw", `${b[0] - a[0]}px`);
      }
      const novo = info.par ? `${arte}-${w > h ? "d" : "m"}` : arte;
      if (novo !== nome) { nome = novo; void Promise.all([baixar(`/fundos/${novo}.webp`), baixar(`/fundos/${novo}-z.webp`)]).then((p) => { if (!morto && nome === novo) { imgs = p; pedir(); } }, () => {}); }
      if (imgs) { cancelAnimationFrame(raf); raf = 0; quadro(); }
    };
    const ro = new ResizeObserver(medir); ro.observe(c); if (centro) { const e = document.querySelector(centro); if (e) ro.observe(e); } medir();
    const mo = new MutationObserver(pedir); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema"] });
    const rolar = () => { if (!calmo) pedir(); else vivo.current.aoDesenhar?.(); }; window.addEventListener("scroll", rolar, { passive: true });
    return () => {
      morto = true; cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect(); window.removeEventListener("scroll", rolar);
      const m = ligar(), g = m && pecas.get(m.gl); if (m && g) { g.tex.forEach((t) => m.gl.deleteTexture(t)); g.tex.clear(); } // só a arte da página aberta ocupa memória de vídeo
    };
  }, [arte, cor, centro, voz]);
  const par = ARTES[arte]?.par, solto = ARTES[arte]?.solto;
  return <div className="fundo-arte" data-solto={solto ? "" : undefined} style={{ "--arte-m": `url(/fundos/${arte}${par ? "-m" : ""}.webp)`, "--arte-d": `url(/fundos/${arte}${par ? "-d" : ""}.webp)` } as React.CSSProperties} aria-hidden="true"><canvas ref={cv} />{children}</div>;
}
