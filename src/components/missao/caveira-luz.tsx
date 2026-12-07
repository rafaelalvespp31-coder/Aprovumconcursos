"use client";

import { useEffect, useRef } from "react";

/**
 * Luz 3D da Caveira Operacional (Three.js): um feixe volumétrico sai da lanterna do capacete e varre o card do Mentor como se procurasse
 * algo — pára, vasculha, muda de alvo. Dentro do card o feixe vira luz branca com uma mancha quente no alvo e acende a borda; fora dele
 * é uma neblina vermelha translúcida. Um único quad com shader cobre a seção do hero (canvas transparente, sem interferir nos cliques).
 * Respeita prefers-reduced-motion (quadro fixo), pausa fora da tela, com a aba oculta e enquanto o Mentor fala (modo voz).
 */
const VERT = "void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }";
const FRAG = /* glsl */ `
precision highp float;
uniform vec2 uRes; uniform float uDpr, uTime, uInt, uSpread, uR;
uniform vec2 uO, uT; uniform vec4 uCard;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float sdr(vec2 p, vec2 c, vec2 hs, float r){ vec2 q = abs(p - c) - hs + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;
  vec2 L = uT - uO; float len = max(length(L), 1.0); vec2 dir = L / len;
  vec2 v = p - uO; float d = length(v);
  float along = dot(v, dir); float perp = abs(dot(v, vec2(-dir.y, dir.x)));
  float tn = perp / max(along, 1.0);
  float cone = smoothstep(uSpread, uSpread * 0.15, tn) * smoothstep(0.0, 18.0, along);
  float fall = exp(-d / (len * 1.5)) ;
  float dust = 0.82 + 0.36 * vn(p * 0.025 + vec2(uTime * 0.18, -uTime * 0.11));
  float haze = cone * fall * dust;
  float sd = sdr(p, uCard.xy + uCard.zw * 0.5, uCard.zw * 0.5, uR);
  float inC = 1.0 - smoothstep(-1.5, 1.5, sd);
  float dt = distance(p, uT);
  float rad = max(uSpread * len * 0.7, 36.0);
  float pool = exp(-pow(dt / rad, 2.0)) ;
  float hot = exp(-pow(dt / (rad * 0.32), 2.0));
  float rim = (1.0 - smoothstep(0.0, 3.5, abs(sd))) * pool;
  vec3 red = vec3(1.0, 0.16, 0.2), wht = vec3(1.0, 0.93, 0.9);
  float aOut = haze * 0.30 * (1.0 - inC);
  float aIn = inC * (haze * 0.5 + pool * 0.42 + hot * 0.4);
  vec3 col = red * (aOut + rim * 0.9) + wht * aIn;
  float a = clamp(aOut + aIn * 0.55 + rim * 0.8, 0.0, 1.0);
  gl_FragColor = vec4(col, a) * uInt;
}`;

