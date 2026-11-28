"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { Bands } from "@/components/mentor/skull-orb-fx";
import type { FaseMentor } from "./falar-mentor";

const VERT = `attribute vec2 a; varying vec2 p; void main(){ p = a * 1.6; gl_Position = vec4(a, 0.0, 1.0); }`;

/**
 * Esfera de vidro com a fita de luz girando por dentro (vermelho). Tudo no shader: casca com franja de Fresnel e reflexo,
 * lençóis translúcidos perto da borda, fita turbulenta com núcleo branco-quente, malha de pontos e a marca A no centro.
 * `uVoz` (0 a 1) é a energia real da voz do Mentor: abre a fita, acelera a turbulência e faz a casca vibrar.
 */
const FRAG = `precision highp float;
varying vec2 p;
uniform float uT, uVoz, uOuve;
uniform sampler2D uA;
float h(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 q){ vec2 i = floor(q), f = fract(q); f = f*f*(3.0-2.0*f);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 q){ float s = 0.0, a = 0.5; for(int i=0;i<4;i++){ s += a*n(q); q = q*2.03 + 7.1; a *= 0.5; } return s; }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c,-s,s,c); }
void main(){
  float v = uVoz;
  float d = length(p), a = atan(p.y, p.x);
  float t = uT;
  // casca: borda que ondula e vibra com a voz
  float wob = 0.010*sin(3.0*a + t*1.1) + 0.008*sin(5.0*a - t*1.7) + v*0.03*(fbm(vec2(a*2.0, t*2.5)) - 0.5);
  float R = 1.0 + wob;
  float inside = 1.0 - smoothstep(R-0.012, R+0.004, d);
  float rim = exp(-pow((d-R)/0.016, 2.0));
  float fres = pow(smoothstep(0.4, 1.0, d/R), 2.4) * inside;
  // reflexo de vidro no alto à esquerda e luz de recorte embaixo à direita
  vec2 L = normalize(vec2(-0.55, 0.8));
  float spec = pow(max(dot(p/max(d,1e-3), L), 0.0), 7.0) * smoothstep(0.82, 1.0, d/R) * inside;
  float spec2 = pow(max(dot(p/max(d,1e-3), -L), 0.0), 10.0) * smoothstep(0.88, 1.0, d/R) * inside;
  // lençóis translúcidos (dobras de vidro) junto à borda
  vec2 sp = vec2(a*1.3 + t*0.12, d*3.2 - t*0.05);
  float sh = smoothstep(0.55, 0.9, fbm(sp*vec2(1.0, 1.4) + fbm(sp+3.0)*1.6)) * smoothstep(0.55, 0.97, d/R) * inside;
  // fita de luz: anel inclinado que gira, deformado por ruído (mais caótico com a voz)
  vec2 q = rot(t*0.16) * p;
  q.y *= 0.82 + 0.18*sin(t*0.31);
  float qa = atan(q.y, q.x), qd = length(q);
  float spd = 0.55 + v*2.2;
  float rib = 0.0, core = 0.0;
  for(int i=0;i<3;i++){
    float fi = float(i);
    float ph = t*spd*(0.35+fi*0.18) + fi*2.4;
    float off = (fbm(vec2(cos(qa+ph*0.5)*1.1 + 3.0*fi, sin(qa+ph*0.5)*1.1 + ph*0.35)) - 0.5) * (0.34 + v*0.34)
              + 0.05*sin(qa*3.0 + ph) + 0.03*sin(qa*5.0 - ph*1.3);
    float rad = 0.42 + 0.035*fi - v*0.05 + off;
    float w = 0.040 + 0.070*(0.5 + 0.5*sin(qa*2.0 + ph*1.2 + fi*2.1)) + v*0.04;
    float x = (qd - rad)/w;
    float k = exp(-x*x) * (0.55 + 0.45*sin(qa*3.0 - ph*1.6 + fi));
    rib += max(k, 0.0) * (0.6 - fi*0.14);
    core += exp(-x*x*9.0) * (0.55 + 0.45*sin(qa*2.0 + ph)) * (0.8 - fi*0.2);
  }
  // malha de pontos dentro da fita
  vec2 g = fract(rot(0.3)*p*46.0) - 0.5;
  float dots = smoothstep(0.2, 0.05, length(g)) * smoothstep(0.58, 0.18, d) * (0.18 + 0.4*fbm(p*5.0 + t*0.3));
  // ondas de voz que saem do centro
  float rip = (0.5 + 0.5*sin(d*20.0 - t*(3.0 + v*8.0))) * v * smoothstep(0.9, 0.2, d) * 0.10;
  // marca A no centro, acesa pela fita
  vec2 au = p/0.34 + 0.5;
  float A = (au.x>0.0 && au.x<1.0 && au.y>0.0 && au.y<1.0) ? texture2D(uA, vec2(au.x, 1.0-au.y)).a : 0.0;
  float pulse = 0.55 + 0.25*sin(t*1.6) + v*0.9;

  vec3 red = vec3(1.0, 0.10, 0.16), deep = vec3(0.45, 0.0, 0.05), hot = vec3(1.0, 0.82, 0.78);
  vec3 col = vec3(0.0);
  float body = inside * (0.90 + 0.06*fbm(p*3.0));
  col += deep * 0.10 * inside + deep * 0.5 * pow(d, 2.0) * inside;       // fundo escuro com borda mais rubra
  col += red * dots * 0.9;
  col += red * rib * (0.9 + v) + hot * core * (0.85 + v*0.6);
  col += red * rip;
  col += (red*0.7 + hot*0.3) * A * pulse;
  col += (red*0.55 + hot*0.45) * (fres*0.55 + sh*0.45);
  col += hot * rim * (1.0 + v*0.7) + red * rim * 0.6;
  col += hot * (spec*0.9 + spec2*0.35);
  // brilho externo
  float halo = exp(-max(d-R, 0.0)*7.0) * (1.0 - inside) * (0.22 + v*0.5);
  col += red * halo;
  float alpha = clamp(body + halo*0.9 + rim, 0.0, 1.0);
  gl_FragColor = vec4(col, alpha);
}`;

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
    const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
    const prog = gl.createProgram()!;
    if (!vs || !fs) { aoFalha(); return; }
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { aoFalha(); return; }
    gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "a"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    // textura da marca A (desenhada em canvas 2D)
    const ac = document.createElement("canvas"); ac.width = ac.height = 256;
    const c = ac.getContext("2d")!;
    c.lineCap = "round"; c.lineJoin = "round"; c.strokeStyle = "#fff"; c.lineWidth = 30;
    c.beginPath(); c.moveTo(46, 220); c.lineTo(128, 36); c.lineTo(210, 220); c.stroke();
    c.lineWidth = 24; c.beginPath(); c.moveTo(90, 160); c.lineTo(176, 160); c.stroke();
    c.lineWidth = 12; c.beginPath(); c.moveTo(128, 36); c.lineTo(128, 108); c.stroke();
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ac);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(gl.getUniformLocation(prog, "uA"), 0);
    const uT = gl.getUniformLocation(prog, "uT"), uVoz = gl.getUniformLocation(prog, "uVoz"), uOuve = gl.getUniformLocation(prog, "uOuve");
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, visivel = true, voz = 0, ouve = 0, ultimo = performance.now(), tempo = 3.2, perdido = false;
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
      // só a voz do Mentor mexe forte na esfera; ouvir e processar deixam a fita mais viva, sem abrir
      const alvo = f === "respondendo" ? Math.min(1, Math.max(0.28, (b?.me ?? b?.vol ?? 0) * 1.9)) : f === "escutando" ? 0.12 : f === "processando" ? 0.2 : 0;
      voz += (alvo - voz) * (1 - Math.exp(-dt * (alvo > voz ? 18 : 6)));
      ouve += ((f === "escutando" ? 1 : 0) - ouve) * (1 - Math.exp(-dt * 5));
      tempo += dt * (1 + voz * 1.4);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uT, tempo); gl.uniform1f(uVoz, voz); gl.uniform1f(uOuve, ouve);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    if (reduzir) { quadro(performance.now()); cancelAnimationFrame(raf); } else raf = requestAnimationFrame(quadro);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); cv.removeEventListener("webglcontextlost", perda); };
  }, [fonte, aoFalha]);

  return <canvas ref={ref} className="hm-esfera-gl" aria-hidden />;
}
