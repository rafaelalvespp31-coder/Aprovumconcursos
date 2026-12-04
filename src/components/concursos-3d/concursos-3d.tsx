"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import "@fontsource-variable/sora";
import "@fontsource-variable/geist";
import "./concursos-3d.css";
import { MARKUP } from "./markup";
import { ASSETS_3D, toItems } from "./items";
import type { Contest } from "@/server/services/gamification";

const EMPTY: string[] = [];
type Toggle = (key: string, on: boolean) => Promise<{ ok: boolean }>;

/**
 * Concursos 3D: carrossel de cartões (Three.js) com a página do edital logo abaixo.
 * Dados do catálogo; o motor imperativo (engine.ts) monta e desmonta junto com o componente.
 */
export function Concursos3D({ contests, today, favorites = EMPTY, toggleFavorite }: { contests: Contest[]; today: string; favorites?: string[]; toggleFavorite?: Toggle }) {
  const host = useRef<HTMLDivElement>(null);
  const items = toItems(contests);
  const key = items.map((i) => i.id).join("|");
  const fav = useRef(toggleFavorite);
  useEffect(() => { fav.current = toggleFavorite; }, [toggleFavorite]);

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
