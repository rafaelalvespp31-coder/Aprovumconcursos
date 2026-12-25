"use client";
/**
 * MenuVidro — menu Liquid Glass da Aprovum, reutilizável em qualquer página.
 * Uma única peça de vidro com três estados: círculo → painel de opções → cápsula de ferramentas. O vidro nunca é trocado: ele muda de forma.
 * Uso: <MenuVidro rotulo="Atalhos" icone={<X />} opcoes={[{ id, rotulo, icone, ferramentas: [...] }]} />
 */
import Link from "next/link";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { mola, motor } from "./mola";
import { aceitaLente, mapaLente } from "./lente";
import "@fontsource-variable/mona-sans/wdth.css";
import "./menu-vidro.css";

type Acao = { id: string; rotulo: string; icone: ReactNode; href?: string; aoTocar?: () => void };
export type FerramentaVidro = Acao;
/** Com `ferramentas`, a opção transforma o painel na cápsula; sem elas, executa `href`/`aoTocar` e fecha. */
export type OpcaoVidro = Acao & { ferramentas?: FerramentaVidro[] };
export type MenuVidroProps = {
  rotulo: string;
  icone: ReactNode;
  opcoes: OpcaoVidro[];
  /** De onde o vidro cresce. */
  canto?: "direita" | "esquerda" | "centro";
  /** id da ferramenta da página atual: recebe o ponto vermelho. */
  atual?: string | null;
  className?: string;
};

const novasMolas = () => ({
  w: mola(64), h: mola(64), r: mola(32),
  sx: mola(1, 420, 24), sy: mola(1, 420, 26), dx: mola(0, 300, 24), dy: mola(0, 300, 24),
  luz: mola(0, 260, 30), derrete: mola(0, 260, 30),
  a: mola(1, 260, 32), b: mola(0, 260, 32), c: mola(0, 260, 32),
});

