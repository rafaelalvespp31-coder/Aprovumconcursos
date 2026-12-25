"use client";
/* eslint-disable @next/next/no-img-element -- peças 3D próprias, já em WebP no tamanho de uso */

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { montarPendulo, type Pendulo } from "./pendulo";
import type { Foto } from "./tipos";

export interface Destaque { rotulo: string; valor: string; de?: string }

/** Crachá do aluno, preso ao cordão. A frente mostra o avatar e o número da cena; o verso, o desempenho. Trocar de cena faz o crachá dar a volta. */
export function Cracha({ cena, foto, nome, plano, destaque, verso }: { cena: number; foto: Foto | string; nome: string; plano: string; destaque: Destaque; verso: Array<[string, string]> }) {
  const haste = useRef<HTMLDivElement>(null), cartao = useRef<HTMLButtonElement>(null), pend = useRef<Pendulo | null>(null), antes = useRef(cena);
  const [atras, setAtras] = useState(false), [frente, setFrente] = useState(destaque);
  const atrasRef = useRef(false), ultimo = useRef(destaque);

  useEffect(() => {
    if (!haste.current || !cartao.current) return;
    const p = montarPendulo(haste.current, cartao.current, { toque: () => { pend.current?.vira(1); pend.current?.empurra(0.5); }, lado: (v) => { atrasRef.current = v; setAtras(v); if (v) setFrente(ultimo.current); } });
    pend.current = p; return p.off;
  }, []);
  // no computador o cabeçalho é translúcido: o cordão começa na borda de baixo dele, sem passar por trás da marca
  const varal = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const largo = window.matchMedia("(min-width: 1000px)");
    const mede = () => { const v = varal.current, barra = document.querySelector(".tm-barra"); if (!v) return; if (!largo.matches || !barra) { v.style.clipPath = ""; return; } const r = v.getBoundingClientRect(), z = r.width / v.offsetWidth || 1; v.style.clipPath = `inset(${((barra.getBoundingClientRect().bottom - 2 - r.top) / z).toFixed(1)}px -300px -300px)`; };
    mede(); window.addEventListener("scroll", mede, { passive: true }); window.addEventListener("resize", mede); return () => { window.removeEventListener("scroll", mede); window.removeEventListener("resize", mede); };
  }, []);
  // o número novo entra quando o crachá está de costas; sem troca de cena, atualiza na hora
  useEffect(() => {
    ultimo.current = destaque; const d = cena - antes.current; antes.current = cena;
    if (!d) { setFrente(destaque); return; }
    pend.current?.vira(atrasRef.current ? 1 : 2); pend.current?.empurra(d > 0 ? 1.15 : -1.15);
    const t = setTimeout(() => setFrente(ultimo.current), 420); return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cena, destaque.rotulo, destaque.valor, destaque.de]);

  // foto nova: o crachá dá uma volta inteira e volta com ela
  const chaveFoto = typeof foto === "string" ? foto : foto.src, fotoAntes = useRef(chaveFoto);
  useEffect(() => { if (fotoAntes.current === chaveFoto) return; fotoAntes.current = chaveFoto; pend.current?.vira(atrasRef.current ? 1 : 2); pend.current?.empurra(0.9); }, [chaveFoto]);

  return (
    <div className="pf-varal" ref={varal}>
      <i className="pf-nicho" aria-hidden />
      <div className="pf-haste" ref={haste}>
        <i className="pf-sombra" aria-hidden />
        <img className="pf-cordao" src="/perfil/cordao.webp" alt="" width={420} height={1400} draggable={false} />
        <button ref={cartao} type="button" className="pf-cartao" data-testid="perfil-carteirinha" aria-pressed={atras} aria-label={`Crachá de ${nome || "aluno"}. ${atras ? "Mostrando o desempenho. Tocar para ver a frente" : "Tocar para ver o desempenho"}`} data-verso={atras ? "" : undefined}>
          <i className="pf-borda" /><i className="pf-borda pf-borda-2" />
          <span className="pf-face">
            <img className="pf-chapa" src="/perfil/cracha.webp" alt="" width={960} height={1360} draggable={false} />
            {!atras ? (
              <>
                <span className="pf-janela" data-foto={typeof foto === "string" ? "" : undefined}>{typeof foto === "string" ? <img src={foto} alt="" draggable={false} /> : <img src={foto.src} alt="" draggable={false} style={{ "--k": foto.parte / foto.corte, "--ar": foto.aspecto, "--ex": foto.eixo } as CSSProperties} />}</span>
                <img className="pf-marca" src="/menu/marca.png" alt="" width={480} height={213} draggable={false} />
                <span className="pf-chip">{plano}</span>
                <span className="pf-num" data-testid="nivel" data-longo={frente.valor.length > 4 ? "" : undefined}><small>{frente.rotulo}</small><b>{frente.valor}{frente.de && <em>/{frente.de}</em>}</b></span>
              </>
            ) : (
              <span className="pf-verso">
                <img src="/menu/marca.png" alt="" width={480} height={213} draggable={false} />
                {verso.map(([t, v]) => <span key={t}><small>{t}</small><b>{v}</b></span>)}
              </span>
            )}
            <i className="pf-reflexo" />
          </span>
        </button>
        <img className="pf-gancho" src="/perfil/cordao.webp" alt="" width={420} height={1400} draggable={false} />
      </div>
    </div>
  );
}