export default function CaveiraLuz() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    const sec = cv?.parentElement as HTMLElement | null;
    if (!cv || !sec) return;
    let vivo = true, parar: (() => void) | null = null;
    (async () => {
      const T = await import("three");
      if (!vivo) return;
      let r: InstanceType<typeof T.WebGLRenderer>;
      try { r = new T.WebGLRenderer({ canvas: cv, alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: "low-power" }); } catch { return; }
      const reduz = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      r.setPixelRatio(dpr); r.setClearColor(0x000000, 0);
      const cena = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const u = { uRes: { value: new T.Vector2(1, 1) }, uDpr: { value: dpr }, uTime: { value: 0 }, uInt: { value: 0 }, uSpread: { value: 0.2 }, uR: { value: 26 },
        uO: { value: new T.Vector2() }, uT: { value: new T.Vector2() }, uCard: { value: new T.Vector4() } };
      const mat = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, transparent: true, blending: T.NoBlending, depthTest: false, depthWrite: false });
      cena.add(new T.Mesh(new T.PlaneGeometry(2, 2), mat));
      const pill = sec.querySelector<HTMLElement>(".hc-mentor-pill");
      const lamp = sec.querySelector<HTMLElement>(".hc-cav-lanterna");
      let W = 1, H = 1;
      const medir = () => {
        const b = sec.getBoundingClientRect(); W = Math.max(1, b.width); H = Math.max(1, b.height);
        r.setSize(W, H, false); u.uRes.value.set(W * dpr, H * dpr);
      };
      medir();
      const ro = new ResizeObserver(medir); ro.observe(sec);
      // alvo: busca por pontos do card; fica um tempo vasculhando (pequenos desvios), depois troca com um arranque rápido
      const alvo = { x: 0, y: 0, vx: 0, vy: 0, nx: 0, ny: 0, ate: 0 };
      const sorteia = (agora: number, c: DOMRect, s: DOMRect) => {
        alvo.nx = c.left - s.left + c.width * (0.12 + Math.random() * 0.76);
        alvo.ny = c.top - s.top + c.height * (0.15 + Math.random() * 0.7);
        alvo.ate = agora + 1.3 + Math.random() * 1.9;
      };
      let visivel = true, ultimo = performance.now(), t = 0, raf = 0, inicio = -1, pronto = false;
      const io = new IntersectionObserver((e) => { visivel = e[0]?.isIntersecting ?? true; }, { threshold: 0 }); io.observe(sec);
      const quadro = (agora: number) => {
        raf = requestAnimationFrame(quadro);
        const dt = Math.min(0.05, (agora - ultimo) / 1000); ultimo = agora;
        const falando = document.documentElement.hasAttribute("data-mentor-voz");
        if (!visivel || document.hidden) return;
        if (!pronto) { if (!pill || !lamp) return; }
        const s = sec.getBoundingClientRect(), c = (pill ?? sec).getBoundingClientRect(), l = lamp ? lamp.getBoundingClientRect() : s;
        if (c.width < 10) return;
        if (inicio < 0) { inicio = t; }
        if (!pronto) { pronto = true; alvo.x = alvo.nx = c.left - s.left + c.width * 0.5; alvo.y = alvo.ny = c.top - s.top + c.height * 0.5; sec.setAttribute("data-luz", ""); }
        if (!reduz && !falando) {
          t += dt;
          if (t > alvo.ate) sorteia(t, c, s);
          // mola criticamente amortecida até o alvo (arranque rápido) + tremor de quem vasculha
          const k = 38, z = 2 * Math.sqrt(k) * 0.9;
          alvo.vx += ((alvo.nx - alvo.x) * k - alvo.vx * z) * dt; alvo.vy += ((alvo.ny - alvo.y) * k - alvo.vy * z) * dt;
          alvo.x += alvo.vx * dt; alvo.y += alvo.vy * dt;
        }
        const jx = reduz ? 0 : Math.sin(t * 7.3) * 2.2 + Math.sin(t * 3.1) * 3, jy = reduz ? 0 : Math.cos(t * 6.1) * 2;
        const ox = l.left + l.width / 2 - s.left, oy = l.top + l.height / 2 - s.top;
        u.uO.value.set(ox, oy); u.uT.value.set(alvo.x + jx, alvo.y + jy);
        u.uCard.value.set(c.left - s.left, c.top - s.top, c.width, c.height);
        u.uR.value = parseFloat(getComputedStyle(sec).getPropertyValue("--pr")) || 26;
        u.uSpread.value = 0.16 + 0.03 * Math.sin(t * 1.7);
        u.uTime.value = t;
        const alvoInt = falando ? 0.35 : 1;
        u.uInt.value += (alvoInt * (0.9 + 0.1 * Math.sin(t * 11)) - u.uInt.value) * Math.min(1, dt * 4);
        // a cabeça acompanha a luz: -1 (esquerda) .. 1 (direita) no card
        sec.style.setProperty("--luz-ang", Math.max(-1, Math.min(1, (alvo.x - ox) / Math.max(120, c.width))).toFixed(3));
        r.render(cena, cam);
      };
      raf = requestAnimationFrame(quadro);
      parar = () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); sec.removeAttribute("data-luz"); sec.style.removeProperty("--luz-ang"); mat.dispose(); r.dispose(); };
    })();
    return () => { vivo = false; parar?.(); };
  }, []);
  return <canvas ref={ref} className="hc-luz-3d" aria-hidden />;
}
