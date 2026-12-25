import { CONTEST_STATUS } from "@/domain/gamification/home";
import { inferUf } from "@/domain/concursos";
import { ORGAO_LABEL, certezaOf, dateBR, etapasOf, orgOf } from "@/domain/concursos-busca";
import { bucketOf } from "@/domain/concursos";
import type { Contest } from "@/server/services/gamification";

/** Item exibido no cartão 3D. Tudo vem do catálogo; o que não consta aparece como "Não informado". */
export interface Item3D {
  id: string;
  org: string;
  sigla: string;
  uf: string;
  col: string;
  cargo: string;
  cargos: string[];
  cargoCurto: string;
  titulo: string;
  nome: string;
  st: "abertas" | "previsto";
  etapa: string;
  vagas: string;
  sal: string;
  edu: string;
  banca: string;
  insc: string;
  ini: string | null;
  fim: string | null;
  fimBR: string;
  nota: string;
  orgNome: string;
  cert: "Confirmado" | "Não confirmado" | "Expectativa";
  url: string | null;
}

const COR: Record<string, string> = { pmmg: "#e3c98f", prf: "#9fb8e6", pmerj: "#8fc1b5", pcdf: "#e6b07a", pcmg: "#d9a0a8", pmdf: "#b6b9e3", pcto: "#7f9be0", pmesp: "#c9cdd4" };
const NAO = "Não informado";
const dm = (iso: string) => dateBR(iso).slice(0, 5);

/** Só editais abertos e previstos, na ordem: abertos por prazo, depois previstos. */
export function toItems(contests: Contest[], max = 12): Item3D[] {
  const vivos = contests.filter((c) => {
    const b = bucketOf(c.status);
    return b === "abertos" || b === "embreve";
  });
  vivos.sort((a, b) => {
    const ab = bucketOf(a.status) === "abertos" ? 0 : 1;
    const bb = bucketOf(b.status) === "abertos" ? 0 : 1;
    if (ab !== bb) return ab - bb;
    return (a.registrationEnd ?? "9999").localeCompare(b.registrationEnd ?? "9999");
  });
  return vivos.slice(0, max).map((c) => {
    const o = orgOf(c);
    const aberto = bucketOf(c.status) === "abertos";
    const cargo = (c.roleName || c.name).trim();
    const cargos = cargo.split(/\s*[,;/]\s*/).map((x) => x.trim()).filter(Boolean);
    const principal = (cargos[0] ?? cargo).slice(0, 30);
    const sigla = (o?.slug ?? ORGAO_LABEL(c).replace(/[^\p{L}\p{N} ]/gu, "").trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 6) ?? "").toUpperCase() || "—";
    const cz = certezaOf(c);
    const ini = c.registrationStart, fim = c.registrationEnd;
    return {
      id: c.id,
      org: o?.slug ?? "generic",
      sigla,
      uf: c.uf || inferUf(c.name, c.institution, c.orgao) || "—",
      col: (o && COR[o.slug]) || "#c8ced8",
      cargo,
      cargos: cargos.length ? cargos : [cargo],
      cargoCurto: principal.length > 24 ? `${principal.slice(0, 23)}…` : principal,
      titulo: principal.toUpperCase(),
      nome: principal.toUpperCase(),
      st: aberto ? "abertas" : "previsto",
      etapa: etapasOf(c)[0] ?? CONTEST_STATUS[c.status] ?? "Previsto",
      vagas: c.vacancies != null ? c.vacancies.toLocaleString("pt-BR") : NAO,
      sal: c.salary?.trim() || NAO,
      edu: c.education?.trim() || NAO,
      banca: c.banca?.trim() || "A definir",
      insc: ini && fim ? `${dm(ini)}–${dm(fim)}` : fim ? `até ${dm(fim)}` : "A definir",
      ini: ini ? ini.slice(0, 10) : null,
      fim: fim ? fim.slice(0, 10) : null,
      fimBR: fim ? dm(fim) : "",
      nota: cz.label,
      orgNome: o?.nome ?? ORGAO_LABEL(c),
      cert: cz.tipo === "confirmada" ? "Confirmado" : cz.tipo === "expectativa" ? "Expectativa" : "Não confirmado",
      url: c.detailUrl || c.sourceUrl || null,
    } satisfies Item3D;
  });
}

export const ASSETS_3D = {
  card: Object.fromEntries(Object.keys(COR).map((s) => [s, `/orgs/${s}-3d.webp`])) as Record<string, string>,
  logo: Object.fromEntries(Object.keys(COR).map((s) => [s, `/orgs/${s}-logo.webp`])) as Record<string, string>,
};