export function MenuVidro({ rotulo, icone, opcoes, canto = "direita", atual = null, className = "" }: MenuVidroProps) {
  const [estado, setEstado] = useState<string>("circulo"); // "circulo" | "painel" | id da opção aberta
  const [ultima, setUltima] = useState(opcoes.find((o) => o.ferramentas)?.id ?? ""); // a cápsula mantém o conteúdo enquanto some
  const raiz = useRef<HTMLDivElement>(null), corpo = useRef<HTMLDivElement>(null);
  const camA = useRef<HTMLButtonElement>(null), camB = useRef<HTMLDivElement>(null), camC = useRef<HTMLDivElement>(null);
  const lente = useRef<HTMLElement>(null), mapa = useRef<SVGFEImageElement>(null);
  const m = useRef<ReturnType<typeof novasMolas> | null>(null);
  const mot = useRef<ReturnType<typeof motor> | null>(null);
  const toque = useRef<{ x: number; y: number; el: Element | null; andou: boolean } | null>(null);
  const teclado = useRef(false);
  const idFiltro = `vd${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const aberta = opcoes.find((o) => o.id === (estado === "circulo" || estado === "painel" ? ultima : estado));
  const reduz = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  const pinta = useCallback((s: ReturnType<typeof novasMolas>) => {
    const el = corpo.current;
    if (!el) return;
    const w = Math.max(30, s.w.x), h = Math.max(30, s.h.x);
    el.style.width = `${w.toFixed(2)}px`; el.style.height = `${h.toFixed(2)}px`;
    el.style.setProperty("--r", `${Math.min(Math.max(8, s.r.x), w / 2, h / 2).toFixed(2)}px`);
    el.style.transform = `translate(${s.dx.x.toFixed(2)}px,${s.dy.x.toFixed(2)}px) scale(${s.sx.x.toFixed(4)},${s.sy.x.toFixed(4)})`;
    el.style.setProperty("--luz", Math.max(0, Math.min(1, s.luz.x)).toFixed(3));
    ([[camA, s.a.x, s.derrete.x * 0.7, s.a.alvo], [camB, s.b.x, 0, s.b.alvo], [camC, s.c.x, 0, s.c.alvo]] as const).forEach(([ref, o, d, vem]) => {
      const c = ref.current;
      if (!c) return;
      const v = Math.max(0, Math.min(1, o)), borrao = (1 - v) * 9 + Math.max(0, d) * 4.5;
      c.style.opacity = (v * v).toFixed(3);
      c.style.filter = borrao > 0.12 ? `blur(${borrao.toFixed(2)}px)` : "none";
      c.style.transform = `translate(-50%,-50%) scale(${(0.86 + 0.14 * v).toFixed(4)})`;
      c.style.visibility = v < 0.02 && !vem ? "hidden" : "visible";
    });
    // a refração só existe com o vidro parado: o mapa vale para uma medida exata
    if (lente.current) lente.current.dataset.pronta = Math.abs(s.w.alvo - w) < 1 && Math.abs(s.h.alvo - h) < 1 ? "1" : "0";
  }, []);

  useEffect(() => {
    m.current ??= novasMolas();
    const k = motor(m.current, pinta as never);
    mot.current = k;
    return () => { k.para(); mot.current = null; };
  }, [pinta]);

  // Forma do vidro em cada estado: a medida vem do conteúdo real
  useLayoutEffect(() => {
    m.current ??= novasMolas();
    const s = m.current;
    const forma = () => {
      const cam = estado === "circulo" ? camA.current : estado === "painel" ? camB.current : camC.current;
      if (!cam) return;
      const w = cam.offsetWidth, h = cam.offsetHeight;
      if (!w) return;
      s.w.alvo = w; s.h.alvo = h; s.r.alvo = estado === "painel" ? 32 : h / 2;
      s.a.alvo = estado === "circulo" ? 1 : 0; s.b.alvo = estado === "painel" ? 1 : 0; s.c.alvo = estado !== "circulo" && estado !== "painel" ? 1 : 0;
      if (mapa.current && lente.current && aceitaLente()) {
        const par = mapaLente(w, h, Math.round(s.r.alvo), 18);
        if (par) {
          mapa.current.setAttribute("href", par.mapa);
          mapa.current.setAttribute("width", `${w}`); mapa.current.setAttribute("height", `${h}`);
          lente.current.style.setProperty("--filtro", `url(#${idFiltro})`);
          lente.current.style.setProperty("--mascara", `url(${par.mascara})`);
        }
      }
      if (reduz()) mot.current?.pousa(); else mot.current?.acorda();
    };
    forma();
    const ro = new ResizeObserver(forma);
    [camA, camB, camC].forEach((r) => r.current && ro.observe(r.current));
    return () => ro.disconnect();
  }, [estado, idFiltro]);

  const vai = useCallback((para: string) => {
    if (para !== "circulo" && para !== "painel") setUltima(para);
    setEstado(para);
  }, []);

  // Teclado: o foco acompanha o vidro (só depois que o estado novo já saiu do `inert`)
  useEffect(() => {
    if (!teclado.current) return;
    const cam = estado === "circulo" ? camA.current : estado === "painel" ? camB.current : camC.current;
    if (!cam) return;
    cam.style.visibility = "visible";
    (estado === "circulo" ? cam : cam.querySelector<HTMLElement>("button,a"))?.focus({ preventScroll: true });
  }, [estado]);

  // Toque fora e Esc fecham
  useEffect(() => {
    if (estado === "circulo") return;
    const fora = (e: globalThis.PointerEvent) => { if (!raiz.current?.contains(e.target as Node)) { teclado.current = false; vai("circulo"); } };
    const esc = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") { teclado.current = !!raiz.current?.contains(document.activeElement); vai("circulo"); } };
    document.addEventListener("pointerdown", fora, true);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", fora, true); document.removeEventListener("keydown", esc); };
  }, [estado, vai]);

  // ---- Dedo no vidro: acende sob o toque, comprime por um instante, estica e acompanha o arrasto ----
  const alvoEm = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest("[data-vd]") ?? null;
    return el && corpo.current?.contains(el) ? el : null;
  };
  const marca = (el: Element | null) => {
    const t = toque.current;
    if (!t || t.el === el) return;
    t.el?.removeAttribute("data-dedo"); el?.setAttribute("data-dedo", ""); t.el = el;
  };
  const acende = (x: number, y: number) => {
    const c = corpo.current; if (!c) return;
    const q = c.getBoundingClientRect();
    c.style.setProperty("--lx", `${(((x - q.left) / q.width) * 100).toFixed(1)}%`);
    c.style.setProperty("--ly", `${(((y - q.top) / q.height) * 100).toFixed(1)}%`);
  };
  const baixo = (e: PointerEvent) => {
    if (e.button !== 0 || !m.current) return;
    teclado.current = false;
    toque.current = { x: e.clientX, y: e.clientY, el: null, andou: false };
    marca(alvoEm(e.clientX, e.clientY)); acende(e.clientX, e.clientY);
    const s = m.current, bola = estado === "circulo";
    s.luz.alvo = 1; s.derrete.alvo = bola ? 1 : 0;
    if (reduz()) { mot.current?.pousa(); return; }
    s.sx.alvo = bola ? 1.24 : 1.06; s.sy.alvo = bola ? 1.1 : 1.045;
    s.sx.v = -2.2; s.sy.v = -2.2; // compressão do contato
    mot.current?.acorda();
  };
  const move = (e: PointerEvent) => {
    const t = toque.current, s = m.current;
    if (!t || !s) return;
    const x = e.clientX - t.x, y = e.clientY - t.y;
    if (Math.hypot(x, y) > 8) t.andou = true;
    marca(alvoEm(e.clientX, e.clientY)); acende(e.clientX, e.clientY);
    if (reduz()) return;
    const el = (d: number) => 14 * Math.tanh(d / 70); // elástico: cede cada vez menos
    s.dx.alvo = el(x); s.dy.alvo = el(y);
    mot.current?.acorda();
  };
  const solta = (e: PointerEvent) => {
    const t = toque.current, s = m.current;
    if (!t || !s) return;
    const el = e.type === "pointerup" ? alvoEm(e.clientX, e.clientY) : null;
    t.el?.removeAttribute("data-dedo"); toque.current = null;
    s.luz.alvo = 0; s.derrete.alvo = 0; s.sx.alvo = s.sy.alvo = 1; s.dx.alvo = s.dy.alvo = 0;
    if (reduz()) mot.current?.pousa(); else mot.current?.acorda();
    // deslizou e soltou sobre outra opção: o navegador não gera clique, então geramos
    if (t.andou && el && !el.contains(e.target as Node)) (el as HTMLElement).click();
  };
  const teclas = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " " || e.key === "Tab") teclado.current = true;
    const passo = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (!passo || estado === "circulo") return;
    const itens = [...((estado === "painel" ? camB : camC).current?.querySelectorAll<HTMLElement>("button,a") ?? [])];
    const i = itens.indexOf(document.activeElement as HTMLElement);
    e.preventDefault(); teclado.current = true;
    itens[(i + passo + itens.length) % itens.length]?.focus();
  };

  const escolhe = (o: OpcaoVidro) => { if (o.ferramentas) return vai(o.id); o.aoTocar?.(); vai("circulo"); };
  const peca = (a: Acao, classe: string, papel: "menuitem" | undefined, aoTocar: () => void, dentro: ReactNode) => {
    const comum = { className: classe, "data-vd": "", role: papel, "aria-label": a.rotulo, title: papel ? undefined : a.rotulo, draggable: false, onClick: aoTocar } as const;
    return a.href ? <Link key={a.id} href={a.href} {...comum} aria-current={atual === a.id ? "page" : undefined}>{dentro}</Link> : <button key={a.id} type="button" {...comum}>{dentro}</button>;
  };

  return (
    <div ref={raiz} className={`vd ${className}`} data-canto={canto} data-estado={estado === "circulo" || estado === "painel" ? estado : "capsula"} data-testid="menu-vidro">
      <svg className="vd-svg" aria-hidden width="0" height="0">
        <filter id={idFiltro} x="0" y="0" width="100%" height="100%" filterUnits="objectBoundingBox" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
          <feImage ref={mapa} x="0" y="0" result="m" preserveAspectRatio="none" />
          <feGaussianBlur in="SourceGraphic" stdDeviation="1.6" result="s" />
          <feDisplacementMap in="s" in2="m" scale="46" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <div ref={corpo} className="vd-corpo" onPointerDown={baixo} onPointerMove={move} onPointerUp={solta} onPointerCancel={solta} onPointerLeave={(e) => { if (e.pointerType === "mouse") solta(e); }} onKeyDown={teclas} onDragStart={(e) => e.preventDefault()} onContextMenu={(e) => { if (toque.current) e.preventDefault(); }}>
        <i className="vd-sombra" aria-hidden />
        <i className="vd-massa" aria-hidden />
        <i ref={lente} className="vd-lente" aria-hidden />
        <i className="vd-luz" aria-hidden />
        <i className="vd-aro" aria-hidden />

        <button ref={camA} type="button" className="vd-cam vd-bola" data-vd="" aria-label={rotulo} aria-haspopup="menu" aria-expanded={estado !== "circulo"} inert={estado !== "circulo"} onClick={() => vai("painel")}>{icone}</button>

        <div ref={camB} className="vd-cam vd-painel" role="menu" aria-label={rotulo} inert={estado !== "painel"}>
          {opcoes.map((o) => peca(o, "vd-op", "menuitem", () => escolhe(o), <><span className="vd-ic" aria-hidden>{o.icone}</span><span>{o.rotulo}</span></>))}
        </div>

        <div ref={camC} className="vd-cam vd-capsula" role="toolbar" aria-label={aberta?.rotulo} inert={estado === "circulo" || estado === "painel"}>
          <button type="button" className="vd-fe" data-vd="" aria-label="Voltar" onClick={() => vai("painel")}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden><path d="M15.5 3 7 12l8.5 9" /></svg></button>
          {aberta?.ferramentas?.map((f) => peca(f, "vd-fe", undefined, () => f.aoTocar?.(), f.icone))}
        </div>
      </div>
    </div>
  );
}
