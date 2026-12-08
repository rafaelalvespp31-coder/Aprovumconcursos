"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as THREE from "three";
import { MentorVoz, type EstadoVoz } from "@/components/mentor/mentor-voz";
import type { Bands } from "@/components/mentor/skull-orb-fx";
import { criarCartoesGL, type CartoesGL } from "./cards-gl";
import "./hero-operador.css";

/** Duas artes: celular (852x1586) e desktop (1672x941). Só o fogo dos olhos anima, em three.js; o resto é a arte parada. A tela WebGL cobre só a região dos olhos (pouca memória de GPU; se o contexto cair, a imagem aparece). */
type Cfg = { W: number; H: number; OLHOS: [number, number][]; BRASA: [number, number, number, number]; REG: [number, number, number, number]; arte: string; brasaImg: string; occ: string; kf: number; kg: number; kw: number };
const OCC_M = "50.469% 62.421%,51.056% 61.160%,51.878% 59.899%,52.817% 58.764%,53.638% 57.692%,54.225% 56.557%,55.399% 56.053%,56.338% 55.801%,58.099% 55.422%,59.272% 55.170%,61.033% 55.422%,62.207% 56.116%,62.793% 56.873%,63.028% 57.440%,63.498% 57.755%,65.141% 58.134%,65.728% 58.323%,66.080% 58.260%,67.488% 57.377%,68.662% 56.494%,69.836% 55.612%,71.009% 55.296%,72.770% 55.107%,74.531% 55.422%,75.704% 56.116%,76.408% 56.557%,76.878% 56.305%,77.700% 55.485%,78.638% 54.981%,79.812% 54.540%,80.986% 54.224%,80.986% 62.421%";
const CFG_M: Cfg = { W: 852, H: 1586, OLHOS: [[636, 358], [742, 400]], BRASA: [510, 345, 310, 140], REG: [500, 235, 340, 255], arte: "/hero/original.jpg", brasaImg: "/hero/brasa.png", occ: OCC_M, kf: 1, kg: 1, kw: 1 };
const CFG_D: Cfg = { W: 1672, H: 941, OLHOS: [[1273, 213], [1377, 250]], BRASA: [1225, 172, 180, 110], REG: [1160, 100, 290, 225], arte: "/hero/d-hero.jpg", brasaImg: "/hero/d-brasa.png", occ: "65.191% 69.607%,65.789% 66.419%,66.687% 64.931%,67.883% 64.187%,69.079% 64.081%,70.126% 64.612%,70.574% 65.675%,71.322% 65.143%,72.368% 64.506%,73.714% 64.187%,74.910% 64.506%,75.807% 65.462%,76.316% 64.825%,77.452% 63.549%,78.648% 63.337%,79.486% 64.081%,80.024% 66.525%,80.144% 70.138%,74.761% 76.514%,65.191% 76.514%", kf: 1.5, kg: 2.2, kw: 1.9 };

const VERT = "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
const NOISE = `float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}`;
const FIRE_FRAG = `${NOISE}uniform sampler2D map;uniform float t,k,kw;varying vec2 vUv;
void main(){float rise=1.-vUv.y;
vec2 q=vUv*vec2(9.,6.)+vec2(0.,-t*2.4);
float w=n(q)-.5;float w2=n(q*2.3+7.+vec2(t,0.))-.5;
vec2 uv=vUv+vec2(w*.05+w2*.02,(w+w2)*.045*rise)*kw;
vec4 c=texture2D(map,uv);
float fl=.78+.42*kw*n(vec2(t*3.1,3.))+.18*kw*sin(t*9.+vUv.x*6.);
vec3 col=c.rgb*c.a*fl*1.25*k;col+=vec3(1.,.35,.05)*c.a*pow(max(fl-.8,0.),1.5)*.6;
gl_FragColor=vec4(col,max(col.r,max(col.g,col.b)));}`;
const GLOW_FRAG = `varying vec2 vUv;uniform float t,k,kw;uniform float ph;
void main(){float d=length(vUv-.5)*2.;float g=pow(max(1.-d,0.),2.2);
float p=.7+.3*kw*sin(t*2.6+ph)+.15*kw*sin(t*7.1+ph*2.);
vec3 c=vec3(1.,.25,.04)*g*.55*k*p;gl_FragColor=vec4(c,max(c.r,max(c.g,c.b)));}`;

