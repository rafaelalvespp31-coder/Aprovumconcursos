"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { gsap } from "@/motion/gsap";
import type { QuizTopicSummary } from "@/server/services/quiz";
import { TIPOS_PERGUNTA, type TipoPergunta } from "@/domain/quiz/tipos";

const MAX = 14, CASAS = 84, TONS = ["laca", "osso", "verm"] as const;
const calmo = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** As missões são cartas: uma casa por dispositivo da lei, acesa quando dominada. Arrastar joga a carta para o fundo do baralho. */
export function Baralho({ topics, mastered, atualId, tipo, ocupado, onJogar, onTodos }: { topics: QuizTopicSummary[]; mastered: Map<string, number>; atualId: string; tipo: TipoPergunta; ocupado: boolean; onJogar: (id: string, tipo: TipoPergunta, origem: DOMRect | null) => void; onTodos: () => void }) {
  const cartas = useMemo(() => {
    const p = (t: QuizTopicSummary) => t.mastered / Math.max(1, t.total);
    return [...topics].sort((a, b) => Number(b.id === atualId) - Number(a.id === atualId) || p(a) - p(b)).slice(0, MAX);
    // a ordem só muda quando a matéria em jogo muda, para as cartas não trocarem de lugar no meio da rodada
  }, [topics, atualId]);
  const [topo, setTopo] = useState(0), [tipoSel, setTipoSel] = useState<TipoPergunta>(tipo);
  const mesa = useRef<HTMLDivElement>(null), els = useRef<(HTMLDivElement | null)[]>([]), arr = useRef<{ x: number; y: number; t: number; dx: number; vai: boolean } | null>(null), n = cartas.length, k = ((topo % n) + n) % n;

  const arruma = useCallback((k0: number, dur = 0.7) => {
    els.current.slice(0, n).forEach((el, i) => {
      if (!el) return; const d = (i - k0 + n) % n, v = Math.min(d, 4), p = { x: v * 13, y: v * -13, z: -v * 46, rotationZ: v * 2.1, rotationY: 0, rotationX: 0, autoAlpha: d > 3 ? 0 : 1 };
      el.style.zIndex = String(50 - d); el.inert = d !== 0; if (calmo() || !dur) gsap.set(el, p); else gsap.to(el, { ...p, duration: dur, delay: v * 0.03, ease: "back.out(1.5)", overwrite: true });
    });
  }, [n]);
  useEffect(() => { arruma(0, 0); }, [arruma]);
  useEffect(() => {
    const m = mesa.current; if (!m || calmo()) return;
    // o baralho é dado na mesa quando aparece
    const io = new IntersectionObserver(([e]) => { if (!e?.isIntersecting) return; io.disconnect(); els.current.slice(0, Math.min(4, n)).forEach((el, i) => { if (el) gsap.from(el, { y: 420, x: -120 + i * 60, rotationZ: -26 + i * 14, duration: 0.95, delay: (3 - i) * 0.09, ease: "power4.out" }); }); }, { threshold: 0.2 });
    io.observe(m); return () => io.disconnect();
  }, [n]);

  const passa = useCallback((lado: 1 | -1, v = 1) => {
    if (n < 2) return; const el = els.current[k];
    if (lado === -1) { const novo = (k - 1 + n) % n, e2 = els.current[novo]; setTopo(novo); if (e2 && !calmo()) { gsap.killTweensOf(e2); e2.style.zIndex = "60"; gsap.set(e2, { x: -460, y: 40, z: 40, rotationZ: -24, autoAlpha: 1 }); } arruma(novo); return; }
    const novo = (k + 1) % n; setTopo(novo);
    if (!el || calmo()) { arruma(novo, 0); return; }
    const dir = Number(gsap.getProperty(el, "x")) < 0 ? -1 : 1;
    els.current.forEach((o) => { if (o !== el) o?.style.setProperty("--n", "0"); });
    gsap.to(el, { x: dir * 470, y: "+=30", rotationZ: dir * 26, duration: 0.3 / Math.min(1.6, Math.max(0.8, v)), ease: "power2.in", overwrite: true, onComplete: () => { gsap.set(el, { autoAlpha: 0 }); arruma(novo, 0.6); } });
    els.current.forEach((o, i) => { const d = (i - novo + n) % n; if (o && o !== el && d < 4) { o.style.zIndex = String(49 - d); gsap.to(o, { x: d * 13, y: d * -13, z: -d * 46, rotationZ: d * 2.1, rotationY: 0, rotationX: 0, autoAlpha: 1, duration: 0.6, delay: 0.08, ease: "back.out(1.6)", overwrite: true }); } });
  }, [arruma, k, n]);

  const baixo = (e: PointerEvent) => { if (e.button === 0 && n > 1) arr.current = { x: e.clientX, y: e.clientY, t: performance.now(), dx: 0, vai: false }; };
  const move = (e: PointerEvent) => {
    const a = arr.current, el = els.current[k]; if (!el) return;
    if (!a) { if (e.pointerType === "mouse" && !calmo()) { const q = el.getBoundingClientRect(), x = (e.clientX - q.left) / q.width - 0.5, y = (e.clientY - q.top) / q.height - 0.5; gsap.to(el, { rotationY: x * 14, rotationX: -y * 12, duration: 0.5, ease: "power2.out", overwrite: "auto" }); } return; }
    const dx = e.clientX - a.x; if (!a.vai && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - a.y)) { a.vai = true; mesa.current?.setPointerCapture(e.pointerId); }
    if (!a.vai) return; a.dx = dx; gsap.set(el, { x: dx, y: Math.abs(dx) * 0.06, rotationZ: dx * 0.055, rotationY: dx * 0.07 });
  };
  const solta = () => { const a = arr.current; arr.current = null; if (!a?.vai) return; const v = Math.abs(a.dx) / Math.max(1, performance.now() - a.t); if (Math.abs(a.dx) > 92 || v > 0.55) passa(1, v * 1.6); else arruma(k); };
  const c = cartas[k]!;

  return (
    <section className="jg-baralho" aria-labelledby="jg-missoes">
      <h2 id="jg-missoes">Escolha sua missão</h2>
      <div className="jg-tipos" role="radiogroup" aria-label="Tipo de pergunta">
        {TIPOS_PERGUNTA.map((t) => <button key={t.id} type="button" role="radio" aria-checked={tipoSel === t.id} onClick={() => setTipoSel(t.id)}>{t.rotulo}</button>)}
      </div>
      <div ref={mesa} className="jg-mesa" onPointerDown={baixo} onPointerMove={move} onPointerUp={solta} onPointerCancel={solta} onPointerLeave={(e) => { if (e.pointerType === "mouse" && !arr.current) arruma(k); }}>
        {cartas.map((t, i) => {
          const m = Math.min(t.total, mastered.get(t.id) ?? t.mastered), casas = Math.min(CASAS, t.total), acesas = Math.round((m / Math.max(1, t.total)) * casas), sigla = t.lawCode ?? t.discipline.slice(0, 2).toUpperCase();
          return (
            <div key={t.id} ref={(e) => { els.current[i] = e; }} className="jg-carta" data-tom={TONS[i % 3]} style={{ zIndex: 50 - i }}>
              <span className="jg-sigla" aria-hidden="true" style={{ "--l": Math.max(2, sigla.length) } as React.CSSProperties}>{sigla}</span>
              <div className="jg-casas" role="img" aria-label={`${m} de ${t.total} dispositivos dominados`} style={{ "--c": casas > 48 ? 14 : casas > 20 ? 10 : 7 } as React.CSSProperties}>{Array.from({ length: casas }, (_, j) => <i key={j} data-on={j < acesas ? "" : undefined} />)}</div>
              <div className="jg-carta-t"><h3>{t.title}</h3><p>{t.discipline}</p></div>
              <span className="jg-conta"><b>{m}</b>/{t.total}</span>
            </div>
          );
        })}
      </div>
      <div className="jg-mesa-acoes">
        <button type="button" className="jg-seta" onClick={() => passa(-1)} aria-label="Missão anterior" disabled={n < 2}><ArrowLeft aria-hidden /></button>
        <button type="button" className="jg-tecla jg-verm" disabled={ocupado} onClick={() => onJogar(c.id, tipoSel, els.current[k]?.getBoundingClientRect() ?? null)}>{ocupado ? "Preparando…" : "Jogar esta"}</button>
        <button type="button" className="jg-seta" onClick={() => passa(1)} aria-label="Próxima missão" disabled={n < 2}><ArrowRight aria-hidden /></button>
      </div>
      <p className="patio-sr" aria-live="polite">{`${c.title}, ${c.discipline}`}</p>
      <button type="button" className="jg-liso" onClick={onTodos}>{topics.length > n ? `Ver todos os ${topics.length} temas` : "Buscar tema ou matéria"}</button>
    </section>
  );
}
