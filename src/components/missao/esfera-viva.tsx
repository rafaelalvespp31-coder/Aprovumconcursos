"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { Bands } from "@/components/mentor/skull-orb-fx";
import type { FaseMentor } from "./falar-mentor";

/**
 * Esfera de vidro com superfícies de luz (nuvem de pontos em 3D) em vermelho:
 *  1) fundo: disco escuro translúcido com borda branca fina, franja de Fresnel e halo;
 *  2) lençóis: quatro faixas de vidro que giram e dobram junto à casca (centenas de pontos por linha, formando o hachurado fino);
 *  3) fita central: tira torcida e inclinada que gira, do carmim ao laranja-vermelho, com base branco-quente;
 *  4) malha de pontos esférica por dentro.
 * `uV` (0 a 1) é a energia real da voz do Mentor: ondula e abre as superfícies, acelera o movimento e acende a casca.
 */
const VERT_FUNDO = `attribute vec2 a; varying vec2 p; void main(){ p = a * 1.6; gl_Position = vec4(a, 0.0, 1.0); }`;
const FRAG_FUNDO = `precision highp float;
varying vec2 p; uniform float uT, uV;
void main(){
  float d = length(p), an = atan(p.y, p.x);
  float R = 1.0 + 0.004*sin(an*3.0 + uT*0.8) + uV*0.012*sin(an*7.0 - uT*9.0);
  float x = d/R;
  // borda macia: o vidro some aos poucos em vez de cortar seco
  float inside = 1.0 - smoothstep(0.955, 1.004, x);
  float fres = pow(smoothstep(0.45, 1.0, x), 2.4) * inside;
  float thick = 0.016 + 0.008*(0.5+0.5*sin(an + uT*0.35)) + 0.005*(0.5+0.5*sin(an*2.0 - uT*0.5));
  float vari = 0.62 + 0.38*sin(an + uT*0.3 + 1.0) + uV*0.35;
  float rim = exp(-pow((d-R+0.006)/thick, 2.0)) * vari;
  float rimF = exp(-pow((d-R+0.012)/(thick*3.2), 2.0)) * 0.24;          // aro largo e difuso por trás do fio
  float rim2 = exp(-pow((d-R*0.955)/0.010, 2.0)) * 0.22;
  float bleed = exp(-pow((d-R*0.92)/0.07, 2.0)) * 0.30;                 // luz vermelha da fita vazando para o vidro
  float halo = exp(-max(d-R, 0.0)*5.5) * (1.0-inside) * (0.30 + uV*0.45);
  vec2 L = normalize(vec2(-0.5, 0.85)); vec2 nrm = p/max(d,1e-3);
  float spec = pow(max(dot(nrm, L), 0.0), 8.0) * smoothstep(0.84, 1.0, x) * inside;
  float refr = pow(max(dot(nrm, -L), 0.0), 5.0) * exp(-pow((x-0.9)/0.07, 2.0)) * 0.55;   // refração no lado oposto
  vec3 base = mix(vec3(0.004, 0.0, 0.008), vec3(0.10, 0.008, 0.045), pow(x, 3.0)) * inside;
  vec3 col = base + vec3(0.55, 0.10, 0.18) * fres * 0.34
           + vec3(1.0, 0.86, 0.9) * (rim + rimF + spec*0.6) + vec3(1.0, 0.7, 0.75) * rim2
           + vec3(1.0, 0.12, 0.2) * (bleed + halo) + vec3(1.0, 0.42, 0.4) * refr * inside;
  // o vidro fica mais transparente nas bordas e mostra a arte por trás
  float a0 = (0.985 - 0.55*pow(x, 6.0)) * inside;
  float alpha = clamp(a0 + (rim + rimF)*0.6 + halo*0.8 + bleed*0.5, 0.0, 1.0);
  gl_FragColor = vec4(col, alpha);
}`;

