import { describe, expect, it } from "vitest";
import { blocosDe, legendaDosSinais, lerAfirmacao, lerCaso, minutosDeLeitura, palavrasDecisivas, type Bloco } from "./blocos";

/** todas as palavras do que será mostrado; rótulos que a tela escreve sozinha não contam */
const palavras = (s: string) => (s.toLowerCase().match(/[\p{L}\d]+/gu) ?? []).filter((w) => !["resposta", "pegadinha", "caso"].includes(w)).sort().join(" ");
const tudo = (b: Bloco[]) => b.map((x) => x.t === "texto" ? x.md : x.t === "julgar" ? x.itens.map((i) => `${i.rotulo} ${i.texto} ${i.selo} ${i.motivo}`).join(" ") : x.t === "casos" ? x.itens.map((i) => `${i.rotulo} ${i.titulo} ${i.situacao} ${i.resposta}`).join(" ") : x.t === "perguntas" ? `${x.colunas.join(" ")} ${x.itens.map((i) => `${i.pergunta} ${i.resposta}`).join(" ")}` : x.t === "ficha" ? x.linhas.map((l) => l.md).join(" ") : x.t === "precedentes" ? x.itens.map((i) => `${i.titulo} ${i.partes.map((p) => `${p.rotulo ?? ""} ${p.md}`).join(" ")}`).join(" ") : x.itens.map((i) => i.md).join(" ")).join(" ");
const semPerda = (md: string, kind: string) => { const b = blocosDe(md, kind); const conta = (s: string) => palavras(s).split(" ").filter((w) => !/^\d+$/.test(w)).join(" "); expect(conta(tudo(b))).toBe(conta(md.replace(/\[x\]/gi, "[ ]"))); return b; };

