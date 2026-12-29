import { describe, expect, it } from "vitest";
import { mentorPanelDemos } from "@/app/dev/galeria/mentor-fixtures";
import type { MentorData } from "@/components/mentor/types";
import { geral, lugares, painel, RECURSOS, vencidas, type RecursoId } from "./recursos";

const de = (k: string) => { const d = mentorPanelDemos[k]!; if (d.state !== "ok") throw new Error(k); return d as MentorData; }, ids = RECURSOS.map((r) => r.id).filter((i): i is Exclude<RecursoId, "conversar"> => i !== "conversar");

describe("as oito portas da esfera", () => {
  it("são oito, sem repetir", () => { expect(new Set(RECURSOS.map((r) => r.id)).size).toBe(8); });
  it("com ou sem dados, toda porta leva a uma tela do app e diz alguma coisa", () => {
    for (const k of ["ok", "completo", "em_dia", "sem_dados"]) for (const id of ids) { const p = painel(id, de(k), 2); expect(p.titulo).toBeTruthy(); expect(p.abrir.href).toMatch(/^\//); expect((p.texto ?? "") + p.itens.length + p.fatos.length).not.toBe("00"); expect(JSON.stringify(p)).not.toMatch(/undefined|NaN|null%/); }
  });
  it("sem respostas, não inventa número", () => { const d = de("sem_dados"); expect(geral(d).acerto).toBeNull(); for (const id of ids) expect(painel(id, d, 2).fatos).toEqual([]); expect(vencidas(d)).toBe(0); });
  it("com respostas, os números são os do aluno", () => { const d = de("completo"), g = geral(d); expect(g).toEqual({ respondidas: 12, acerto: 42 }); expect(painel("desempenho", d, 2).fatos[0]).toEqual({ valor: "42%", rotulo: "de acerto" }); expect(vencidas(d)).toBe(1); expect(painel("plano", d, 2).itens[0]!.titulo).toBe("Direito Penal"); expect(painel("plano", d, 0).itens[0]!.titulo).toMatch(/descanso/); });
});

describe("lugar dos botões", () => {
  const telas = [[320, 426, 57, 54, 84, 36], [360, 498, 64, 58, 92, 38], [390, 702, 84, 62, 100, 40], [430, 790, 92, 62, 104, 40], [768, 880, 110, 72, 130, 42], [844, 290, 52, 54, 104, 38], [1280, 640, 120, 84, 160, 44], [1920, 900, 160, 84, 160, 44]] as const;
  it("nada encosta em nada nem sai da tela, em nenhum tamanho", () => {
    for (const [W, H, r, b, l, hl] of telas) {
      const h = b + hl, p = lugares(W, H, r, b, l, hl), t = `${W}x${H}`;
      p.forEach((a, i) => {
        expect(Math.abs(a.x) + l / 2, t).toBeLessThanOrEqual(W / 2); expect(Math.abs(a.y) + h / 2, t).toBeLessThanOrEqual(H / 2 + 0.5);
        expect(Math.hypot(a.x, a.y - hl / 2) - b / 2, `${t} esfera × botão ${i}`).toBeGreaterThan(r + 4); // o botão não cobre a esfera
        const dx = Math.max(0, Math.abs(a.x) - l / 2), dy = Math.max(0, a.y > 0 ? a.y - h / 2 : -(a.y + h / 2)); expect(Math.hypot(dx, dy), `${t} esfera × rótulo ${i}`).toBeGreaterThan(r - 6);
        p.slice(i + 1).forEach((c, j) => expect(Math.abs(a.x - c.x) >= l - 1 || Math.abs(a.y - c.y) >= h - 1, `${t}: ${i} e ${i + 1 + j}`).toBe(true));
      });
    }
  });
});
