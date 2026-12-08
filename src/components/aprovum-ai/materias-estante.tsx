"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight, BookOpen, Brain, Calculator, Fingerprint, Gavel, Globe, Hourglass, Landmark, Laptop, PenLine, Scale, Shield, X, type LucideIcon } from "lucide-react";
import { fold } from "@/domain/edital/text";
import "@fontsource-variable/newsreader";
import "@fontsource-variable/inter-tight";
import "@fontsource-variable/big-shoulders-display";
import "./materias-estante.css";

export type Fita = { id: string; nome: string; pct: number; feitos?: number; topicos: number; aulas: number; hue: number };

const ARTES: Array<[RegExp, string]> = [
  [/processual/, "direito-processual-penal"], [/penal/, "direito-penal"], [/constituc/, "direito-constitucional"], [/administr/, "direito-administrativo"],
  [/legisla|seguranca/, "legislacao-especial"], [/crimin/, "criminologia"], [/inform/, "informatica"], [/raciocinio|logic/, "raciocinio-logico"],
  [/matemat/, "matematica"], [/portugu/, "lingua-portuguesa"], [/redac/, "redacao"], [/atualid|geopol|geograf/, "atualidades"],
];
const arteDe = (nome: string) => { const f = fold(nome); const a = ARTES.find(([re]) => re.test(f)); return a ? `/materias-arte/${a[1]}.webp` : null; };
const ICONES: Array<[RegExp, LucideIcon]> = [
  [/processual|penal/, Gavel], [/constituc/, Scale], [/administr/, Landmark], [/legisla|seguranca/, Shield], [/crimin/, Fingerprint],
  [/inform/, Laptop], [/raciocinio|logic/, Brain], [/matemat/, Calculator], [/portugu/, BookOpen], [/redac/, PenLine], [/atualid|geopol|geograf/, Globe], [/histor/, Hourglass], [/direit|human|etica|cidadan/, Scale],
];
const iconeDe = (nome: string, largura: number): ReactNode => { const Ic = ICONES.find(([re]) => re.test(fold(nome)))?.[1] ?? BookOpen; return <Ic strokeWidth={largura} aria-hidden />; };
const VARN: Record<string, string> = { r: "vermelha", p: "preta", b: "branca" };
const VAR = ["r", "p", "b"] as const; // vermelha, preta, branca (em ciclo)
const ease = (x: number) => x * x * (3 - 2 * x);
const ABAS = [["todas", "Todas"], ["andamento", "Em andamento"], ["comecar", "A começar"], ["concluidas", "Concluídas"]] as const;
const pad = (n: number) => String(n).padStart(2, "0");

