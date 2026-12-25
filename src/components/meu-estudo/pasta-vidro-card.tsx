"use client";

import { memo, useState } from "react";
import { EllipsisVertical } from "lucide-react";
import { glifoDa, plural, Simbolo, type EstudoFolder } from "./base";
import { corDaPasta } from "./palco";
import { PastaVidro, type EstadoPasta } from "./laminas/pasta";
import type { AcaoPasta } from "./pasta-card";

interface Props {
  pasta: EstudoFolder;
  aulas: number;
  feitas: number;
  partes: number;
  /** Título da próxima aula por estudar (null = nada pendente). */
  proxima: string | null;
  indice: number;
  menuAberto: boolean;
  abrindo: boolean;
  /** Recebeu aula concluída desde a última visita. */
  ganhou: boolean;
  vt: boolean;
  onMenu: (id: string | null) => void;
  onAcao: (acao: AcaoPasta, pasta: EstudoFolder) => void;
}

/** A pasta como objeto: não há moldura de card, a própria pasta é o botão. */
export const PastaVidroCard = memo(function PastaVidroCard({ pasta: f, aulas, feitas, partes, proxima, indice, menuAberto, abrindo, ganhou, vt, onMenu, onAcao }: Props) {
  const [perto, setPerto] = useState<EstadoPasta>("repouso");
  const pct = partes ? Math.round((feitas / partes) * 100) : 0;
  const volta = () => setPerto("repouso");
  return (
    <article className="lm-pasta" id={`pasta-${f.id}`} data-flip={f.id} data-menu={menuAberto ? "" : undefined} data-abrindo={abrindo ? "" : undefined} aria-label={`Pasta ${f.name}`} data-testid="card-pasta"
      style={{ "--c": corDaPasta(f), "--i": Math.min(indice, 7), viewTransitionName: vt ? "lm-pasta-vt" : undefined } as React.CSSProperties}>
      <PastaVidro feitas={feitas} total={partes || aulas} cor={corDaPasta(f)} estado={abrindo ? "abrindo" : perto} />
      <div className="lm-pasta-txt">
        <h3><Simbolo G={glifoDa(f.name, f.icon)} size={20} strokeWidth={2} /><span>{f.name}</span></h3>
        <p>{aulas === 0 ? "Pasta vazia: adicione a primeira aula" : proxima ? <>A seguir: {proxima}</> : "Tudo concluído"}</p>
        <div className="lm-pasta-pe"><b>{pct}<small>%</small></b><span>{ganhou ? "Você avançou aqui" : plural(aulas, "aula", "aulas")}</span></div>
      </div>
      <button type="button" className="lm-area" onClick={() => onAcao("abrir", f)}
        onPointerEnter={(e) => e.pointerType === "mouse" && setPerto("perto")} onPointerDown={() => setPerto("toque")} onPointerUp={(e) => setPerto(e.pointerType === "mouse" ? "perto" : "repouso")} onPointerLeave={volta} onPointerCancel={volta}
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && setPerto("perto")} onBlur={volta}
        aria-label={`Abrir a pasta ${f.name}, ${plural(aulas, "aula", "aulas")}, ${pct}% concluído${proxima ? `, a seguir: ${proxima}` : ""}`} />
      <div className="lm-menu" data-me-menu>
        <button type="button" className="lm-mais" aria-label={`Ações da pasta ${f.name}`} aria-haspopup="menu" aria-expanded={menuAberto} onClick={() => onMenu(menuAberto ? null : f.id)}><EllipsisVertical size={20} aria-hidden /></button>
        {menuAberto && (
          <div className="lm-menu-lista" role="menu">
            <button role="menuitem" type="button" onClick={() => onAcao("renomear", f)}>Renomear pasta</button>
            <button role="menuitem" type="button" onClick={() => onAcao("aparencia", f)}>Alterar cor e ícone</button>
            <button role="menuitem" type="button" onClick={() => onAcao("organizar", f)}>Organizar aulas</button>
            <button role="menuitem" type="button" className="lm-perigo" onClick={() => onAcao("excluir", f)}>Excluir pasta</button>
          </div>
        )}
      </div>
    </article>
  );
});
