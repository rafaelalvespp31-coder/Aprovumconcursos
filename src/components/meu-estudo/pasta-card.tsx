"use client";

import { memo } from "react";
import { ChevronRight, EllipsisVertical } from "lucide-react";
import { COR, glifoDa, plural, type EstudoFolder } from "./base";
import { CenaPasta } from "./pasta-3d/cena-pasta";
import { apontar, tocar } from "./pasta-3d/palco";
import "./pasta-3d/pasta-3d.css";

export type AcaoPasta = "abrir" | "renomear" | "aparencia" | "organizar" | "excluir";

interface Props {
  pasta: EstudoFolder;
  aulas: number;
  pct: number;
  indice: number;
  /** Título da próxima aula por estudar (null = nada pendente). */
  proxima: string | null;
  menuAberto: boolean;
  /** Recebeu aula concluída desde a última visita: pulso de conquista. */
  ganhou: boolean;
  onMenu: (id: string | null) => void;
  onAcao: (acao: AcaoPasta, pasta: EstudoFolder) => void;
}

/** Cartão-cena: a pasta é filmada em 3D (palco.ts) e o texto entra em máscara, no tempo da coreografia. O cartão inteiro abre. */
export const PastaCard = memo(function PastaCard({ pasta: f, aulas, pct, indice, proxima, menuAberto, ganhou, onMenu, onAcao }: Props) {
  const c = COR(f.color);
  const G = glifoDa(f.name, f.icon);
  const solta = () => { tocar(f.id, false); apontar(f.id, 0, 0); };
  return (
    <article
      className={`p3${ganhou ? " p3-ganhou" : ""}${menuAberto ? " p3-menu-aberto" : ""}`}
      id={`pasta-${f.id}`}
      data-flip={f.id}
      data-3d="espera"
      style={{ "--c": c.main, "--cl": c.light, "--p": pct / 100, "--i": Math.min(indice, 7) } as React.CSSProperties}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") tocar(f.id, true); }}
      onPointerDown={(e) => { if (e.pointerType !== "mouse") tocar(f.id, true); }}
      onPointerMove={(e) => { if (e.pointerType !== "mouse") return; const r = e.currentTarget.getBoundingClientRect(); apontar(f.id, ((e.clientX - r.left) / r.width - 0.5) * 2, ((e.clientY - r.top) / r.height - 0.5) * 2); }}
      onPointerLeave={solta}
      onPointerCancel={solta}
      aria-label={`Pasta ${f.name}`}
      data-testid="card-pasta"
    >
      <div className="p3-tela">
        <CenaPasta id={f.id} cor={f.color} G={G} titulo={proxima} folhas={Math.min(3, Math.max(1, aulas))} modo="cartao" />
        <div className="p3-texto">
          <h3><span>{f.name}</span></h3>
          <p className="p3-qtd"><span>{plural(aulas, "aula", "aulas")}</span></p>
          <p className="p3-prox"><span><small>{aulas === 0 ? "Pasta vazia" : proxima ? "A seguir" : "Missão cumprida"}</small><b>{aulas === 0 ? "Adicione a primeira aula" : (proxima ?? "Tudo concluído")}</b></span></p>
          <div className="p3-pe">
            <span className="p3-trilho" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${pct}% concluído`}><i /></span>
            <b aria-hidden>{pct}%</b>
            <span className="p3-ir" aria-hidden><ChevronRight size={18} strokeWidth={2.4} /></span>
          </div>
        </div>
      </div>
      <button type="button" className="fd-area" onClick={() => onAcao("abrir", f)} onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) tocar(f.id, true); }} onBlur={() => tocar(f.id, false)} aria-label={`Abrir a pasta ${f.name}, ${plural(aulas, "aula", "aulas")}, ${pct}% concluído${proxima ? `, a seguir: ${proxima}` : ""}`} />
      <div className="me-menu p3-menu" data-me-menu>
        <button type="button" className="me-mais" aria-label={`Ações da pasta ${f.name}`} aria-haspopup="menu" aria-expanded={menuAberto} onClick={() => onMenu(menuAberto ? null : f.id)}>
          <EllipsisVertical size={20} aria-hidden />
        </button>
        {menuAberto && (
          <div className="me-menu-lista" role="menu">
            <button role="menuitem" type="button" onClick={() => onAcao("renomear", f)}>Renomear pasta</button>
            <button role="menuitem" type="button" onClick={() => onAcao("aparencia", f)}>Alterar cor e ícone</button>
            <button role="menuitem" type="button" onClick={() => onAcao("organizar", f)}>Organizar aulas</button>
            <button role="menuitem" type="button" className="me-perigo" onClick={() => onAcao("excluir", f)}>Excluir pasta</button>
          </div>
        )}
      </div>
    </article>
  );
});
