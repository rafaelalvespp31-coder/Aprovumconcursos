"use client";

import { useEffect, useRef, useState } from "react";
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
import { PayBox } from "@/app/(app)/plano/pay";
import { OFFERS, installmentOf } from "@/domain/plans/offers";

const PARC = installmentOf("vitalicio");
/** Texto sob o botão "Assinar agora": o plano único (valores vêm da tabela oficial). */
const PRECO_TXT = `${PARC ? `Em até ${PARC.count}x de ${PARC.value} ou ` : ""}${OFFERS.vitalicio.price} à vista · acesso para sempre`;

const EMPTY: string[] = [];
type Toggle = (key: string, on: boolean) => Promise<{ ok: boolean }>;
type Abrir = (id: string) => Promise<{ ok: true; destino: string } | { ok: false; error: string }>;

/**
 * Concursos 3D: carrossel de cartões (Three.js) com a página do edital logo abaixo.
 * Dados do catálogo; o motor imperativo (engine.ts) monta e desmonta junto com o componente.
 */
export function Concursos3D({ contests, today, favorites = EMPTY, toggleFavorite, abrirConcurso, travados = EMPTY, semCatalogo = EMPTY, mp = null }: { mp?: { publicKey: string; email: string | null; refCupom?: string | null } | null; semCatalogo?: string[]; travados?: string[]; contests: Contest[]; today: string; favorites?: string[]; toggleFavorite?: Toggle; abrirConcurso?: Abrir }) {
  const host = useRef<HTMLDivElement>(null);
  const [pagar, setPagar] = useState(false);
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
          if (trav.current.includes(id)) { setPagar(true); return null; }
          const r = await abrir.current?.(id).catch(() => ({ ok: false as const, error: "Indisponível agora" }));
          if (r?.ok) { nav.current.push(r.destino); return null; }
          return r?.error ?? "Indisponível agora";
        },
        travado: (id: string) => trav.current.includes(id),
        preco: PRECO_TXT,
        onAssinar: () => setPagar(true),
        onRaio: (id: string) => { if (trav.current.includes(id)) setPagar(true); else nav.current.push(`/analise-concurso/${id}?voltar=%2Fconcursos`); },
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
      {pagar && (
        <div className="plano-fundo" role="dialog" aria-modal="true" aria-label={`Assinar ${OFFERS.vitalicio.label}`} onClick={(e) => e.target === e.currentTarget && setPagar(false)}>
          <div className="plano-caixa plano-caixa-pg ck-caixa">
            {mp ? (
              <PayBox offer="vitalicio" publicKey={mp.publicKey} email={mp.email} refCupom={mp.refCupom ?? null} onClose={() => setPagar(false)} onPaid={() => { setPagar(false); router.refresh(); }} />
            ) : (
              <>
                <p className="plano-k">ASSINAR AGORA</p>
                <p className="plano-s">{PRECO_TXT}</p>
                <button type="button" className="plano-b" onClick={() => router.push("/plano")}>Ver plano</button>
                <button type="button" className="plano-c" onClick={() => setPagar(false)}>Voltar</button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
