"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowDown, ArrowRight } from "lucide-react";
import { createEngine } from "./engine";
import { HomeCards } from "./home-cards";
import { ASSETS } from "./assets";
import "./aprovum-home.css";

/**
 * Página inicial APROVUM: experiência cinematográfica de rolagem.
 * Um canvas Three.js fixo (atrás) + quatro cenas de texto (na frente) + seis cards funcionais.
 * A rolagem comanda a coreografia 3D (poses em poses.ts, motor em engine.ts); rolar para cima reverte tudo.
 */
export function AprovumHome({ loggedIn }: { loggedIn: boolean }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    if (!root || !stage) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    const lowPower = (navigator.hardwareConcurrency ?? 8) <= 4 || (mem !== undefined && mem <= 4) || (window.matchMedia("(pointer: coarse)").matches && window.innerWidth < 760);

    const scenes = Array.from(root.querySelectorAll<HTMLElement>("[data-scene]"));
    let tops: number[] = [0, 1, 2, 3, 4];
    const measure = () => {
      const y = window.scrollY;
      const t = scenes.map((s) => s.getBoundingClientRect().top + y);
      const last = scenes[scenes.length - 1]!;
      const lastTop = t[t.length - 1] ?? 0;
      // 5º keyframe: final da cena do Mentor (painel), com o conteúdo ainda fixo na tela.
      t.push(lastTop + Math.max(1, last.offsetHeight - window.innerHeight));
      tops = t;
    };
    measure();

    // ---- revelação progressiva (IntersectionObserver), reversível ----
    let io: IntersectionObserver | null = null;
    let revealed = false;
    const startReveal = () => {
      if (revealed) return;
      revealed = true;
      root.dataset.go = "1";
      io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) e.target.classList.toggle("is-in", e.isIntersecting);
        },
        { rootMargin: "0px 0px -3% 0px", threshold: 0.1 },
      );
      root.querySelectorAll(".ah-rv").forEach((el) => io!.observe(el));
    };
    const failSafe = window.setTimeout(startReveal, 3500);

    // ---- motor 3D ----
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    stage.appendChild(canvas);
    const engine = createEngine({
      canvas,
      host: stage,
      tops: () => tops,
      reduced,
      lowPower,
      assets: ASSETS,
      onReady: () => {
        root.dataset.gl = "on";
        startReveal();
      },
      onFail: () => {
        root.dataset.gl = "off";
        startReveal();
      },
    });
    let lastK = -1;
    engine.setProgressListener((kf) => {
      root.style.setProperty("--kf", kf.toFixed(3));
      const k = Math.min(3, Math.round(kf));
      if (k !== lastK) {
        lastK = k;
        root.dataset.k = String(k);
      }
    });

    const onResize = () => { measure(); engine.kick(); };
    const ro = new ResizeObserver(onResize);
    ro.observe(root);
    window.addEventListener("load", onResize);

    return () => {
      window.clearTimeout(failSafe);
      window.removeEventListener("load", onResize);
      ro.disconnect();
      io?.disconnect();
      engine.destroy();
      canvas.remove();
    };
  }, []);

  const go = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    const el = document.getElementById(id);
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  };

  const entrar = loggedIn ? (
    <Link href="/painel" className="ah-btn ah-btn-red ah-btn-sm">Ir para o painel</Link>
  ) : (
    <>
      <Link href="/entrar" className="ah-btn ah-btn-ghost ah-btn-sm">Entrar</Link>
      <Link href="/cadastro" className="ah-btn ah-btn-red ah-btn-sm ah-hide-s">Criar conta</Link>
    </>
  );

  return (
    <div ref={rootRef} className="ah" data-gl="pending" data-k="0">
      <div className="ah-bg" aria-hidden />
      <div ref={stageRef} className="ah-stage" aria-hidden />

      <header className="ah-nav">
        <Link href="/" className="ah-logo" aria-label="APROVUM Concursos — início">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/aprovum-logo-novo.png" alt="APROVUM Concursos" width={1000} height={542} decoding="async" />
        </Link>
        <nav className="ah-links" aria-label="Seções da página">
          <a href="#concursos-cena" onClick={go("concursos-cena")}>Concursos</a>
          <a href="#preparacao" onClick={go("preparacao")}>Preparação</a>
          <a href="#mentor-cena" onClick={go("mentor-cena")}>Mentor</a>
          <a href="#recursos" onClick={go("recursos")}>Recursos</a>
        </nav>
        <div className="ah-acoes">{entrar}</div>
      </header>

      <nav className="ah-dots" aria-label="Cenas">
        {([
          ["inicio", "Abertura"],
          ["concursos-cena", "Concursos"],
          ["preparacao", "Preparação"],
          ["mentor-cena", "Inteligência"],
        ] as const).map(([id, label], i) => (
          <a key={id} href={`#${id}`} onClick={go(id)} aria-label={label} data-i={i}><span /></a>
        ))}
      </nav>

      <main id="conteudo">
        {/* ───────────── CENA 1 — HERO ───────────── */}
        <section id="inicio" className="ah-scene ah-s0" data-scene aria-labelledby="h-hero">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="ah-fb" src={ASSETS.hero} alt="" aria-hidden loading="lazy" decoding="async" />
          <div className="ah-copy">
            <p className="ah-eyebrow ah-rv" style={{ "--d": "0.55s" } as React.CSSProperties}><i />APROVUM CONCURSOS</p>
            <h1 id="h-hero" className="ah-h ah-rv" style={{ "--d": "0.7s" } as React.CSSProperties}>
              <span>SEU PRÓXIMO PASSO</span>
              <span>É A <b>APROVAÇÃO.</b></span>
            </h1>
            <p className="ah-p ah-rv" style={{ "--d": "0.9s" } as React.CSSProperties}>Uma nova maneira de estudar, evoluir e conquistar sua vaga no serviço público.</p>
            <div className="ah-cta ah-rv" style={{ "--d": "1.1s" } as React.CSSProperties}>
              <Link href={loggedIn ? "/painel" : "/cadastro"} className="ah-btn ah-btn-red">COMEÇAR A ESTUDAR <ArrowRight aria-hidden /></Link>
              <a href="#concursos-cena" onClick={go("concursos-cena")} className="ah-btn ah-btn-ghost">CONHECER A APROVUM</a>
            </div>
          </div>
          <a href="#concursos-cena" onClick={go("concursos-cena")} className="ah-scroll ah-rv" style={{ "--d": "1.5s" } as React.CSSProperties} aria-label="Role para continuar">
            <span>ROLE</span><i><ArrowDown aria-hidden /></i>
          </a>
        </section>

        {/* ───────────── CENA 2 — CONCURSOS ───────────── */}
        <section id="concursos-cena" className="ah-scene ah-s1" data-scene aria-labelledby="h-conc">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="ah-fb" src={ASSETS.concursos} alt="" aria-hidden loading="lazy" decoding="async" />
          <div className="ah-copy">
            <p className="ah-eyebrow ah-rv"><i />02 · CONCURSOS</p>
            <h2 id="h-conc" className="ah-h ah-rv">
              <span>ENCONTRE O CONCURSO</span>
              <span>QUE VAI <b>MUDAR SUA HISTÓRIA.</b></span>
            </h2>
            <p className="ah-p ah-rv">Descubra oportunidades, acompanhe editais e escolha a carreira que deseja conquistar.</p>
            <ul className="ah-tags ah-rv" aria-label="Carreiras">
              <li>Polícia Federal</li><li>Polícia Civil</li><li>Polícia Penal</li><li>Tribunais</li><li>Carreiras públicas</li>
            </ul>
            <Link href="/concursos" className="ah-link ah-rv">Ver concursos <ArrowRight aria-hidden /></Link>
          </div>
        </section>

        {/* ───────────── CENA 3 — PREPARAÇÃO ───────────── */}
        <section id="preparacao" className="ah-scene ah-s2" data-scene aria-labelledby="h-prep">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="ah-fb" src={ASSETS.materias} alt="" aria-hidden loading="lazy" decoding="async" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="ah-fb ah-fb2" src={ASSETS.questoes} alt="" aria-hidden loading="lazy" decoding="async" />
          <div className="ah-copy">
            <p className="ah-eyebrow ah-rv"><i />03 · PREPARAÇÃO</p>
            <h2 id="h-prep" className="ah-h ah-rv">
              <span>ESTUDE COM ESTRATÉGIA.</span>
              <span><b>EVOLUA COM INTELIGÊNCIA.</b></span>
            </h2>
            <p className="ah-p ah-rv">Conteúdos organizados, disciplinas, questões e simulados para transformar sua preparação em resultados.</p>
            <div className="ah-duo ah-rv">
              <Link href="/nova-trilha?modo=lista" className="ah-link">Matérias <ArrowRight aria-hidden /></Link>
              <Link href="/questoes" className="ah-link">Questões e simulados <ArrowRight aria-hidden /></Link>
            </div>
          </div>
        </section>

        {/* ───────────── CENA 4 — INTELIGÊNCIA ───────────── */}
        <section id="mentor-cena" className="ah-scene ah-s3" data-scene aria-labelledby="h-ment">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="ah-fb" src={ASSETS.esfera} alt="" aria-hidden loading="lazy" decoding="async" />
          <div className="ah-pin">
            <div className="ah-copy ah-copy-c">
              <p className="ah-eyebrow ah-rv"><i />04 · INTELIGÊNCIA APROVUM</p>
              <h2 id="h-ment" className="ah-h ah-rv"><span>VOCÊ NÃO ESTUDA <b>SOZINHO.</b></span></h2>
              <p className="ah-p ah-rv">Conheça o Mentor Aprovum, seu assistente inteligente para orientar, explicar, acompanhar e potencializar sua preparação.</p>
              <div className="ah-cta ah-rv">
                <Link href="/mentor" className="ah-btn ah-btn-red">CONHECER O MENTOR <ArrowRight aria-hidden /></Link>
              </div>
            </div>
          </div>
        </section>

        <HomeCards />

        <footer className="ah-foot">
          <div className="ah-foot-in">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/aprovum-logo-novo.png" alt="APROVUM Concursos" width={1000} height={542} loading="lazy" decoding="async" />
            <nav aria-label="Rodapé">
              <Link href="/termos">Termos</Link>
              <Link href="/privacidade">Privacidade</Link>
              <Link href="/cookies">Cookies</Link>
              <Link href="/reembolso">Reembolso</Link>
            </nav>
            <p>© {new Date().getFullYear()} APROVUM Concursos</p>
          </div>
        </footer>
      </main>
    </div>
  );
}