function Capa({ f, v }: { f: Fita; v: string }) {
  const arte = arteDe(f.nome);
  const [a, ...resto] = f.nome.split(" ");
  return (
    <span className="me-capa" data-v={v} style={{ backgroundImage: `url(/materias-arte/capa-${VARN[v]}.webp)` }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="me-capa-logo" data-v={v} src={v === "b" ? "/images/aprovum-logo-novo.png" : "/images/aprovum-logo-novo-claro.png"} alt="" />
      <span className="me-capa-arte" style={{ backgroundImage: arte ? `url(${arte})` : undefined }}>{!arte && iconeDe(f.nome, 1)}</span>
      <span className="me-capa-t" style={{ ["--nl" as string]: Math.max(...f.nome.split(" ").map((w) => w.length), 5) }}><b>{a}</b>{resto.length > 0 && <i>{resto.join(" ")}</i>}</span>
      <span className="me-capa-lema">Sua preparação.<br />Seu próximo cargo.</span>
      <span className="me-capa-p">{Math.round(f.pct)}%</span>
    </span>
  );
}

/** Estante de fitas 3D das matérias: a fita ativa gira e mostra a capa; clicar abre a ficha da matéria. */
export function MateriasEstante({ fitas, detalhe }: { fitas: Fita[]; detalhe: (f: Fita, fechar: () => void) => ReactNode }) {
  const [aba, setAba] = useState<(typeof ABAS)[number][0]>("todas");
  const lista = useMemo(() => fitas.filter((f) => aba === "todas" || (aba === "concluidas" ? f.pct >= 99.5 : aba === "comecar" ? f.pct < 0.5 : f.pct >= 0.5 && f.pct < 99.5)), [fitas, aba]);
  const n = lista.length;
  const copias = n ? (Math.ceil(24 / n) % 2 ? Math.ceil(24 / n) : Math.ceil(24 / n) + 1) : 1;
  const total = n * copias;
  const meio = Math.floor(copias / 2) * n;

  const palco = useRef<HTMLDivElement>(null);
  const fitaEl = useRef<Array<HTMLDivElement | null>>([]);
  const capaEl = useRef<Array<HTMLSpanElement | null>>([]);
  const est = useRef({ s: meio, T: meio, arr: false, x0: 0, T0: 0, moveu: 0, hover: -1, tx: 0, ty: 0, cx: 0, cy: 0, lift: [] as number[] });
  const [ativo, setAtivo] = useState(0);
  const [aberta, setAberta] = useState<{ f: Fita; r: DOMRect; v: string } | null>(null);
  const cursor = useRef<HTMLDivElement>(null);
  const [sobre, setSobre] = useState(false);

  // Troca de aba: recomeça no meio da estante.
  useEffect(() => { est.current.s = est.current.T = meio; }, [meio, aba]);

  useEffect(() => {
    if (!n) return;
    const reduz = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const e = est.current;
    let raf = 0, t0 = performance.now(), ult = -1, vivo = true, lastH = -1, ps = Infinity, pcx = Infinity, pcy = Infinity;
    const tick = (now: number) => {
      if (!vivo) return;
      const dt = Math.min(0.05, (now - t0) / 1000); t0 = now;
      const k = reduz ? 200 : e.arr ? 18 : 5.2;
      e.s += (e.T - e.s) * (1 - Math.exp(-k * dt));
      while (e.s > meio + n / 2) { e.s -= n; e.T -= n; e.x0 += 0; }
      while (e.s < meio - n / 2) { e.s += n; e.T += n; }
      e.cx += (e.tx - e.cx) * (1 - Math.exp(-8 * dt)); e.cy += (e.ty - e.cy) * (1 - Math.exp(-8 * dt));
      const pal = palco.current;
      const H = pal?.clientHeight ? Math.round(Math.min(pal.clientHeight * 0.74, pal.clientWidth * 0.62)) : 300;
      const ws = H * 142 / 840, d = H * 474 / 900, gap = H * 0.03;
      let tamanho = false;
      if (H !== lastH) { lastH = H; tamanho = true; pal?.style.setProperty("--H", `${H}px`); }
      const alvoLift = e.hover;
      let liftMov = false;
      for (let i = 0; i < total; i++) { const l = e.lift[i] ?? 0; const al = alvoLift === i ? 1 : 0; if (Math.abs(al - l) > 0.002) { liftMov = true; break; } }
      const parado = !tamanho && !liftMov && Math.abs(e.s - ps) < 0.00005 && Math.abs(e.cx - pcx) < 0.0005 && Math.abs(e.cy - pcy) < 0.0005;
      if (!parado) {
        ps = e.s; pcx = e.cx; pcy = e.cy;
        for (let i = 0; i < total; i++) {
          const el = fitaEl.current[i]; if (!el) continue;
          const r = i - e.s;
          if (Math.abs(r) > 7) { if (el.style.display !== "none") el.style.display = "none"; continue; }
          if (el.style.display === "none") el.style.display = "";
          const o = ease(Math.max(0, 1 - Math.abs(r)));
          const B = Math.sign(r) * ease(Math.min(1, Math.abs(r))) * 0.5;
          const x = r * (ws + gap) + (d - ws + 1.6 * gap) * B;
          const alvo = e.hover === i && o < 0.5 ? 1 : 0;
          e.lift[i] = (e.lift[i] ?? 0) + (alvo - (e.lift[i] ?? 0)) * (1 - Math.exp(-12 * dt));
          if (Math.abs(alvo - e.lift[i]!) < 0.002) e.lift[i] = alvo;
          const ry = -90 * o + e.cx * 9 * o, rx = e.cy * 6 * o;
          if (tamanho) { el.style.width = `${ws}px`; el.style.height = `${H}px`; el.style.marginLeft = `${-ws / 2}px`; el.style.marginTop = `${-H / 2}px`; el.style.setProperty("--ws", `${ws}px`); el.style.setProperty("--d", `${d}px`); }
          el.style.transform = `translate3d(${x.toFixed(2)}px, ${(-o * 0.025 * H - e.lift[i]! * 0.045 * H).toFixed(2)}px, ${(o * 0.2 * H).toFixed(2)}px) rotateX(${rx.toFixed(3)}deg) rotateY(${ry.toFixed(3)}deg) rotateZ(${(-4.5 * o).toFixed(3)}deg)`;
          const zi = String(100 - Math.round(Math.abs(r) * 10)); if (el.style.zIndex !== zi) el.style.zIndex = zi;
        }
      }
      const a = ((Math.round(e.s) % n) + n) % n;
      if (a !== ult) { ult = a; setAtivo(a); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { vivo = false; cancelAnimationFrame(raf); };
  }, [n, total, meio]);

  const ir = useCallback((d: number) => { est.current.T = Math.round(est.current.T) + d; }, []);
  const abrir = useCallback(() => {
    const idx = Math.round(est.current.s);
    const f = lista[((idx % n) + n) % n]; const el = capaEl.current[idx];
    if (f && el) setAberta({ f, r: el.getBoundingClientRect(), v: VAR[(((idx % n) + n) % n) % 3]! });
  }, [lista, n]);

  const onWheel = (ev: React.WheelEvent) => {
    const dx = Math.abs(ev.deltaX) > Math.abs(ev.deltaY) ? ev.deltaX : 0; // rolagem vertical continua rolando a página
    if (dx) est.current.T += dx / 260;
  };
  const onKey = (ev: React.KeyboardEvent) => {
    if (ev.key === "ArrowRight") { ev.preventDefault(); ir(1); } else if (ev.key === "ArrowLeft") { ev.preventDefault(); ir(-1); }
    else if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); abrir(); }
  };
  const onDown = (ev: React.PointerEvent) => { const e = est.current; e.arr = true; e.x0 = ev.clientX; e.T0 = e.T; e.moveu = 0; };
  const onMove = (ev: React.PointerEvent) => {
    const e = est.current, b = palco.current!.getBoundingClientRect();
    e.tx = ((ev.clientX - b.left) / b.width - 0.5) * 2; e.ty = ((ev.clientY - b.top) / b.height - 0.5) * 2;
    if (cursor.current) cursor.current.style.transform = `translate3d(${ev.clientX - b.left}px, ${ev.clientY - b.top}px, 0)`;
    if (e.arr) { const dx = ev.clientX - e.x0; e.moveu = Math.max(e.moveu, Math.abs(dx)); e.T = e.T0 - dx / (b.width / 7); }
  };
  const onUp = () => { const e = est.current; e.arr = false; if (e.moveu > 6) e.T = Math.round(e.T); };
  const f = lista[ativo] ?? null;

  return (
    <section className="me" aria-label="Estante de matérias">
      <div className="me-abas" role="tablist" aria-label="Filtrar matérias">
        {ABAS.map(([k, rot], i) => (
          <button key={k} role="tab" type="button" aria-selected={aba === k} onClick={() => setAba(k)} data-on={aba === k ? 1 : undefined} data-i={i}>{rot}</button>
        ))}
        <i className="me-ind" style={{ ["--i" as string]: ABAS.findIndex(([k]) => k === aba) }} aria-hidden />
      </div>

      {n === 0 ? <p className="me-vazio">Nenhuma matéria nesta aba.</p> : (
        <div
          ref={palco} className="me-palco" tabIndex={0} role="group" aria-roledescription="carrossel" aria-label="Fitas das matérias. Use as setas para trocar e Enter para abrir."
          onKeyDown={onKey} onWheel={onWheel} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
          onPointerLeave={() => { est.current.hover = -1; est.current.tx = est.current.ty = 0; setSobre(false); }}
        >
          <div className="me-cena">
            {Array.from({ length: total }, (_, i) => {
              const fi = lista[i % n]!;
              const v = VAR[(i % n) % 3]!;
              return (
                <div
                  key={`${aba}-${i}`} ref={(el) => { fitaEl.current[i] = el; }} className="me-fita" data-v={v}
                  onPointerEnter={() => { est.current.hover = i; setSobre(Math.abs(i - est.current.s) < 0.5); }}
                  onClick={() => { if (est.current.moveu > 6) return; if (Math.abs(i - est.current.s) < 0.5) abrir(); else est.current.T = i; }}
                >
                  <span className="me-sp" style={{ backgroundImage: `url(/materias-arte/lombada-${VARN[v]}.webp)` }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img data-v={v} src={v === "b" ? "/images/aprovum-logo-novo.png" : "/images/aprovum-logo-novo-claro.png"} alt="" />
                    <b data-w={fi.nome.length > 13 && fi.nome.includes(" ") ? 2 : 1} style={{ ["--n" as string]: fi.nome.length > 13 && fi.nome.includes(" ") ? Math.ceil(fi.nome.length / 2) + 1 : fi.nome.length }}>{fi.nome}</b>{iconeDe(fi.nome, 1.4)}<em>{Math.round(fi.pct)}%</em>
                  </span>
                  <span className="me-cv" ref={(el) => { capaEl.current[i] = el; }}><Capa f={fi} v={v} /></span>
                  <span className="me-lado" /><span className="me-fundo" />
                </div>
              );
            })}
          </div>
          <div ref={cursor} className="me-cursor" data-sobre={sobre ? 1 : undefined} aria-hidden><span>ABRIR</span></div>
        </div>
      )}

      {f && (
        <div className="me-leg">
          <div className="me-cap" key={f.id} aria-live="polite">
            <p className="me-ln"><span>{pad(ativo + 1)} / {pad(n)}</span></p>
            <h2 className="me-ln"><span>{f.nome}</span></h2>
            <p className="me-ln me-sub"><span>{f.topicos} {f.feitos != null ? "tópicos" : "assuntos"} · {f.aulas} aulas · {Math.round(f.pct)}% concluído</span></p>
          </div>
          <div className="me-nav">
            <button type="button" onClick={() => ir(-1)} aria-label="Matéria anterior"><ArrowLeft size={18} aria-hidden /></button>
            <button type="button" className="me-abrir" onClick={abrir}>Abrir matéria</button>
            <button type="button" onClick={() => ir(1)} aria-label="Próxima matéria"><ArrowRight size={18} aria-hidden /></button>
          </div>
        </div>
      )}

      {aberta && <Ficha f={aberta.f} r={aberta.r} v={aberta.v} onFechar={() => setAberta(null)}>{detalhe(aberta.f, () => setAberta(null))}</Ficha>}
    </section>
  );
}

/** Livro 3D de verdade: capa, lombada, bordas de página e fundo; gira sozinho, balança com o dedo/mouse e pode ser arrastado. */
function Livro3D({ f, v }: { f: Fita; v: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!; const host = el.parentElement!.parentElement!;
    const reduz = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const e = { ry: -100, rx: 8, ty: -10, tx: -5, dy: 0, dx: 0, arr: false, x0: 0, y0: 0, dy0: 0, dx0: 0, ult: 0 };
    let raf = 0, vivo = true; const t0 = performance.now(); let tp = t0;
    const tick = (now: number) => {
      if (!vivo) return;
      if (document.hidden) { tp = now; raf = requestAnimationFrame(tick); return; }
      const dt = Math.min(0.05, (now - tp) / 1000); tp = now; const t = (now - t0) / 1000;
      const idle = e.arr || now - e.ult < 1800 ? 0 : 1;
      const alvoY = reduz ? -22 : e.ty + e.dy + idle * Math.sin(t * 0.6) * 34, alvoX = reduz ? -4 : e.tx + e.dx + idle * Math.cos(t * 0.55) * 3;
      const k = e.arr ? 18 : t < 1.4 ? 3.2 : 5.5;
      e.ry += (alvoY - e.ry) * (1 - Math.exp(-k * dt)); e.rx += (alvoX - e.rx) * (1 - Math.exp(-k * dt));
      const flut = reduz ? 0 : Math.sin(t * 1.3) * 6;
      el.style.transform = `translate3d(0, ${flut.toFixed(2)}px, 0) rotateX(${e.rx.toFixed(2)}deg) rotateY(${e.ry.toFixed(2)}deg)`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const down = (ev: PointerEvent) => { if ((ev.target as HTMLElement).closest("button,a")) return; e.arr = true; e.x0 = ev.clientX; e.y0 = ev.clientY; e.dy0 = e.dy; e.dx0 = e.dx; };
    const move = (ev: PointerEvent) => { if (!e.arr) return; e.dy = e.dy0 + (ev.clientX - e.x0) * 0.45; e.dx = Math.max(-25, Math.min(25, e.dx0 - (ev.clientY - e.y0) * 0.2)); };
    const up = () => { if (e.arr) { e.arr = false; e.ult = performance.now(); e.ty += e.dy; e.dy = 0; e.tx += e.dx; e.dx = 0; e.tx = Math.max(-15, Math.min(15, e.tx)); } };
    host.addEventListener("pointerdown", down); window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
    return () => { vivo = false; cancelAnimationFrame(raf); host.removeEventListener("pointerdown", down); window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); };
  }, []);
  const longo = f.nome.length > 13 && f.nome.includes(" ");
  const logo = v === "b" ? "/images/aprovum-logo-novo.png" : "/images/aprovum-logo-novo-claro.png";
  return (
    <div className="l3-cena">
      <div ref={ref} className="l3" data-v={v}>
        <div className="l3-f l3-frente"><Capa f={f} v={v} /></div>
        <div className="l3-f l3-fundo" style={{ backgroundImage: `url(/materias-arte/capa-${VARN[v]}.webp)` }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img data-v={v} src={logo} alt="" />
        </div>
        <div className="l3-f l3-lomb">
          <span className="me-sp l3-sp" style={{ backgroundImage: `url(/materias-arte/lombada-${VARN[v]}.webp)` }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img data-v={v} src={logo} alt="" />
            <b data-w={longo ? 2 : 1} style={{ ["--n" as string]: longo ? Math.ceil(f.nome.length / 2) + 1 : f.nome.length }}>{f.nome}</b>{iconeDe(f.nome, 1.4)}
          </span>
        </div>
        <div className="l3-f l3-pag" />
        <div className="l3-f l3-topo" />
        <div className="l3-f l3-base" />
      </div>
      <i className="l3-chao" aria-hidden />
    </div>
  );
}

/** Folha de papel que cresce a partir da capa; o pôster entra como mancha de tinta. */
function Ficha({ f, r, v, onFechar, children }: { f: Fita; r: DOMRect; v: string; onFechar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const fechando = useRef(false);
  const livro = useRef<HTMLDivElement>(null);
  const ini = `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px round 4px)`;

  useEffect(() => {
    const el = ref.current!; const antes = document.body.style.overflow; document.body.style.overflow = "hidden";
    const reduz = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduz) el.animate([{ clipPath: ini, transform: "rotate(-4.5deg)" }, { clipPath: "inset(0px 0px 0px 0px round 0px)", transform: "rotate(0deg)" }], { duration: 1050, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" });
    const lv = livro.current;
    if (lv && !reduz) {
      const b = lv.getBoundingClientRect();
      const sx = r.width / b.width, sy = r.height / b.height;
      lv.animate([{ transformOrigin: "0 0", transform: `translate(${r.left - b.left}px, ${r.top - b.top}px) scale(${sx}, ${sy}) rotate(-4.5deg)` }, { transformOrigin: "0 0", transform: "translate(0,0) scale(1) rotate(0deg)" }], { duration: 1050, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" });
    }
    el.focus({ preventScroll: true });
    return () => { document.body.style.overflow = antes; };
  }, [ini, r]);

  const fechar = useCallback(() => {
    const el = ref.current; if (!el || fechando.current) return; fechando.current = true;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return onFechar();
    el.classList.add("me-sai");
    // o texto da ficha some logo (não fica um cartão com outro design encolhendo) e o livro volta voando para a lombada de onde saiu
    el.querySelectorAll<HTMLElement>(".me-corpo, .me-x").forEach((n) => n.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 70, easing: "linear", fill: "both" }));
    el.animate([{ backgroundColor: "rgba(0,0,0,1)" }, { backgroundColor: "rgba(0,0,0,0)" }], { duration: 420, easing: "ease-out", fill: "both" });
    const lv = livro.current;
    if (lv) {
      const b = lv.getBoundingClientRect();
      lv.animate([{ transformOrigin: "0 0", transform: "translate(0,0) scale(1) rotate(0deg)" }, { transformOrigin: "0 0", transform: `translate(${r.left - b.left}px, ${r.top - b.top}px) scale(${r.width / b.width}, ${r.height / b.height}) rotate(-4.5deg)` }], { duration: 850, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" });
    }
    el.animate([{ clipPath: "inset(0px 0px 0px 0px round 0px)", transform: "rotate(0deg)" }, { clipPath: ini, transform: "rotate(-4.5deg)" }], { duration: 850, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" }).finished.then(onFechar, onFechar);
  }, [ini, onFechar, r]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") fechar(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [fechar]);

  return createPortal(
    <div ref={ref} className="me-ficha" role="dialog" aria-modal="true" aria-label={f.nome} tabIndex={-1} style={{ ["--h" as string]: f.hue }}>
      <button type="button" className="me-x" onClick={fechar} aria-label="Fechar"><X size={20} aria-hidden /></button>
      <div className="me-fx">
        <div className="me-poster"><div ref={livro} className="me-livro"><Livro3D f={f} v={v} /></div></div>
        <div className="me-corpo">
          <p className="me-kick"><span>Matéria</span></p>
          <h2 className="me-tit"><span>{f.nome}</span></h2>
          <p className="me-meta"><span>{f.feitos != null ? `${f.feitos}/${f.topicos} tópicos concluídos` : `${f.topicos} assuntos`} · {f.aulas} aulas · {Math.round(f.pct)}% concluído</span></p>
          <div className="me-bar" role="progressbar" aria-valuenow={Math.round(f.pct)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${f.pct}%` }} /></div>
          <div className="me-det">{children}</div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
