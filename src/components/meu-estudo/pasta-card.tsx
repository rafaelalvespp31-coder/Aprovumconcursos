"use client";

import { memo } from "react";
import { Check, ChevronRight, EllipsisVertical } from "lucide-react";
import { inclinar, soltar } from "@/components/ui/inclinar";
import { COR, glifoDa, plural, type EstudoFolder } from "./base";
import "./dossie.css";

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
  /** Nome de view-transition só na pasta que está abrindo/fechando (a capa vira o cabeçalho da pasta aberta). */
  emTransicao: boolean;
  onMenu: (id: string | null) => void;
  onAcao: (acao: AcaoPasta, pasta: EstudoFolder) => void;
}

/** Dossiê: contracapa com aba, folhas das aulas e a capa, que abre em 3D. O cartão inteiro é o botão. */
export const PastaCard = memo(function PastaCard({ pasta: f, aulas, pct, indice, proxima, menuAberto, ganhou, emTransicao, onMenu, onAcao }: Props) {
  const c = COR(f.color);
  const G = glifoDa(f.name, f.icon);
  const vt = (n: string) => (emTransicao ? { viewTransitionName: n } : undefined) as React.CSSProperties | undefined;
  const pronta = pct >= 100;
  return (
    <article
      className={`fd${ganhou ? " fd-ganhou" : ""}${menuAberto ? " fd-menu-aberto" : ""}`}
      id={`pasta-${f.id}`}
      data-rev
      data-flip={f.id}
      style={{ "--c": c.main, "--cd": c.dark, "--i": Math.min(indice, 7) } as React.CSSProperties}
      onPointerMove={(e) => { if (e.pointerType === "mouse") inclinar(e); }}
      onPointerLeave={soltar}
      onPointerCancel={soltar}
      aria-label={`Pasta ${f.name}`}
      data-testid="card-pasta"
    >
      <div className="fd-corpo">
        <span className="fd-tras" aria-hidden />
        <span className="fd-folhas" aria-hidden>
          {aulas > 2 && <i className="fd-folha" />}
          {aulas > 1 && <i className="fd-folha" />}
          <span className="fd-folha fd-folha-frente" style={vt("me-folha-vt")}>
            {aulas === 0 ? <small>Pasta vazia</small> : proxima ? <><small>A seguir</small><b>{proxima}</b></> : <><small>Tudo concluído</small><Check size={16} strokeWidth={3} /></>}
          </span>
        </span>
        <div className="fd-capa" style={vt("me-pasta-vt")}>
          <G className="fd-marca" strokeWidth={1.1} aria-hidden />
          <span className="fd-luz" aria-hidden />
          <div className="fd-cab">
            <span className="fd-selo" aria-hidden><G size={20} strokeWidth={2} /></span>
            <div className="fd-nome">
              <h3>{f.name}</h3>
              <p>{plural(aulas, "aula", "aulas")}</p>
            </div>
          </div>
          <div className="fd-pe">
            <span className="fd-barra" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${pct}% concluído`}><i style={{ "--p": pct / 100 } as React.CSSProperties} /></span>
            <b className="fd-pct" aria-hidden>{pronta ? <Check size={18} strokeWidth={3} /> : null}{pct}%</b>
            <span className="fd-seta" aria-hidden><ChevronRight size={18} strokeWidth={2.4} /></span>
          </div>
        </div>
      </div>
      <button type="button" className="fd-area" onClick={() => onAcao("abrir", f)} aria-label={`Abrir a pasta ${f.name}, ${plural(aulas, "aula", "aulas")}, ${pct}% concluído${proxima ? `, a seguir: ${proxima}` : ""}`} />
      <div className="me-menu fd-menu" data-me-menu>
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
