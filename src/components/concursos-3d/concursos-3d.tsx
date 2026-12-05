"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import "@fontsource-variable/sora";
import "@fontsource-variable/big-shoulders-display";
import "@fontsource/oxanium/latin-700.css";
import "@fontsource/oxanium/latin-800.css";
import "@fontsource-variable/geist";
import "./concursos-3d.css";
import { MARKUP } from "./markup";
import { ASSETS_3D, toItems } from "./items";
import type { Contest } from "@/server/services/gamification";

const EMPTY: string[] = [];
type Toggle = (key: string, on: boolean) => Promise<{ ok: boolean }>;
type Abrir = (id: string) => Promise<{ ok: true; destino: string } | { ok: false; error: string }>;

/**
 * Concursos 3D: carrossel de cartões (Three.js) com a página do edital logo abaixo.
 * Dados do catálogo; o motor imperativo (engine.ts) monta e desmonta junto com o componente.
 */
export function Concursos3D({ contests, today, favorites = EMPTY, toggleFavorite, abrirConcurso, travados = EMPTY, semCatalogo = EMPTY }: { semCatalogo?: string[]; travados?: string[]; contests: Contest[]; today: string; favorites?: string[]; toggleFavorite?: Toggle; abrirConcurso?: Abrir }) {
  const host = useRef<HTMLDivElement>(null);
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
  return <div ref={host} className="c3d" dangerouslySetInnerHTML={{ __html: MARKUP }} />;
}