describe("certo ou errado", () => {
  it.each([
    ["1. **\"Conexão e continência são a mesma coisa.\"** Errado: conexão relaciona infrações.", "errado", "conexão relaciona infrações."],
    ["2. \"A prisão preventiva é medida cautelar pessoal.\" Certo.", "certo", ""],
    ["3. **“A fixação só pode ser feita por fotografia.”** Errado: pode utilizar croqui.", "errado", "pode utilizar croqui."],
    ["4. Firmware é software embarcado. **Certo.**", "certo", ""],
    ["16. \"Viés é uma distorção sistemática.\"\n**Certo.**", "certo", ""],
    ["1. **\"O Código Penal define crime.\"** ❌ A definição está na LICP.", "errado", "A definição está na LICP."],
    ["**Pegadinha 1 — Furto simples (fácil, estilo Cebraspe).** O furto admite modalidade culposa.\n→ **Errado.** Não existe furto culposo.", "errado", "Não existe furto culposo."],
    ["1. \"A vítima estava ferido.\"\nErrado, se \"vítima\" for o sujeito: exige \"ferida\".", "errado", "se \"vítima\" for o sujeito: exige \"ferida\"."],
  ])("lê %s", (md, v, motivo) => { const a = lerAfirmacao(md); expect(a?.veredito).toBe(v); expect(a?.motivo).toBe(motivo); });
  it("não inventa veredito onde não há", () => { expect(lerAfirmacao("1. Trocar teoria da atividade pela teoria do resultado no art. 4º.")).toBeNull(); expect(lerAfirmacao("1. **Malha × linha:** malha é o conjunto; linha é um componente.")).toBeNull(); expect(blocosDe("1. Trocar A por B.\n2. Afirmar que toda lei retroage.", "pegadinhas")).toEqual([{ t: "texto", md: "1. Trocar A por B.\n2. Afirmar que toda lei retroage." }]); });
  it("mantém o que vem antes e depois da lista", () => { const b = semPerda("Leia com calma.\n\n1. \"A é B.\" Errado: não é.\n2. \"C é sempre D.\" Certo.\n\n**Base e referências:**\n- NIST SP 800-63", "pegadinhas"); expect(b.map((x) => x.t)).toEqual(["texto", "julgar", "texto"]); });
  it("item fora do padrão no meio continua como texto, na ordem", () => { const b = semPerda("1. \"Afirmação um.\" Certo.\n2. \"Afirmação dois.\" Errado.\n3. Frase sem gabarito nenhum aqui\n4. \"Afirmação quatro.\" Certo.", "pegadinhas"); expect(b.map((x) => x.t)).toEqual(["julgar", "texto", "julgar"]); });
});
describe("casos", () => {
  it.each(["**Caso 1 — A carteira.** Pedro deixa a carteira; Júlia leva.\n→ **Furto simples** (caput).", "**Caso 1 — A expansão.**\n\nPortugal ocupa áreas.\n\n→ Resposta: expansão territorial.", "CASO 4 — Numeral\n\nFrase: \"Duas candidatos.\"\n\nCorreção: \"Dois candidatos.\"\n\nMotivo: varia em gênero."])("lê %s", (md) => { const c = lerCaso(md); expect(c?.titulo).toBeTruthy(); expect(c?.situacao).toBeTruthy(); expect(c?.resposta).toBeTruthy(); });
  it("só vira casos quando todos têm resposta", () => { expect(blocosDe("**Caso 1 — A.** x\n→ y\n\n**Caso 2 — B.** sem resposta", "exemplos")[0]!.t).toBe("texto"); const b = semPerda("**Caso 1 — A.** Ana sai.\n→ Furto.\n\n**Caso 2 — B.** Beto fica.\n→ Roubo.", "exemplos"); expect(b).toHaveLength(1); });
});
it("resumo em pergunta e resposta", () => { const b = semPerda("| Pergunta | Resposta |\n|---|---|\n| O que é? | Erro. |\n| Exclui? | Dolo **e** culpa. |\n\nLembre: art. 20.", "resumo"); expect(b.map((x) => x.t)).toEqual(["perguntas", "texto"]); });
it("ficha por dispositivo com a legenda da própria aula", () => {
  const md = "Para cada dispositivo: **📜 texto → 📘 em linguagem simples → 🔎 expressões → ✅ requisitos → 🧠 resumo.**\n\n### Caput\n📜 \"Subtrair\"\n📘 Tirar de alguém.\n✅ Subtração + dolo.\n🧠 Furto simples.\n\n### § 1º\n📜 \"A pena\"\n📘 Furtar à noite.\n🧠 Noite.";
  const b = semPerda(md, "explicacao"); expect(b.map((x) => x.t)).toEqual(["texto", "ficha", "texto", "ficha"]); expect(legendaDosSinais(md)).toMatchObject({ "📜": "Texto", "📘": "Em linguagem simples", "🧠": "Resumo" });
});
it("precedentes separam tese, aplicação e limites", () => {
  const b = semPerda("**1. Tema 934 — STJ** · REsp 1.524.450/RJ.\nTese: \"Consuma-se com a posse.\"\nContexto: consumação. Aplicação: agente sai com o bem. Limites: precedente vinculante.\n\n**2. Súmula 511 — STJ** · 2014.\nEnunciado: \"É possível o privilégio.\"\n\n⚠️ Decisões de Turma não vinculam.", "jurisprudencia"); expect(b.map((x) => x.t)).toEqual(["precedentes", "texto"]);
  const p = (b[0] as Extract<Bloco, { t: "precedentes" }>).itens; expect(p[0]!.corte).toBe("STJ"); expect(p[0]!.partes.map((x) => x.rotulo)).toEqual([null, "Tese", "Contexto", "Aplicação", "Limites"]);
  semPerda("- **STJ, Súmula 108**: competência do juiz.\n- **STF, HC 143.988**: limites à superlotação.\nConfira os enunciados exatos.", "jurisprudencia");
});
it("lista de domínio", () => { const b = semPerda("- [ ] Explicar a prova?\n- [x] Citar o artigo?\n\n**Como estudar:** leia.", "checklist"); expect(b.map((x) => x.t)).toEqual(["dominio", "texto"]); });
it("texto comum e contas passam intactos", () => { expect(blocosDe("Um parágrafo **só**.", "explicacao")).toEqual([{ t: "texto", md: "Um parágrafo **só**." }]); expect(blocosDe("```conta\n1+1\n```", "pegadinhas")[0]!.t).toBe("texto"); });
it("palavras decisivas e tempo de leitura", () => { expect(palavrasDecisivas("A lei sempre retroage, salvo exceção.").filter((x) => x.chave).map((x) => x.t)).toEqual(["sempre", "salvo"]); expect(palavrasDecisivas("Notário").some((x) => x.chave)).toBe(false); expect(minutosDeLeitura("a ".repeat(400))).toBe(2); });