const VERT_PTS = `precision highp float;
attribute vec4 aP; uniform float uT, uV, uPS; varying vec4 vC;
mat3 rx(float a){ float c=cos(a), s=sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
mat3 ry(float a){ float c=cos(a), s=sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
mat3 rz(float a){ float c=cos(a), s=sin(a); return mat3(c,s,0., -s,c,0., 0.,0.,1.); }
void main(){
  float k = aP.z, u = aP.x, v = aP.y, t = uT, V = uV;
  vec3 p, col; float al; float sz = 1.0;
  if (k < 3.5) {
    // lençol: faixa de um círculo máximo, inclinada e girando, com largura e ondas que mudam
    float L = 0.62 + 0.22*sin(t*0.21 + k*1.7);
    float s0 = t*(0.16 + 0.05*k)*(k > 1.5 ? -1.0 : 1.0) + k*1.9;
    float th = s0 + u*L*6.28318;
    float w = 0.26 + 0.16*sin(th + t*0.6 + k*2.0) + 0.06*sin(th*3.0 - t*0.9);
    float ph = v*w;
    vec3 c = vec3(cos(th)*cos(ph), sin(th)*cos(ph), sin(ph));
    float r = 0.95 + 0.035*sin(th*2.0 + t*0.8 + k) + 0.02*sin(th*5.0 - t*1.4)
            + 0.045*sin(v*2.4 + th*1.5 + t*0.5) + V*0.04*sin(th*9.0 - t*10.0 + k) ;
    p = rz(t*0.10*(1.0 + k*0.3) + k*1.3) * rx(1.0 + 0.5*sin(t*0.17 + k*2.0) + k*0.55) * ry(t*0.08 + k) * (c*r);
    float edge = smoothstep(1.0, 0.45, abs(v)) * smoothstep(0.0, 0.14, u) * smoothstep(1.0, 0.86, u);
    al = 0.15*edge*(0.9 + V*0.9);
    col = mix(vec3(1.0, 0.9, 0.92), vec3(1.0, 0.5, 0.56), smoothstep(0.35, 1.0, abs(v))*0.55);
  } else if (k < 5.5) {
    // fita central (k=5: halo suave maior, mesma geometria)
    float glow = k - 4.0;
    float th = u*6.28318;
    float wv = 0.045 + 0.10*(0.5 + 0.5*sin(th*2.0 + t*0.7)) + 0.025*sin(th*3.0 - t*1.1) + V*0.06;
    float rad = 0.43 + v*wv + 0.028*sin(th*3.0 + t*0.9) + 0.016*sin(th*5.0 - t*1.6 + v) + V*0.05*sin(th*7.0 - t*7.0);
    float vert = 0.09*sin(th*2.0 + t*1.1) + 0.06*v*sin(th + t*0.6) + V*0.07*sin(th*6.0 + t*6.0);
    p = rx(0.55 + 0.30*sin(t*0.23)) * rz(t*0.28) * ry(0.30*sin(t*0.19)) * vec3(cos(th)*rad, sin(th)*rad, vert);
    float bot = smoothstep(-0.02, -0.40, p.y);
    float m = (v + 1.0)*0.5;
    vec3 cEdge = vec3(1.0, 0.30, 0.18), cMid = vec3(1.0, 0.04, 0.16), cIn = vec3(0.72, 0.0, 0.30);
    vec3 c = m > 0.5 ? mix(cMid, cEdge, (m - 0.5)*2.0) : mix(cIn, cMid, m*2.0);
    c = mix(c, vec3(0.9, 0.04, 0.5), 0.28*(0.5 + 0.5*sin(th + t*0.3)));
    col = mix(c, vec3(1.0, 0.93, 0.9), bot*bot*bot);
    al = (0.30 + 0.45*bot*bot)*(0.85 + V*0.9)*(1.0 - 0.4*abs(v));
    sz = 1.5;
    if (glow > 0.5) { al = 0.05*(0.85 + V*1.2)*(1.0 + bot); sz = 9.0; }
  } else {
    // malha de pontos esférica (k=6)
    float th = u*6.28318, ph = v*1.5708;
    p = ry(t*0.22) * rx(0.4) * (vec3(cos(th)*cos(ph), sin(th)*cos(ph), sin(ph))*0.46);
    col = vec3(0.9, 0.05, 0.2); al = 0.11 + V*0.1; sz = 0.8;
  }
  float pers = 1.0/(1.0 - 0.10*p.z);
  gl_Position = vec4(p.xy*pers/1.6, 0.0, 1.0);
  gl_PointSize = uPS*sz*(1.0 + 0.35*p.z);
  vC = vec4(col, al*(0.62 + 0.38*smoothstep(-1.0, 0.8, p.z)));
}`;
const FRAG_PTS = `precision mediump float;
varying vec4 vC;
void main(){ float r = length(gl_PointCoord - 0.5)*2.0; float a = smoothstep(1.0, 0.1, r); gl_FragColor = vec4(vC.rgb*vC.a*a, 0.0); }`;

/** Pontos de cada superfície: (u, v, tipo, acaso). */
function gerarPontos(): Float32Array {
  const arr: number[] = [];
  const grade = (nu: number, nv: number, tipo: number) => {
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) arr.push((i + ((j * 0.37) % 1)) / nu, nv === 1 ? 0 : (j / (nv - 1)) * 2 - 1, tipo, 0);
  };
  for (let k = 0; k < 4; k++) grade(300, 24, k);
  grade(420, 36, 4);
  grade(150, 6, 5);
  grade(80, 40, 6);
  return new Float32Array(arr);
}