/** Painéis da arte (941x1550): cada um é a mesma imagem recortada pelo polígono do seu cartão e entra ao rolar. */
const CARDS: { clip: string; from: string; ir: string; l: [number, number, number, number]; nome: string }[] = [
  { clip: "0 0,941 0,941 568,525 695,0 575", from: "-7%,0", ir: "/concursos", l: [45, 478, 307, 67], nome: "Concursos: acessar agora" },
  { clip: "0 569,525 689,941 562,941 1243,860 1243,0 1055", from: "7%,0", ir: "/materias", l: [60, 976, 292, 67], nome: "Matérias: acessar agora" },
  { clip: "0 1049,860 1237,941 1237,941 1550,0 1550", from: "0,6%", ir: "/trilhas", l: [63, 1458, 286, 67], nome: "Minhas aulas: acessar agora" },
];

const clipDe = (c: string, w: number, h: number) => `polygon(${c.split(",").map((p) => { const [x = "0", y = "0"] = p.trim().split(" "); return `${(+x / w * 100).toFixed(3)}% ${(+y / h * 100).toFixed(3)}%`; }).join(",")})`;

const CARDS_D: typeof CARDS = [
  { clip: "0 0,1672 0,1672 332,940 432,545 430,0 368", from: "0,-6%", ir: "/concursos", l: [237, 276, 280, 62], nome: "Concursos: acessar agora" },
  { clip: "0 355,545 418,940 420,880 810,0 810", from: "-6%,0", ir: "/materias", l: [97, 657, 259, 61], nome: "Matérias: acessar agora" },
  { clip: "970 410,1672 312,1672 810,872 810", from: "6%,0", ir: "/trilhas", l: [1013, 682, 228, 54], nome: "Minhas aulas: acessar agora" },
];

