"use client";

import { memo, useState } from "react";
import { EllipsisVertical } from "lucide-react";
import { iconeAutomatico, plural, type EstudoFolder } from "./base";
import { corDaPasta } from "./palco";
import { CENAS, CenaVidro, type EstadoCena } from "./laminas/cena-vidro";
import { Regua } from "./laminas/pasta";
import type { AcaoPasta } from "./pasta-card";

interface Props {
  pasta: EstudoFolder;
  aulas: number;
  feitas: number;
  partes: number;
  /** Título da próxima aula por estudar (null = nada pendente). */
  proxima: string | null;
  indice: number;
  /** ocupa a linha inteira no celular / duas colunas no computador */
  largaM: boolean;
  largaD: number;
  menuAberto: boolean;
  abrindo: boolean;
  /** Recebeu aula concluída desde a última visita. */
  ganhou: boolean;
  vt: boolean;
  onMenu: (id: string | null) => void;
  onAcao: (acao: AcaoPasta, pasta: EstudoFolder) => void;
}

/** Cena 3D do ícone escolhido (ou do automático, pelo nome). */
export const cenaDa = (nome: string, icon?: string | null) => (icon && (CENAS as readonly string[]).includes(icon) ? icon : iconeAutomatico(nome));

/** A pasta como uma cena: cada matéria tem o seu objeto, em close, preenchendo o vidro. A luz é a cor da pasta e cresce com o estudo. */
export const PastaVidroCard = memo(function PastaVidroCard({ pasta: f, aulas, feitas, partes, proxima, indice, largaM, largaD, menuAberto, abrindo, ganhou, vt, onMenu, onAcao }: Props) {
  const [perto, setPerto] = useState<EstadoCena>("repouso");
  const pct = partes ? Math.round((feitas / partes) * 100) : 0;
  const volta = () => setPerto("repouso");
  return (
    <article className="lm-pasta" id={`pasta-${f.id}`} data-flip={f.id} data-m2={largaM ? "" : undefined} data-d={largaD} data-menu={menuAberto ? "" : undefined} data-abrindo={abrindo ? "" : undefined} aria-label={`Pasta ${f.name}`} data-testid="card-pasta"
      style={{ "--c": corDaPasta(f), "--i": Math.min(indice, 7), viewTransitionName: vt ? "lm-pasta-vt" : undefined } as React.CSSProperties}>
      <CenaVidro cena={cenaDa(f.name, f.icon)} cor={corDaPasta(f)} luz={pct / 100} larga={largaM || largaD > 1} estado={abrindo ? "abrindo" : perto} />
      <div className="lm-pasta-txt">
        <h3>{f.name}</h3>
        <p>{aulas === 0 ? "Adicione a primeira aula" : proxima ?? "Tudo concluído"}</p>
        <div className="lm-pasta-pe"><Regua feitas={feitas} total={partes} /><b>{ganhou && <i aria-hidden />}{pct}<small>%</small></b></div>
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
