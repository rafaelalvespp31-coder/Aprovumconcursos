import { iconeAutomatico, ICONES } from "../base";
/** Objeto de metal na capa da pasta. O ícone escolhido pelo aluno manda; sem escolha, o nome da matéria decide. */
const DO_ALUNO: Record<string, string> = { balanca: "balanca", escudo: "escudo", calculadora: "calculadora", conversa: "conversa", livro: "livro", colunas: "colunas", predio: "predio", monitor: "monitor", alvo: "alvo", globo: "globo" };
const POR_NOME: Array<[RegExp, string]> = [[/process/, "algemas"], [/penal/, "martelo"], [/constituc/, "colunas"], [/administra/, "carimbo"], [/transito|ctb|\bcodigo\b/, "balanca"], [/crimin|medicina|pericia/, "lupa"], [/polici|seguranca|legisla/, "escudo"], [/raciocinio|logic/, "cubo"], [/portugu|redac|lingua|gramat/, "pena"], [/human/, "corrente"]];
export function objetoDaPasta(nome: string, icon?: string | null): string {
  if (icon && icon in ICONES) return DO_ALUNO[icon] ?? "livro";
  const n = nome.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); return POR_NOME.find(([r]) => r.test(n))?.[1] ?? DO_ALUNO[iconeAutomatico(nome)] ?? "livro";
}
