import { describe, expect, it } from "vitest";
import { mentorPanelDemos } from "@/app/dev/galeria/mentor-fixtures";
import type { MentorData } from "@/components/mentor/types";
import { geral, itensDaRoda, medirRoda, painel, RECURSOS, vencidas, type RecursoId } from "./recursos";

const de = (k: string) => { const d = mentorPanelDemos[k]!; if (d.state !== "ok") throw new Error(k); return d as MentorData; }, ids = RECURSOS.map((r) => r.id).filter((i): i is Exclude<RecursoId, "conversar"> => i !== "conversar");

describe("as oito portas da esfera", () => {
  it("são oito, sem repetir", () => { expect(new Set(RECURSOS.map((r) => r.id)).size).toBe(8); });
  it("com ou sem dados, toda porta leva a uma tela do app e diz alguma coisa", () => {
    for (const k of ["ok", "completo", "em_dia", "sem_dados"]) for (const id of ids) { const p = painel(id, de(k), 2); expect(p.titulo).toBeTruthy(); expect(p.abrir.href).toMatch(/^\//); expect((p.texto ?? "") + p.itens.length + p.fatos.length).not.toBe("00"); expect(JSON.stringify(p)).not.toMatch(/undefined|NaN|null%/); }
  });
  it("sem respostas, não inventa número", () => { const d = de("sem_dados"); expect(geral(d).acerto).toBeNull(); for (const id of ids) expect(painel(id, d, 2).fatos).toEqual([]); expect(vencidas(d)).toBe(0); });
  it("com respostas, os números são os do aluno", () => { const d = de("completo"), g = geral(d); expect(g).toEqual({ respondidas: 12, acerto: 42 }); expect(painel("desempenho", d, 2).fatos[0]).toEqual({ valor: "42%", rotulo: "de acerto" }); expect(vencidas(d)).toBe(1); expect(painel("plano", d, 2).itens[0]!.titulo).toBe("Direito Penal"); expect(painel("plano", d, 0).itens[0]!.titulo).toMatch(/descanso/); });
});

describe("a roda de vidro", () => {
  it("cabe em qualquer tela, com os itens dentro do vidro e sem se tocar", () => {
    for (const [W, H] of [[320, 440], [360, 500], [390, 700], [430, 790], [768, 880], [844, 372], [1280, 640], [1920, 900]] as const) {
      const r = medirRoda(W, H), p = itensDaRoda(r.itens), h = r.icone + 4 + r.letra * 2.24, t = `${W}x${H}`; expect(r.d, t).toBeLessThanOrEqual(Math.min(W, H)); expect(r.furo, t).toBeGreaterThan(r.esfera + 5);
      p.forEach((a, i) => { expect(Math.hypot(a.x, a.y) + r.icone, t).toBeLessThan(r.d / 2); expect(Math.hypot(a.x, a.y) - r.icone / 2, t).toBeGreaterThan(r.furo); p.slice(i + 1).forEach((c) => expect(Math.abs(a.x - c.x) >= r.l || Math.abs(a.y - c.y) >= h, `${t} ${i}`).toBe(true)); });
      expect((r.itens * Math.PI * 2) / 8, t).toBeGreaterThanOrEqual(44); expect(r.d / 2 - r.furo, t).toBeGreaterThanOrEqual(44); // alvo de toque
    }
  });
});
