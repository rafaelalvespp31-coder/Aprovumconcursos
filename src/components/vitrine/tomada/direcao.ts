"use client";

import { gsap, ScrollTrigger, SplitText } from "@/motion/gsap";
import { BLOCOS, G, yBloco, yLinha } from "./dados";
import { aplicar, projetar, type Camera, type Ponto } from "./camera";

const FIM = 6.7; // duração da tomada (1 = TELA alturas de tela de rolagem)
const TELA = 0.8;

/**
 * Direção da tomada. Tudo é função de uma única linha do tempo ligada à rolagem: a câmera (órbita, aproximação em log, deslocamento de
 * lente), as dobras da folha, a chapa do Raio X, os blocos, os textos e a esfera. Devolve a limpeza.
 */
export function dirigir(raiz: HTMLElement): () => void {
  const mm = gsap.matchMedia();
  mm.add("(prefers-reduced-motion: no-preference)", () => {
    let desfazer = montar(raiz);
    let larg = window.innerWidth, t = 0;
    const redim = () => {
      window.clearTimeout(t);
      t = window.setTimeout(() => { if (window.innerWidth === larg) return; larg = window.innerWidth; desfazer(); desfazer = montar(raiz); }, 180);
    };
    window.addEventListener("resize", redim);
    let vivo = true;
    void document.fonts?.ready.then(() => { if (vivo) ScrollTrigger.refresh(); });
    return () => { vivo = false; window.clearTimeout(t); window.removeEventListener("resize", redim); desfazer(); };
  });
  return () => mm.revert();
}

