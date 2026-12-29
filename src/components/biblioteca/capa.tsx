import type { Volume } from "./dados";

/** Logo oficial, na versão certa para o fundo. */
function Logo({ escuro }: { escuro?: boolean }) { return <img className="bb-logo" src={`/biblioteca/logo-${escuro ? "escuro" : "claro"}.webp`} alt="" width={360} height={191} draggable={false} />; }
/** A questão de prova impressa no livro: cinco alternativas, uma marcada. */
const Alternativas = ({ certa, letras }: { certa: number; letras?: boolean }) => <span className="bb-alt" data-letras={letras ? "" : undefined}>{["A", "B", "C", "D", "E"].map((l, k) => <i key={l} data-on={k === certa ? "" : undefined}>{letras ? l : null}</i>)}</span>;

/** Capa: arte 3D própria do objeto da matéria (public/biblioteca/capa-*), título impresso, alternativas e logo oficial. */
export function Capa({ v }: { v: Volume }) {
  const maior = Math.max(7, ...v.m.nome.split(" ").map((w) => w.length));
  return <span className="bb-capa" data-couro={v.couro} style={{ backgroundImage: `url(/biblioteca/capa-${v.objeto}.webp)`, "--mp": maior } as React.CSSProperties}><b>{v.m.nome}</b><Alternativas certa={v.certa} letras /><Logo escuro={v.couro === "claro"} /></span>;
}
export function Lombada({ v }: { v: Volume }) {
  const n = v.m.nome, duas = n.length > 15 && n.includes(" ");
  return <span className="bb-lomb" data-couro={v.couro}><Alternativas certa={v.certa} /><span className="bb-nome"><b data-duas={duas ? "" : undefined} style={{ "--n": duas ? Math.ceil(n.length * 0.56) + 1 : n.length } as React.CSSProperties}>{n}</b></span><Logo escuro={v.couro === "claro"} /></span>;
}