function Cards({ desk }: { desk: boolean }) {
  const L = desk ? CARDS_D : CARDS;
  const [AW, AH] = desk ? [1672, 810] : [941, 1550];
  const root = useRef<HTMLElement>(null);
  const cvs = useRef<HTMLCanvasElement>(null);
  const gl = useRef<CartoesGL | null>(null);
  const router = useRouter();
  const [press, setPress] = useState<number | null>(null);
  const [indo, setIndo] = useState<number | null>(null);
  const abrir = (e: React.MouseEvent<HTMLAnchorElement>, i: number, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    if (indo !== null) return;
    const r = e.currentTarget.getBoundingClientRect();
    const card = root.current?.querySelectorAll<HTMLElement>(".hc3-card")[i];
    card?.style.setProperty("--rx", `${((e.clientX - r.left) / r.width * 100).toFixed(1)}%`);
    card?.style.setProperty("--ry", `${((e.clientY - r.top) / r.height * 100).toFixed(1)}%`);
    gl.current?.ir(i, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    setPress(null); setIndo(i);
    router.prefetch(href);
    setTimeout(() => router.push(href), matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 420);
  };
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const nodes = Array.from(el.querySelectorAll<HTMLElement>("[data-card]"));
    if (!("IntersectionObserver" in window)) { nodes.forEach((n) => n.classList.add("on")); return; }
    const io = new IntersectionObserver((es) => {
      for (const e of es) if (e.isIntersecting) {
        const alvo = e.target as HTMLElement, im = alvo.querySelector("img");
        const abrir = () => { alvo.classList.add("on"); gl.current?.revelar(nodes.indexOf(alvo)); };
        if (!im || (im.complete && im.naturalWidth)) abrir(); else { im.addEventListener("load", abrir, { once: true }); im.addEventListener("error", abrir, { once: true }); }
        io.unobserve(e.target);
      }
    }, { threshold: 0.18, rootMargin: "0px 0px -8% 0px" });
    nodes.forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    const sec = root.current, canvas = cvs.current, box = sec?.querySelector<HTMLElement>(".hc3-box");
    if (!sec || !canvas || !box) return;
    const [aw, ah] = desk ? [1672, 810] : [941, 1550];
    const ctl = criarCartoesGL({
      canvas, box, src: desk ? "/hero/d-cards.jpg" : "/hero/cards.jpg", W: aw, H: ah, cards: L.map((c) => ({ clip: c.clip, from: c.from, btn: c.l })),
      leve: document.documentElement.hasAttribute("data-leve"), reduz: matchMedia("(prefers-reduced-motion: reduce)").matches,
      aoPronto: () => sec.setAttribute("data-gl", ""), aoPerder: () => sec.removeAttribute("data-gl"),
    });
    gl.current = ctl;
    return () => { ctl?.destruir(); gl.current = null; sec.removeAttribute("data-gl"); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desk]);
  return (
    <section ref={root} className="hc3" data-m={desk ? "d" : "m"} aria-label="Acesso rápido">
      <div className={`hc3-box${indo !== null ? " going" : ""}`}>
        <canvas ref={cvs} className="hc3-gl" aria-hidden="true" />
        {L.map((c, i) => (
          <div key={i} data-card className="hc3-card" data-press={press === i ? "" : undefined} data-go={indo === i ? "" : undefined} style={{ clipPath: clipDe(c.clip, AW, AH), ["--fx" as string]: c.from.split(",")[0], ["--fy" as string]: c.from.split(",")[1] }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={desk ? "/hero/d-cards.jpg" : "/hero/cards.jpg"} alt="" draggable={false} decoding="async" />
            <i className="hc3-glint" aria-hidden="true" />
            <i className="hc3-rip" aria-hidden="true" />
            {i === 0 && (
              <>
                <i className="hc3-seam" aria-hidden="true" />
                <span className="sir" aria-hidden="true"><i className="sir-wr" /><i className="sir-wb" /><i className="sir-r1" /><i className="sir-r2" /><i className="sir-b" /></span>
              </>
            )}
          </div>
        ))}
        {L.map((c, i) => (
          <Link key={i} href={c.ir} className="hc3-a" aria-label={c.nome} style={{ clipPath: clipDe(c.clip, AW, AH) }}
            onClick={(e) => abrir(e, i, c.ir)} onPointerDown={() => { setPress(i); gl.current?.apertar(i); }} onPointerUp={() => { setPress(null); gl.current?.apertar(null); }}
            onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); gl.current?.ponteiro(i, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); }}
            onPointerLeave={() => { setPress(null); gl.current?.apertar(null); gl.current?.ponteiro(null, .5, .5); }} onPointerCancel={() => { setPress(null); gl.current?.apertar(null); }} />
        ))}
      </div>
    </section>
  );
}

const AVISO: Partial<Record<EstadoVoz["fase"], string>> = {
  plano: "Mentor por voz: planos pagos",
  esgotado: "Seu tempo de voz de hoje acabou",
  indisponivel: "Voz indisponível agora",
};

