"use client";

import { ArrowDown, MessageCircle } from "lucide-react";
import "@fontsource/oxanium/latin-500.css";
import "@fontsource/oxanium/latin-700.css";
import "@fontsource/oxanium/latin-800.css";
import "./mentor-view.css";
import type { MentorLesson, MentorResult } from "@/domain/mentor/engine";
import type { VisibleRecommendation } from "@/domain/mentor/history";
import type { MentorNotice } from "./types";
import { MentorChat } from "./mentor-chat";
import { MentorPriorities } from "./mentor-priorities";
import { EquipeChat } from "./equipe-chat";
import { MentorGoalPlan } from "./mentor-goal-plan";
import type { StudyPlan } from "@/domain/mentor/plan";
import { useEffect, useRef, useState } from "react";

/** Página do Mentor em tela cheia: as prioridades (com o motivo) e o assistente guiado lado a lado. */
export function MentorView({
  name,
  result,
  visible,
  lessons,
  notices = [],
  goal: goal0 = null,
  plan: plan0 = null,
  base = "",
  demo = false,
}: {
  name: string | null;
  result: MentorResult;
  visible: VisibleRecommendation[];
  lessons: MentorLesson[];
  notices?: MentorNotice[];
  goal?: { contest: string; semEdital?: boolean } | null;
  plan?: StudyPlan | null;
  base?: string;
  demo?: boolean;
}) {
  const [gp, setGp] = useState<{ goal: { contest: string; semEdital?: boolean } | null; plan: StudyPlan | null }>({ goal: goal0, plan: plan0 });
  const raiz = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLElement>(null);
  // Desempenho: o herói só anima enquanto está na tela; o ponteiro move a cena num único quadro por vez (rAF)
  useEffect(() => {
    const h = hero.current;
    if (!h) return;
    const io = new IntersectionObserver(([e]) => { h.dataset.vis = e?.isIntersecting ? "1" : "0"; }, { rootMargin: "80px" });
    io.observe(h);
    let raf = 0, nx = 0, ny = 0;
    const flush = () => { raf = 0; h.style.setProperty("--mx", nx.toFixed(3)); h.style.setProperty("--my", ny.toFixed(3)); };
    const mover = (ev: PointerEvent) => {
      if (ev.pointerType === "touch") return;
      const r = h.getBoundingClientRect();
      nx = ((ev.clientX - r.left) / r.width - 0.5) * 2;
      ny = ((ev.clientY - r.top) / r.height - 0.5) * 2;
      if (!raf) raf = requestAnimationFrame(flush);
    };
    const sair = () => { nx = 0; ny = 0; if (!raf) raf = requestAnimationFrame(flush); };
    h.addEventListener("pointermove", mover, { passive: true });
    h.addEventListener("pointerleave", sair, { passive: true });
    return () => { io.disconnect(); h.removeEventListener("pointermove", mover); h.removeEventListener("pointerleave", sair); if (raf) cancelAnimationFrame(raf); };
  }, []);
  const ir = (id: string) => (ev: React.MouseEvent) => {
    ev.preventDefault();
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  };
  return (
    <div ref={raiz} className="mtr" data-testid="mentor-pagina">
      <header ref={hero} className="mtr-hero" data-vis="1">
        <span className="mtr-hero-grade" aria-hidden />
        <span className="mtr-hero-linha" aria-hidden />
        <span className="mtr-robo" aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element -- arte do robô do Mentor (fundo transparente) */}
          <img src="/home/mentor-robo.webp" alt="" width={540} height={420} decoding="async" fetchPriority="high" draggable={false} />
          <span className="mtr-robo-olho" />
        </span>
        <div className="mtr-hero-txt">
          <p className="mtr-eyebrow"><span className="mtr-ponto" aria-hidden />Mentor IA · online</p>
          <h1>Seu Mentor <em>APROVUM</em></h1>
          <p className="mtr-lede">
            {name ? `${name}, eu` : "Eu"} acompanho o seu progresso real (aulas, questões, revisões e cadernos) e digo o que fazer a seguir, sempre com o motivo.
          </p>
          <div className="mtr-acoes">
            <a className="mtr-btn mtr-btn-p" href="#mentor-chat" onClick={ir("mentor-chat")}><MessageCircle aria-hidden />Conversar agora</a>
            <a className="mtr-btn mtr-btn-g" href="#mentor-prioridades" onClick={ir("mentor-prioridades")}><ArrowDown aria-hidden />Ver prioridades</a>
          </div>
        </div>
        <div className="mtr-esfera" aria-hidden>
          <span className="mtr-esf-halo" /><span className="mtr-esf-anel" /><span className="mtr-esf-anel mtr-esf-anel2" />
          <span className="mtr-esf">
            {/* eslint-disable-next-line @next/next/no-img-element -- esfera (vidro e anel giram) */}
            <img className="mtr-esf-vidro-img" src="/home/mentor-esfera-v2.webp" alt="" width={560} height={560} decoding="async" draggable={false} />
            {/* eslint-disable-next-line @next/next/no-img-element -- logo parada no centro */}
            <img className="mtr-esf-logo" src="/home/mentor-logo.webp" alt="" width={394} height={229} decoding="async" draggable={false} />
            <span className="mtr-esf-gloss" /><span className="mtr-esf-luz" />
          </span>
        </div>
      </header>

      <section className="mtr-card mtr-solta" style={{ "--i": 1 } as React.CSSProperties} aria-label="Seu concurso e plano de estudo">
        <MentorGoalPlan goal={gp.goal} plan={gp.plan} name={name} onChange={(g, p) => setGp({ goal: g, plan: p })} />
      </section>

      <section id="equipe" className="mtr-card mtr-solta scroll-mt-20" style={{ "--i": 2 } as React.CSSProperties} aria-label="Fale com a nossa Equipe">
        <EquipeChat tema="claro" />
      </section>

      <div className="mtr-grade">
        <section className="mtr-card mtr-rev mtr-escuro" aria-labelledby="mentor-prioridades">
          <h2 id="mentor-prioridades" className="mtr-h2"><span className="mtr-n" aria-hidden>01</span>Suas prioridades</h2>
          <MentorPriorities result={result} visible={visible} notices={notices} base={base} demo={demo} />
        </section>
        <section className="mtr-card mtr-rev mtr-chat" aria-labelledby="mentor-chat">
          <h2 id="mentor-chat" className="mtr-h2"><span className="mtr-n" aria-hidden>02</span>Converse com o Mentor</h2>
          <MentorChat result={result} visible={visible} lessons={lessons} plan={gp.plan} base={base} />
        </section>
      </div>
    </div>
  );
}