function montar(raiz: HTMLElement): () => void {
  const q = <T extends HTMLElement>(s: string) => raiz.querySelector<T>(s)!;
  const palco = q(".tm-palco"), lente = q(".tm-lente3d"), mundo = q(".tm-mundo"), peca = q(".tm-peca"), orbe = q(".tm-orbe");
  const dobra = (p: string) => q(`.tm-dobra[data-p=${p}]`);
  const vaga = document.querySelector<HTMLElement>(".en-vaga"), marca = document.querySelector<HTMLElement>(".en-marca .tm-orbe-img"), puxador = document.querySelector<HTMLElement>(".px-k");
  const pagina = document.querySelector<HTMLElement>("main.en");
  raiz.classList.add("tm-on");
  pagina?.classList.add("en-on");
  raiz.style.height = `calc(100svh + ${(FIM * TELA * 100).toFixed(0)}svh)`;

  let W = palco.clientWidth, H = palco.clientHeight;
  const cel = !window.matchMedia("(min-width:900px),(min-width:640px) and (max-height:500px)").matches; // mesma regra do CSS: lado a lado
  const P = cel ? 1150 : 1600;
  lente.style.perspective = `${P}px`;

  // Enquadramentos (escala = px de tela por unidade do mundo)
  const sFolha = cel ? Math.min((W * 0.84) / G.W, (H * 0.6) / G.H) : Math.min((H * 0.82) / G.H, (W * 0.4) / G.W);
  const sMacro = cel ? (W * 1.12) / G.W : Math.min(sFolha * 1.55, (W * 0.47) / G.W);
  const sBloco = cel ? Math.min((W * 0.88) / G.BW, (H * 0.5) / 420) : Math.min((W * 0.42) / G.BW, (H * 0.62) / 420);
  // No celular o texto fica no alto: os blocos ocupam exatamente o espaço que sobra abaixo de cada capítulo
  const abaixo = (n: number, folga: number, cheio: number) => {
    const alto = q(`[data-cap='${n}']`).offsetHeight - 40 + folga, resta = H - alto - 18;
    return { ls: Math.log(Math.min((W * cheio) / G.BW, resta / 410)), oy: (alto + resta / 2) / H - 0.5 };
  };
  const L = Math.log;
  const c: Camera = { ls: 0, rx: 0, ry: 0, rz: 0, tx: 0, ty: 0, tz: 0, ox: 0, oy: 0 };
  const topo = raiz.getBoundingClientRect().top + window.scrollY;
  const caixa = (el: HTMLElement | null, r0 = { x: W / 2, y: H / 2, w: 40 }) => { if (!el) return r0; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; };
  const v = caixa(vaga), vy = v.y + window.scrollY - topo;
  Object.assign(c, { ls: L(v.w / G.W), ox: (v.x - W / 2) / W, oy: (vy - H / 2) / H });

  // Estado da esfera: 0 = marca do cabeçalho, 1 = presa ao mundo, 2 = avatar da conversa, 3 = puxador do botão
  const m0 = caixa(marca), marca0 = { x: m0.x, y: m0.y + window.scrollY, w: m0.w };
  const o = { a: 0, r: 0 };
  const pw: Ponto & { w: number } = { x: G.W / 2 + 26, y: -G.H / 2 - 110, z: 30, w: 118 };
  const chapa = { y: -G.LENTE - 30 };
  const elChapa = q(".tm-chapa"), elIn = q(".tm-chapa-in");

  const ctx = gsap.context(() => {
    const X = (t: number) => t; // tempos em "telas"
    gsap.set(peca, { rotationY: 0 });
    gsap.set(dobra("cima"), { rotationX: -180 });
    gsap.set(dobra("baixo"), { rotationX: 180 });
    gsap.set(elChapa, { "--sx": 0 });
    gsap.set(".tm-folha", { rotationX: 0, rotation: 0, rotationY: 180, autoAlpha: 0 });
    gsap.set(".tm-vidro", { autoAlpha: 0 });
    gsap.set(".tm-cap", { autoAlpha: 0 });
    gsap.set(".tm-bl", { autoAlpha: 0 });
    gsap.set(".tm-chao", { opacity: 0 });

    const tl = gsap.timeline({ defaults: { ease: "power2.inOut", duration: 1 } });

    // ---------- 1. o cartão se solta da página e vira; no verso, o edital dobrado
    tl.to(c, { ox: cel ? 0 : 0.21, duration: cel ? 0.4 : 0.36 }, 0.02)
      .to(c, { oy: cel ? -0.09 : -0.17, duration: 0.4 }, 0.04).to(c, { oy: cel ? 0.1 : 0, duration: 0.48, ease: "sine.inOut" }, 0.6)
      .to(c, { ls: L(cel ? (W * 0.8) / G.W : sFolha * 1.12), duration: 0.95 }, 0.02)
      .to(c, { rx: -13, rz: -5, duration: 0.5, ease: "sine.inOut" }, 0.05).to(c, { rx: 6, rz: 0, duration: 0.6, ease: "sine.inOut" }, 0.55)
      // meia volta: a frente é o cartão opaco; o que chega do outro lado é a mesma arte, agora em vidro líquido
      .to(peca, { rotationY: 90, duration: 0.17, ease: "power1.in" }, 0.04)
      .set(peca, { rotationY: 180 }, 0.215)
      .set(".tm-vidro", { autoAlpha: 1 }, 0.21)
      .fromTo(".tm-vidro", { rotationY: -90 }, { rotationY: 0, duration: 0.3, ease: "power2.out" }, 0.21)
      .fromTo(".tm-vidro .tm-vd-luz u", { xPercent: -130 }, { xPercent: 330, duration: 0.62, ease: "sine.inOut" }, 0.3)
      .to(".tm-chao", { opacity: 0.6, duration: 0.5 }, 1.2);

    // ---------- 2. a folha se abre em três
    tl.set(".tm-folha", { autoAlpha: 1 }, 1.13).fromTo("[data-p=baixo] .tm-verso", { opacity: 0 }, { opacity: 1, duration: 0.1, ease: "none" }, 1.13)
      .to(".tm-vidro", { opacity: 0, duration: 0.1, ease: "none" }, 1.14).set(".tm-vidro", { autoAlpha: 0 }, 1.245)
      .fromTo([dobra("meio"), dobra("cima")], { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.14, ease: "none" }, 1.18)
      .fromTo("[data-p=meio] .tm-face", { borderRadius: 44 }, { borderRadius: 0, duration: 0.12, ease: "none" }, 1.44)
      .to(dobra("baixo"), { rotationX: 0, duration: 0.42, ease: "power2.inOut" }, 1.16)
      .to(dobra("cima"), { rotationX: 0, duration: 0.42, ease: "power2.inOut" }, 1.38)
      .fromTo(".tm-dobra s", { opacity: 0.5 }, { opacity: 0, duration: 0.6, ease: "power1.in" }, 1.18)
      .to(c, { ls: L(sFolha), rx: 14, oy: cel ? 0.17 : 0, duration: 0.7 }, 1.12);
    entrar(tl, "1", 1.24);
    // "cair" cai: letra por letra, com peso
    const cair = SplitText.create(q("[data-cap='1'] em"), { type: "chars" });
    tl.from(cair.chars, { yPercent: -260, rotation: (i) => [-24, 18, -12, 26, 8][i % 5]!, duration: 0.5, ease: "bounce.out", stagger: 0.06 }, 1.36)
      .from(cair.chars, { autoAlpha: 0, duration: 0.04, stagger: 0.06, ease: "none" }, 1.36);

    // ---------- 3. a esfera chega, abre a chapa e varre a folha; a câmera desce rasante junto com ela
    tl.to(o, { a: 1, duration: 1.45, ease: "power2.inOut" }, 0.06).to(o, { r: 360, duration: 1.45, ease: "power2.inOut" }, 0.06);
    const V0 = 1.86, VD = 1.35, y0 = chapa.y, y1 = G.H + 26;
    tl.to(elChapa, { "--sx": 1, duration: 0.24, ease: "power3.out" }, V0 - 0.2)
      .to(chapa, { y: y1, duration: VD, ease: "none" }, V0)
      .to(pw, { y: y1 + G.LENTE / 2 - G.H / 2, duration: VD, ease: "none" }, V0)
      .to(pw, { y: y0 + G.LENTE / 2 - G.H / 2, duration: 0.3 }, V0 - 0.5)
      .to(c, { ls: L(sMacro), rx: 40, ry: cel ? -9 : -24, rz: cel ? 4 : 7, duration: 0.55 }, V0 - 0.12)
      .to(c, { ty: -G.H * 0.3, oy: cel ? 0.16 : 0.06, duration: 0.45 }, V0 - 0.12)
      .to(c, { ty: G.H * 0.3, duration: VD - 0.45, ease: "sine.inOut" }, V0 + 0.35)
      .to(c, { ry: cel ? 7 : 12, rz: cel ? -3 : -4, duration: VD - 0.45, ease: "sine.inOut" }, V0 + 0.4)
      .to(elChapa, { "--sx": 0, duration: 0.14, ease: "power2.in" }, V0 + VD - 0.1);
    // o que o Raio X marca: a tira surge atrás da borda da chapa
    const tiras = gsap.utils.toArray<HTMLElement>(".tm-bl");
    BLOCOS.forEach((b, i) => {
      if (b.linha < 0) return;
      const borda = (G.TOPO + G.PASSO * b.linha + 1 - y0) / (y1 - y0), alt = 60 / (y1 - y0);
      const el = tiras[i]!;
      gsap.set(el, { "--corta": "100%" });
      tl.set(el, { autoAlpha: 1 }, V0 + VD * borda).to(el, { "--corta": "0%", duration: VD * alt, ease: "none" }, V0 + VD * borda);
    });

    // ---------- 4. os assuntos se soltam do papel; a folha se dobra e vira o último bloco
    const T4 = V0 + VD + 0.02;
    sair(tl, "1", T4 - 0.02);
    tl.to(c, { ls: cel ? abaixo(2, 40, 0.84).ls : L(sBloco * 0.94), rx: 16, ry: cel ? 16 : 27, rz: 0, ty: 0, duration: 0.7 }, T4 - 0.04)
      .to(c, { ox: cel ? 0 : -0.2, oy: cel ? abaixo(2, 40, 0.88).oy : 0, duration: 0.7 }, T4)
      .to(dobra("cima"), { rotationX: -180, duration: 0.32, ease: "power2.in" }, T4 + 0.16)
      .to(dobra("baixo"), { rotationX: 180, duration: 0.32, ease: "power2.in" }, T4 + 0.26)
      .to("[data-p=meio] .tm-face", { borderRadius: 44, duration: 0.08, ease: "none" }, T4 + 0.3)
      .to(".tm-dobra s", { opacity: 0.4, duration: 0.3 }, T4 + 0.2);
    tiras.forEach((el, i) => {
      const b = BLOCOS[i]!, t = T4 + 0.02 + i * 0.07;
      if (b.linha < 0) return;
      tl.to(el, { z: 150, "--bloco": 1, duration: 0.36, ease: "power2.out" }, t)
        .to(el, { y: yBloco(i) - yLinha(b.linha), duration: 0.62, ease: "power3.inOut" }, t + 0.12)
        .to(el, { z: 0, duration: 0.4, ease: "power2.in" }, t + 0.42);
    });
    const ult = tiras[3]!, T5 = T4 + 0.56;
    gsap.set(ult, { "--corta": "0%", "--bloco": 1 });
    tl.to(".tm-folha", { y: yBloco(3), scaleX: G.BW / G.W, scaleY: G.BH / G.PAINEL, duration: 0.42, ease: "power3.inOut" }, T5)
      .set(ult, { autoAlpha: 1 }, T5 + 0.34).fromTo(ult, { opacity: 0 }, { opacity: 1, duration: 0.09, ease: "none" }, T5 + 0.34)
      .set(".tm-folha", { autoAlpha: 0 }, T5 + 0.44)
      .to(".tm-chao", { scaleY: 0.5, duration: 0.5 }, T4 + 0.2)
      .to(pw, { x: G.BW / 2 - 40, y: yBloco(0) - 104, z: 60, w: 96, duration: 0.8 }, T4 + 0.1)
      .to(o, { r: 720, duration: 0.8 }, T4 + 0.1);
    const e2 = T4 + (cel ? 0.3 : 0.52);
    entrar(tl, "2", e2);
    tl.fromTo("[data-cap='2'] em", { "--wd": 62 }, { "--wd": 125, duration: 0.6, ease: "power3.out" }, e2 + 0.14);
    tl.to(c, { ry: cel ? 9 : 15, rx: 9, duration: 0.75, ease: "sine.inOut" }, T4 + 0.85);

    // ---------- 5. o Mentor: a esfera sai da cena e responde; os blocos citados acendem
    const T6 = T4 + 1.5;
    sair(tl, "2", T6);
    tl.to(c, { ...(cel ? abaixo(3, 10, 0.74) : { ls: L(sBloco * 0.9), oy: 0.02 }), ry: cel ? 0 : 30, rx: cel ? 30 : 6, ox: cel ? 0 : -0.25, duration: 0.7 }, T6)
      .to(o, { a: 2, duration: 0.62 }, T6 + 0.12).to(o, { r: 1080, duration: 0.62 }, T6 + 0.12);
    entrar(tl, "3", T6 + 0.22);
    const duv = SplitText.create(q("[data-cap='3'] em"), { type: "chars" });
    tl.fromTo(duv.chars, { rotation: (i) => (i % 2 ? 13 : -13), y: (i) => (i % 2 ? 7 : -7) }, { rotation: 0, y: 0, duration: 0.3, ease: "back.out(2.4)", stagger: 0.02 }, T6 + 0.92);
    const res = SplitText.create(q(".tm-res p"), { type: "words" });
    tl.fromTo(".tm-per", { autoAlpha: 0, y: 34, scale: 0.86 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.24, ease: "back.out(1.6)" }, T6 + 0.56)
      .fromTo(".tm-res p", { autoAlpha: 0, scale: 0.7 }, { autoAlpha: 1, scale: 1, duration: 0.2, ease: "power3.out" }, T6 + 0.8)
      .from(res.words, { autoAlpha: 0, duration: 0.05, stagger: 0.022, ease: "none" }, T6 + 0.88)
      .to([tiras[2]!, ult], { "--apaga": 0.72, duration: 0.2, stagger: 0.05 }, T6 + 0.62)
      .to([tiras[0]!], { "--acende": 1, z: 60, duration: 0.2 }, T6 + 0.94)
      .to([tiras[1]!], { "--acende": 1, z: 60, duration: 0.2 }, T6 + 1.18);

    // ---------- 6. a câmera recua e o dia fica nas mãos do aluno
    const T7 = T6 + 1.62;
    sair(tl, "3", T7);
    tl.to(tiras, { "--apaga": 0, "--acende": 0, z: 0, duration: 0.3 }, T7 + 0.05)
      .to(c, { ...(cel ? abaixo(4, 30, 0.88) : { ls: L(sBloco), oy: 0 }), rx: 0, ry: 0, ox: cel ? 0 : 0.21, duration: 0.62 }, T7)
      .to(o, { a: 1, duration: 0.5 }, T7 + 0.05)
      .to(pw, { x: G.BW / 2 - 14, y: yBloco(0) - 74, z: 0, w: 92, duration: 0.5 }, T7 + 0.05);
    entrar(tl, "4", T7 + 0.2);
    const mont = SplitText.create(q("[data-cap='4'] em"), { type: "chars" });
    tl.from(mont.chars, { x: (i) => [-60, 40, 70, -30, 90, -80, 20][i % 7]!, y: (i) => [50, -46, 30, 64, -30][i % 5]!, rotation: (i) => [40, -30, 60, -50][i % 4]!, duration: 0.42, ease: "power3.out", stagger: 0.012 }, T7 + 0.24)
      .to({}, { duration: 0.01 }, X(FIM) - 0.01);

    const blocos = q(".tm-blocos"), vivos = T7 + 0.45;
    let ligado: boolean | null = null;
    const ligar = (s: boolean) => { if (s === ligado) return; ligado = s; blocos.inert = !s; raiz.classList.toggle("tm-toque", s); };
    ligar(false);
    ScrollTrigger.create({ animation: tl, trigger: raiz, start: "top top", end: "bottom bottom", scrub: 0.75 });

    // esfera: do fim da cena até o puxador do botão
    if (puxador) gsap.timeline({ scrollTrigger: { trigger: raiz, start: "bottom 94%", endTrigger: ".fe-acao", end: () => `center ${cel ? 74 : 70}%`, scrub: 0.5 } }).to(o, { a: 3, duration: 1, ease: "power2.inOut" }).to(o, { r: "+=360", duration: 1, ease: "power2.inOut" }, 0);

    // ---------- quadro
    const av = q(".tm-av");
    let antes = "", vis = true;
    const io = new IntersectionObserver(([e]) => { vis = !!e?.isIntersecting; }, { rootMargin: "60% 0px 120% 0px" });
    io.observe(raiz);
    const dW = orbe.offsetWidth || 100;
    let ult3 = { x: 0, y: 0 };
    const quadro = () => {
      if (!vis) return;
      const tt = tl.time();
      const chave = `${c.ls}|${c.ox}|${c.oy}|${c.rx}|${c.ry}|${c.rz}|${c.ty}|${chapa.y}`;
      if (chave !== antes) {
        antes = chave;
        aplicar(lente, mundo, c, P, W, H);
        elChapa.style.setProperty("--y", `${chapa.y.toFixed(1)}px`);
        elIn.style.transform = `translate3d(0,${(-chapa.y).toFixed(1)}px,0)`;
      }
      ligar(tt >= vivos);
      // a esfera
      const pr = palco.getBoundingClientRect();
      const pp = projetar(pw, c, P, W, H);
      const pontos = [marca0, { x: pp.x + pr.left, y: pp.y + pr.top, w: pw.w * pp.k }, null, null] as ({ x: number; y: number; w: number } | null)[];
      const i = Math.min(2, Math.floor(o.a)), f = Math.min(1, o.a - i);
      const pega = (k: number) => pontos[k] ?? (k === 2 ? caixa(av) : caixa(puxador));
      const A = pega(i), B = f > 0 ? pega(i + 1) : A;
      const arco = Math.sin(Math.PI * f) * Math.min(W * 0.16, 150) * (i === 1 ? -1 : 1);
      const x = A.x + (B.x - A.x) * f + arco, y = A.y + (B.y - A.y) * f, w = Math.exp(L(A.w) + (L(B.w) - L(A.w)) * f);
      const naMarca = o.a < 0.002, noBotao = o.a > 2.998, naConversa = Math.abs(o.a - 2) < 0.002;
      orbe.style.visibility = naMarca || noBotao || naConversa ? "hidden" : "visible";
      if (marca) marca.style.visibility = naMarca ? "visible" : "hidden";
      if (puxador) puxador.style.visibility = noBotao ? "visible" : "hidden";
      av.style.visibility = naConversa ? "visible" : "hidden";
      const vel = Math.min(Math.hypot(x - ult3.x, y - ult3.y) / 90, 0.16), ang = Math.atan2(y - ult3.y, x - ult3.x);
      ult3 = { x, y };
      const k = w / dW, deg = (ang * 180) / Math.PI;
      orbe.style.transform = `translate3d(${(x - dW / 2).toFixed(1)}px,${(y - dW / 2).toFixed(1)}px,0) rotate(${deg.toFixed(1)}deg) scale(${(k * (1 + vel)).toFixed(4)},${(k * (1 - vel * 0.6)).toFixed(4)}) rotate(${(o.r - deg).toFixed(1)}deg)`;
    };
    gsap.ticker.add(quadro);
    const medir = () => { W = palco.clientWidth; H = palco.clientHeight; antes = ""; };
    ScrollTrigger.addEventListener("refresh", medir);
    quadro();
    return () => {
      gsap.ticker.remove(quadro); ScrollTrigger.removeEventListener("refresh", medir); io.disconnect();
      cair.revert(); duv.revert(); res.revert(); mont.revert();
      blocos.inert = false;
      for (const el of [marca, puxador, av]) if (el) el.style.visibility = "";
    };
  }, raiz);

  return () => {
    ctx.revert();
    raiz.classList.remove("tm-on", "tm-toque"); pagina?.classList.remove("en-on"); raiz.style.height = "";
    for (const el of [lente, mundo, orbe, elChapa, elIn]) el.removeAttribute("style");
  };
}

/** Texto do capítulo: o título sobe por trás da própria linha; o apoio vem logo depois. */
function entrar(tl: gsap.core.Timeline, n: string, t: number) {
  const s = `[data-cap='${n}']`;
  tl.set(s, { autoAlpha: 1 }, t)
    .fromTo(`${s} h2`, { yPercent: 38, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.34, ease: "power3.out" }, t)
    .fromTo(`${s} > p, ${s} > small, ${s} > .tm-placar`, { y: 26, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.3, ease: "power3.out", stagger: 0.06 }, t + 0.16);
}
function sair(tl: gsap.core.Timeline, n: string, t: number) {
  tl.to(`[data-cap='${n}']`, { y: -46, autoAlpha: 0, duration: 0.22, ease: "power2.in" }, t);
}