function Hero({ desk }: { desk: boolean }) {
  const C = desk ? CFG_D : CFG_M;
  const { W, H, OLHOS, BRASA, REG } = C;
  const wrap = useRef<HTMLDivElement>(null);
  const [falando, setFalando] = useState(false);
  const [est, setEst] = useState<EstadoVoz | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const nivelRef = useRef<(() => Bands) | null>(null);
  const fase = falando ? est?.fase ?? "carregando" : "pronto";
  const aoVivo = fase === "ao-vivo";
  const conectando = falando && (fase === "carregando" || fase === "conectando");
  const mentorFala = aoVivo && !!est?.speaking;
  const estado = (x: EstadoVoz) => {
    setEst(x);
    // plano gratuito, saldo esgotado ou falha: a conversa não abre, o botão volta ao normal e o motivo aparece embaixo
    if (x.fase === "plano" || x.fase === "esgotado" || x.fase === "indisponivel" || x.fase === "erro" || x.fase === "encerrada") {
      setAviso(x.msg ?? AVISO[x.fase] ?? null);
      queueMicrotask(() => setFalando(false));
    }
  };
  const alternar = () => {
    if (falando) { setFalando(false); setEst(null); return; }
    setEst(null); setAviso(null); setFalando(true);
  };
  // a energia real do áudio (voz do Mentor / microfone) vira --nv (0..1): a esfera pulsa com a voz e as barras do botão dançam
  const flags = useRef({ aoVivo: false, fala: false });
  useEffect(() => { flags.current = { aoVivo, fala: mentorFala }; }, [aoVivo, mentorFala]);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const reduz = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, env = 0, ult = -1;
    const laco = () => {
      raf = requestAnimationFrame(laco);
      const { aoVivo: vivo, fala } = flags.current;
      let alvo = 0;
      const b = vivo ? nivelRef.current?.() : null;
      if (b) alvo = fala ? Math.min(1, (b.me ?? b.vol ?? 0) * 1.7) : Math.min(1, (b.mic ?? 0) * 0.9);
      env += (alvo - env) * (alvo > env ? 0.5 : 0.09);
      const v = reduz ? env * 0.3 : env;
      if (Math.abs(v - ult) > 0.004) { ult = v; el.style.setProperty("--nv", v.toFixed(3)); }
    };
    raf = requestAnimationFrame(laco);
    return () => cancelAnimationFrame(raf);
  }, []);
  const cv = useRef<HTMLCanvasElement>(null);
  const img = useRef<HTMLImageElement>(null);

  useEffect(() => {
    // Só mostra o hero quando arte, esfera e brasa dos olhos já foram baixadas e decodificadas (tudo entra junto, sem montar aos pedaços).
    const el = wrap.current;
    if (!el) return;
    let vivo = true;
    const abrir = () => { if (vivo) el.setAttribute("data-ok", ""); };
    // a própria <img> da tela (não uma cópia) precisa estar baixada e decodificada
    const pronta = (i: HTMLImageElement) => new Promise<void>((ok) => {
      const fim = () => ok();
      const dec = () => (i.decode ? i.decode().then(fim, fim) : fim());
      if (i.complete && i.naturalWidth) dec();
      else { i.addEventListener("load", dec, { once: true }); i.addEventListener("error", fim, { once: true }); }
    });
    const extra = (src: string) => { const i = new Image(); i.src = src; return pronta(i); };
    const limite = setTimeout(abrir, 9000);
    const principal = img.current ? pronta(img.current) : Promise.resolve();
    void Promise.all([principal, extra("/hero/esfera.png"), extra(C.brasaImg)]).then(() => { clearTimeout(limite); requestAnimationFrame(() => requestAnimationFrame(abrir)); });
    return () => { vivo = false; clearTimeout(limite); };
  }, [C]);

  useEffect(() => {
    // transição ao descer: o hero fica para trás (paralaxe), escurece e os botões somem enquanto os cartões sobem por cima
    const el = wrap.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0, ult = -1;
    const calc = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      // só começa a apagar quando a página nova já cobre ~55% da tela e termina quando cobre quase tudo
      const vh = window.innerHeight;
      const p = Math.min(1, Math.max(0, (vh * 0.45 - r.bottom) / (vh * 0.4)));
      if (Math.abs(p - ult) < 0.004) return;
      ult = p; el.style.setProperty("--p", p.toFixed(3));
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(calc); };
    document.addEventListener("scroll", on, { passive: true, capture: true });
    window.addEventListener("resize", on);
    calc();
    return () => { document.removeEventListener("scroll", on, true); window.removeEventListener("resize", on); cancelAnimationFrame(raf); };
  }, []);

  useEffect(() => {
    const el = wrap.current, canvas = cv.current;
    if (!el || !canvas) return;
    const reduz = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: "low-power" });
    } catch { return; }
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    const scene = new THREE.Scene();
    const cam = new THREE.OrthographicCamera(REG[0], REG[0] + REG[2], H - REG[1], H - REG[1] - REG[3], -10, 10);
    const disp: { dispose: () => void }[] = [];
    const t = new THREE.TextureLoader().load(C.brasaImg);
    t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; disp.push(t);
    const U = { t: { value: 0 } };
    const mk = (w: number, h: number, x: number, y: number, mat: THREE.ShaderMaterial) => {
      const g = new THREE.PlaneGeometry(w, h); const m = new THREE.Mesh(g, mat);
      m.position.set(x, y, 0); scene.add(m); disp.push(g, mat);
    };
    const [bx, by, bw, bh] = BRASA;
    mk(bw, bh, bx + bw / 2, H - (by + bh / 2), new THREE.ShaderMaterial({ uniforms: { map: { value: t }, t: U.t, k: { value: C.kf }, kw: { value: C.kw } }, vertexShader: VERT, fragmentShader: FIRE_FRAG, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, transparent: true, depthTest: false }));
    OLHOS.forEach(([x, y], i) => {
      const s = i ? 70 : 110;
      mk(s * 2, s * 2, x, H - y, new THREE.ShaderMaterial({ uniforms: { t: U.t, ph: { value: i * 1.9 }, k: { value: C.kg }, kw: { value: C.kw } }, vertexShader: VERT, fragmentShader: GLOW_FRAG, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, transparent: true, depthTest: false }));
    });

    let cw = 0, ch = 0;
    const fit = () => {
            const r2 = canvas.getBoundingClientRect();
      const dpr = Math.min(devicePixelRatio || 1, document.documentElement.hasAttribute("data-leve") ? 1 : 2);
      const w = Math.round(r2.width * dpr), h = Math.round(r2.height * dpr);
      if (w === cw && h === ch) return;
      cw = w; ch = h; renderer.setPixelRatio(1); renderer.setSize(w, h, false);
    };
    fit();
    const ro = new ResizeObserver(fit); ro.observe(el);
    let raf = 0, vis = true, last = 0, perdido = false;
    const lost = (e: Event) => { e.preventDefault(); perdido = true; canvas.style.visibility = "hidden"; };
    const back = () => { perdido = false; cw = 0; fit(); canvas.style.visibility = "visible"; };
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", back);
    const t0 = performance.now();
    const io = new IntersectionObserver((es) => { vis = es[0]?.isIntersecting ?? true; }, { threshold: 0 }); io.observe(el);
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!vis || perdido || document.hidden) return;
      if (document.documentElement.hasAttribute("data-leve") && now - last < 33) return;
      last = now;
      U.t.value = (now - t0) / 1000 * (reduz ? 0.35 : 1);
      renderer.render(scene, cam);
    };
    raf = requestAnimationFrame(frame);
    return () => { canvas.removeEventListener("webglcontextlost", lost); canvas.removeEventListener("webglcontextrestored", back); cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); disp.forEach((d) => d.dispose()); renderer.dispose(); };
  }, [C]);

  return (
    <main className="ho" data-m={desk ? "d" : "m"}>
      <link rel="preload" as="image" href={C.arte} />
      <link rel="preload" as="image" href="/hero/esfera.png" />
      <link rel="preload" as="image" href={C.brasaImg} />
      <div className="ho-hero" data-m={desk ? "d" : "m"} ref={wrap} data-voz={aoVivo ? (mentorFala ? "fala" : "ouve") : conectando ? "con" : undefined}>
        <div className="ho-wrap">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={img} className="ho-img" src={C.arte} alt="Seu futuro começa aqui. Estude. Evolua. Conquiste." />
        <canvas ref={cv} aria-hidden="true" style={{ left: `${REG[0] / W * 100}%`, top: `${REG[1] / H * 100}%`, width: `${REG[2] / W * 100}%`, height: `${REG[3] / H * 100}%` }} />
        <div className="ho-orb" aria-hidden="true">
          <div className="ho-orb-fl">
            <i className="ho-orb-glow" />
            <i className="ho-orb-voz" />
            <i className="ho-orb-onda" /><i className="ho-orb-onda o2" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/hero/esfera.png" alt="" draggable={false} />
            <span className="ho-orb-lus"><i className="lx lx1"><i className="ly" /></i><i className="lx lx2"><i className="ly" /></i><i className="lx lx3"><i className="ly" /></i></span>
            <svg className="ho-orb-ring" viewBox="0 0 100 100"><ellipse cx="50" cy="50" rx="58" ry="14" fill="none" stroke="rgba(255,70,55,.55)" strokeWidth=".5" /></svg>
          </div>
        </div>
        {/* a mão volta por cima da esfera (mesmos pixels da arte, recortados pelo contorno dos dedos): a esfera fica dentro da palma */}
        <img className="ho-occ" src={C.arte} alt="" aria-hidden="true" draggable={false} style={{ clipPath: `polygon(${C.occ})` }} />
        <i className="ho-orb-pool" aria-hidden="true" />
        </div>
        {falando && <MentorVoz semTela autoStart boasVindas onEstado={estado} onLevel={(fn) => { nivelRef.current = fn; }} />}
        <button type="button" className="ho-cta" data-estado={aoVivo ? (mentorFala ? "fala" : "ouve") : conectando ? "conectando" : "parado"} aria-pressed={aoVivo} disabled={conectando} onClick={alternar} aria-label={aoVivo ? "Encerrar a conversa com o Mentor" : "Falar com o Mentor IA"}>
          <span className="ho-cta-sheen" aria-hidden="true" />
          <span className="ho-cta-play" aria-hidden="true">
            <i className="ho-cta-ring" />
            {conectando ? <i className="ho-cta-spin" /> : aoVivo ? (
              <svg viewBox="0 0 24 24"><path d="M12 14.5a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v5.5a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5.5a6.5 6.5 0 0 0 5.75 6.45V21h1.5v-3.05A6.5 6.5 0 0 0 18.5 11.5H17Z" fill="currentColor" /></svg>
            ) : (
              <svg viewBox="0 0 24 24"><path d="M8.2 5.6v12.8a.6.6 0 0 0 .92.5l10-6.4a.6.6 0 0 0 0-1l-10-6.4a.6.6 0 0 0-.92.5Z" fill="currentColor" /></svg>
            )}
          </span>
          <span className="ho-cta-txt">{conectando ? "Conectando…" : aoVivo ? (mentorFala ? "Mentor falando…" : "Mentor ouvindo…") : "Falar com o Mentor IA"}</span>
          {aoVivo ? (
            <span className="ho-cta-eq" aria-hidden="true"><i /><i /><i /><i /><i /></span>
          ) : (
            <svg className="ho-cta-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          )}
        </button>
        <p className="ho-aviso" role="status" aria-live="polite">{aoVivo ? "Toque no botão para encerrar" : falando ? null : aviso}</p>
        {desk && <span className="ho-fix" aria-hidden="true">Mentor IA</span>}
        <div className="ho-scroll" aria-hidden="true">
          <i className="ho-scroll-line"><b /></i>
          <i className="ho-scroll-halo" />
          <svg viewBox="0 0 26 38"><rect x="1.2" y="1.2" width="23.6" height="35.6" rx="11.8" fill="none" stroke="#fff" strokeWidth="1.6" /><rect className="ho-scroll-dot" x="11.4" y="8" width="3.2" height="7" rx="1.6" fill="#ff3b2f" /></svg>
        </div>
        <div className="ho-dim" aria-hidden="true" />
        <div className="ho-veil" aria-hidden="true" />
      </div>
      <Cards desk={desk} />
    </main>
  );
}

const assinarDesk = (f: () => void) => { const m = matchMedia("(min-width:1000px)"); m.addEventListener("change", f); return () => m.removeEventListener("change", f); };

/** Celular: arte vertical. Desktop (≥1000px): arte horizontal, caveira com o Mentor em cima e os cartões embaixo. */
export function HeroOperador() {
  const desk = useSyncExternalStore(assinarDesk, () => matchMedia("(min-width:1000px)").matches, () => false);
  return <Hero key={desk ? "d" : "m"} desk={desk} />;
}
