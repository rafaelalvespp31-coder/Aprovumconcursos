import { dobrar, type Couro, type Volume } from "./dados";

/**
 * As capas falam a língua da prova: o emblema de cada matéria é formado pelas bolinhas marcadas de um cartão-resposta (public/biblioteca,
 * um arquivo por emblema e cor). Título e logo oficial são impressos por cima; o mesmo emblema sai em `bolhas-*` para o cartão pop-up.
 */
const EMBLEMAS: Array<[RegExp, string]> = [[/processual/, "ScrollText"], [/penal/, "Gavel"], [/constituc/, "Landmark"], [/administr/, "Scale"], [/legisla|seguranca/, "ShieldCheck"], [/crimin|medicina/, "Fingerprint"], [/inform/, "Laptop"], [/raciocinio|logic/, "Brain"], [/matemat|estatist/, "Calculator"], [/portugu/, "SpellCheck"], [/redac/, "PenLine"], [/transito|ctb/, "Car"], [/atualid|geopol|geograf/, "Globe"], [/histor/, "Hourglass"], [/human|etica|cidadan/, "HeartHandshake"], [/direito/, "Scale"]];
export const emblema = (nome: string) => { const t = dobrar(nome); return EMBLEMAS.find(([r]) => r.test(t))?.[1] ?? "BookMarked"; };
const maior = (nome: string) => Math.max(7, ...nome.split(" ").map((w) => w.length));

/** Logo oficial, na versão certa para o fundo. */
function Logo({ couro }: { couro: Couro }) { return <img className="bb-logo" src={`/biblioteca/logo-${couro === "claro" ? "escuro" : "claro"}.webp`} alt="" width={360} height={191} draggable={false} />; }

export function Capa({ v }: { v: Volume }) {
  return <span className="bb-capa" data-couro={v.couro} style={{ backgroundImage: `url(/biblioteca/${emblema(v.m.nome)}-${v.couro}.webp)`, "--mp": maior(v.m.nome) } as React.CSSProperties}><b>{v.m.nome}</b><Logo couro={v.couro} /></span>;
}
export function Lombada({ v, i }: { v: Volume; i: number }) {
  const n = v.m.nome, duas = n.length > 15 && n.includes(" ");
  return <span className="bb-lomb" data-couro={v.couro}><span className="bb-alt">{[0, 1, 2, 3, 4].map((k) => <i key={k} data-on={k === (i * 3 + 1) % 5 ? "" : undefined} />)}</span><span className="bb-nome"><b data-duas={duas ? "" : undefined} style={{ "--n": duas ? Math.ceil(n.length * 0.56) + 1 : n.length } as React.CSSProperties}>{n}</b></span><Logo couro={v.couro} /></span>;
}