/** Esfera viva sobre a arte do Mentor. Se o WebGL não abrir, avisa para o CSS assumir a esfera simples. */
export function EsferaViva({ fonte, fase, aoFalha }: { fonte: RefObject<(() => Bands) | null>; fase: FaseMentor; aoFalha: () => void }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const faseRef = useRef(fase);
  useEffect(() => { faseRef.current = fase; }, [fase]);

  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const gl = (cv.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: true }) ?? cv.getContext("experimental-webgl", { premultipliedAlpha: true, alpha: true })) as WebGLRenderingContext | null;
    if (!gl) { aoFalha(); return; }
    const sh = (tipo: number, src: string) => { const s = gl.createShader(tipo)!; gl.shaderSource(s, src); gl.compileShader(s); if (gl.getShaderParameter(s, gl.COMPILE_STATUS)) return s; if (process.env.NODE_ENV !== "production") console.warn("[esfera] shader:", gl.getShaderInfoLog(s)); return null; };
    const prog = (v: string, f: string) => {
      const vs = sh(gl.VERTEX_SHADER, v), fs = sh(gl.FRAGMENT_SHADER, f); if (!vs || !fs) return null;
      const p = gl.createProgram()!; gl.attachShader(p, vs); gl.attachShader(p, fs); gl.linkProgram(p);
      return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
    };
    const pF = prog(VERT_FUNDO, FRAG_FUNDO), pP = prog(VERT_PTS, FRAG_PTS);
    if (!pF || !pP) { aoFalha(); return; }
    const quad = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const dados = gerarPontos(); const nPts = dados.length / 4;
    const pts = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, pts); gl.bufferData(gl.ARRAY_BUFFER, dados, gl.STATIC_DRAW);
    const uF = { t: gl.getUniformLocation(pF, "uT"), v: gl.getUniformLocation(pF, "uV") };
    const uP = { t: gl.getUniformLocation(pP, "uT"), v: gl.getUniformLocation(pP, "uV"), ps: gl.getUniformLocation(pP, "uPS") };
    const aF = gl.getAttribLocation(pF, "a"), aP = gl.getAttribLocation(pP, "aP");
    gl.enable(gl.BLEND);

    const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, visivel = true, voz = 0, ultimo = performance.now(), tempo = 4.0, perdido = false;
    const medir = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(cv.clientWidth * dpr));
      if (cv.width !== w) { cv.width = w; cv.height = w; }
      gl.viewport(0, 0, cv.width, cv.height);
    };
    medir();
    const ro = new ResizeObserver(medir); ro.observe(cv);
    const io = new IntersectionObserver(([e]) => { visivel = !!e?.isIntersecting; }); io.observe(cv);
    const perda = (e: Event) => { e.preventDefault(); perdido = true; aoFalha(); };
    cv.addEventListener("webglcontextlost", perda);

    const quadro = (agora: number) => {
      raf = requestAnimationFrame(quadro);
      if (!visivel || document.hidden || perdido) return;
      const dt = Math.min(0.05, (agora - ultimo) / 1000); ultimo = agora;
      const f = faseRef.current;
      const b = fonte.current?.();
      // só a voz do Mentor abre a esfera; ouvir e processar deixam só mais viva
      const alvo = f === "respondendo" ? Math.min(1, Math.max(0.3, (b?.me ?? b?.vol ?? 0) * 1.9)) : f === "escutando" ? 0.12 : f === "processando" ? 0.22 : 0;
      voz += (alvo - voz) * (1 - Math.exp(-dt * (alvo > voz ? 18 : 6)));
      tempo += dt * (1 + voz * 1.5);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      // 1) fundo de vidro
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(pF); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(aF); gl.vertexAttribPointer(aF, 2, gl.FLOAT, false, 0, 0);
      gl.uniform1f(uF.t, tempo); gl.uniform1f(uF.v, voz);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disableVertexAttribArray(aF);
      // 2) superfícies de pontos (soma de luz)
      gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
      gl.useProgram(pP); gl.bindBuffer(gl.ARRAY_BUFFER, pts); gl.enableVertexAttribArray(aP); gl.vertexAttribPointer(aP, 4, gl.FLOAT, false, 0, 0);
      gl.uniform1f(uP.t, tempo); gl.uniform1f(uP.v, voz); gl.uniform1f(uP.ps, Math.max(1.2, cv.width / 330));
      gl.drawArrays(gl.POINTS, 0, nPts); gl.disableVertexAttribArray(aP);
    };
    if (reduzir) { quadro(performance.now()); cancelAnimationFrame(raf); } else raf = requestAnimationFrame(quadro);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); cv.removeEventListener("webglcontextlost", perda); };
  }, [fonte, aoFalha]);

  return <canvas ref={ref} className="hm-esfera-gl" aria-hidden />;
}
