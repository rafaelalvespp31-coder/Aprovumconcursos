import { describe, expect, it } from "vitest";
import { mentorDemoData } from "@/app/dev/galeria/mentor-fixtures";
import { ACOES, linhaDaAcao, responder, sugestoes } from "./leitura";

const ok = mentorDemoData("ok"), vazio = mentorDemoData("sem_dados");
describe("leitura do Mentor", () => {
  it("as linhas das ações dizem o que está nos dados", () => {
    expect(linhaDaAcao("desempenho", ok)).toBe("Roubo pede reforço: 41,7%");
    expect(linhaDaAcao("proximo", ok)).toBe(ok.visible[0]!.title);
    expect(linhaDaAcao("desempenho", vazio)).toBe("Ainda faltam respostas para medir"); expect(linhaDaAcao("proximo", vazio)).toBe("Comece o primeiro estudo"); expect(linhaDaAcao("organizar", vazio)).toBe("Falta escolher o concurso");
  });
  it("o desempenho leva o percentual real para a barra", () => {
    const r = responder(ACOES[1]!.pergunta!, ok); expect(r.intencao).toBe("melhorar"); expect(r.texto).toEqual(["Roubo é o que mais pede atenção: 41,7% de acerto em 12 respostas."]); expect(r.itens[0]).toMatchObject({ titulo: "Direito Penal — Roubo", valor: 41.7, href: "/questoes" });
  });
  it("sem concurso ou sem dado, aponta o caminho em vez de inventar", () => {
    expect(responder(ACOES[2]!.pergunta!, ok).itens[0]!.href).toBe("/concursos"); expect(responder(ACOES[3]!.pergunta!, vazio).itens[0]!.href).toBe("/nova-trilha");
  });
  it("dúvida de matéria vai para a voz ou para a Equipe", () => { expect(responder("qual a pena do latrocínio?", ok).itens.map((i) => i.faz)).toEqual(["voz", "equipe"]); });
  it("não sugere de novo o que já foi perguntado", () => { expect(sugestoes(["O que devo estudar hoje?"]).some((q) => q.text === "O que devo estudar hoje?")).toBe(false); });
});
