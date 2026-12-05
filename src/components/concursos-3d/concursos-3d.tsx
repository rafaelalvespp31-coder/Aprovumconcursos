"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import "@fontsource-variable/sora";
import "@fontsource/oxanium/latin-700.css";
import "@fontsource/oxanium/latin-800.css";
import "@fontsource-variable/geist";
import "./concursos-3d.css";
import { MARKUP } from "./markup";
import { ASSETS_3D, toItems } from "./items";
import type { Contest } from "@/server/services/gamification";
import { MentorVoz, type EstadoVoz } from "@/components/mentor/mentor-voz";
import type { Bands } from "@/components/mentor/voz-orbe";

const EMPTY: string[] = [];
type Toggle = (key: string, on: boolean) => Promise<{ ok: boolean }>;
type Abrir = (id: string) => Promise<{ ok: true; destino: string } | { ok: false; error: string }>;

/**
 * Concursos 3D: carrossel de cartões (Three.js) com a página do edital logo abaixo.
 * Dados do catálogo; o motor imperativo (engine.ts) monta e desmonta junto com o componente.
 */
export function Concursos3D({ contests, today, favorites = EMPTY, toggleFavorite, abrirConcurso, travados = EMPTY, semCatalogo = EMPTY }: { semCatalogo?: string[]; travados?: string[]; contests: Contest[]; today: string; favorites?: string[]; toggleFavorite?: Toggle; abrirConcurso?: Abrir }) {
  const host = useRef<HTMLDivElement>(null);
  // Dúvidas por voz na própria página: tocar no cartão do Mentor abre a conversa aqui, sem trocar de tela.
  const [voz, setVoz] = useState(false);
  const [est, setEst] = useState<EstadoVoz | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const nivel = useRef<(() => Bands) | null>(null);
  const alternarVoz = useRef(() => {});
  alternarVoz.current = () => { setEst(null); setAviso(null); setVoz((v) => !v); };
  const aoEstado = useCallback((x: EstadoVoz) => {
    setEst(x);
    if (x.fase === "plano" || x.fase === "esgotado" || x.fase === "indisponivel" || x.fase === "erro" || x.fase === "encerrada") {
      setAviso(x.msg ?? "Não consegui abrir a conversa agora.");
      queueMicrotask(() => setVoz(false));
    }
  }, []);
  const aoVivo = voz && est?.fase === "ao-vivo";
  const conectando = voz && !aoVivo;
  const falaMentor = aoVivo && !!est?.speaking;
  useEffect(() => {
    const w = host.current?.querySelector<HTMLElement>("#morbw");
    if (!w) return;
    if (aoVivo) w.dataset.estado = "ao-vivo"; else if (conectando) w.dataset.estado = "conectando"; else delete w.dataset.estado;
    const sub = w.querySelector<HTMLElement>(".morb-sub");
    const tit = w.querySelector<HTMLElement>(".morb-tit");
    if (sub) sub.textContent = aoVivo ? (falaMentor ? "Mentor falando…" : "Mentor ouvindo… pode falar") : conectando ? "Conectando…" : aviso ?? "Tire dúvidas do edital por voz";
    if (tit) tit.dataset.on = voz ? "1" : "";
    w.querySelector(".morb")?.setAttribute("aria-pressed", voz ? "true" : "false");
  }, [aoVivo, conectando, falaMentor, aviso, voz]);
  useEffect(() => {
    const w = host.current?.querySelector<HTMLElement>("#morbw");
    if (!w || !voz) { w?.style.removeProperty("--nv"); return; }
    let raf = 0, env = 0;
    const laco = () => {
      const b = aoVivo ? nivel.current?.() : null;
      const alvo = b ? (falaMentor ? Math.min(1, (b.me ?? b.vol ?? 0) * 1.7) : Math.min(1, (b.mic ?? 0) * 0.9)) : 0;
      env += (alvo - env) * (alvo > env ? 0.5 : 0.09);
      w.style.setProperty("--nv", env.toFixed(3));
      raf = requestAnimationFrame(laco);
    };
    raf = requestAnimationFrame(laco);
    return () => { cancelAnimationFrame(raf); w.style.removeProperty("--nv"); };
  }, [voz, aoVivo, falaMentor]);
  const items = toItems(contests);
  const key = items.map((i) => i.id).join("|");
  const fav = useRef(toggleFavorite);
  const router = useRouter();
  const abrir = useRef(abrirConcurso);
  const nav = useRef(router);
  const trav = useRef(travados);
  const semCat = useRef(semCatalogo);
  useEffect(() => { fav.current = toggleFavorite; abrir.current = abrirConcurso; nav.current = router; trav.current = travados; semCat.current = semCatalogo; }, [toggleFavorite, abrirConcurso, router, travados, semCatalogo]);

  useEffect(() => {
    document.documentElement.setAttribute("data-c3d", "");
    return () => document.documentElement.removeAttribute("data-c3d");
  }, []);

  useEffect(() => {
    const el = host.current;
    if (!el || items.length === 0) return;
    let off: (() => void) | undefined;
    let cancelled = false;
    (async () => {
      const [THREE, { RoomEnvironment }, { default: mount }] = await Promise.all([
        import("three"),
        import("three/examples/jsm/environments/RoomEnvironment.js"),
        import("./engine"),
      ]);
      if (cancelled || !host.current) return;
      off = mount(el, {
        items,
        assets: ASSETS_3D,
        today,
        THREE,
        RoomEnvironment,
        favorites,
        onSave: (id: string, on: boolean) => { void fav.current?.(id, on); },
        semCat: (id: string) => semCat.current.includes(id),
        onStudy: async (id: string) => {
          if (trav.current.includes(id)) { nav.current.push(`/painel?curso=${encodeURIComponent(id)}`); return null; }
          const r = await abrir.current?.(id).catch(() => ({ ok: false as const, error: "Indisponível agora" }));
          if (r?.ok) { nav.current.push(r.destino); return null; }
          return r?.error ?? "Indisponível agora";
        },
        onRaio: (id: string) => nav.current.push(trav.current.includes(id) ? `/painel?curso=${encodeURIComponent(id)}` : `/analise-concurso/${id}?voltar=%2Fconcursos`),
        onMentor: () => alternarVoz.current(),
        links: { materias: "/meu-concurso" },
      });
    })();
    return () => { cancelled = true; off?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, today]);

  if (items.length === 0) {
    return (
      <div className="c3d">
        <div className="vazio">
          <div>
            <p><strong>Nenhum edital aberto ou previsto no momento.</strong></p>
            <p><Link href="/concursos">Ver todos os concursos</Link></p>
          </div>
        </div>
      </div>
    );
  }
  return (
    <>
      <div ref={host} className="c3d" dangerouslySetInnerHTML={{ __html: MARKUP }} />
      {voz && <MentorVoz semTela autoStart onEstado={aoEstado} onLevel={(fn) => { nivel.current = fn; }} />}
    </>
  );
}
