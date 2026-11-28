/** Disponibilidade semanal do aluno: janelas por dia, validação e horas líquidas. Nunca se agenda fora das janelas. */
export interface Janela { weekday: number; start: string; end: string }
export interface Disponibilidade { windows: Janela[]; blockMin: number; breakMin: number }

export const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"] as const;
export const PADRAO: Disponibilidade = { windows: [], blockMin: 50, breakMin: 10 };

export const paraMin = (hhmm: string): number | null => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]), mi = Number(m[2]);
  return h <= 24 && mi < 60 && h * 60 + mi <= 1440 ? h * 60 + mi : null;
};
export const deMin = (min: number) => `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

export interface JanelaMin { weekday: number; start: number; end: number }

/** Valida e normaliza: descarta janelas inválidas, ordena e junta sobreposições do mesmo dia. */
export function normalizarJanelas(janelas: readonly Janela[]): { ok: JanelaMin[]; erros: string[] } {
  const erros: string[] = [];
  const porDia = new Map<number, JanelaMin[]>();
  for (const j of janelas) {
    const s = paraMin(j.start), e = paraMin(j.end);
    if (!Number.isInteger(j.weekday) || j.weekday < 0 || j.weekday > 6 || s === null || e === null) { erros.push(`Horário inválido em ${DIAS[j.weekday] ?? "dia desconhecido"}.`); continue; }
    if (e <= s) { erros.push(`${DIAS[j.weekday]}: o fim precisa ser depois do início.`); continue; }
    if (e - s < 20) { erros.push(`${DIAS[j.weekday]}: a janela precisa ter pelo menos 20 minutos.`); continue; }
    (porDia.get(j.weekday) ?? porDia.set(j.weekday, []).get(j.weekday)!).push({ weekday: j.weekday, start: s, end: e });
  }
  const ok: JanelaMin[] = [];
  for (const [wd, lista] of [...porDia].sort((a, b) => a[0] - b[0])) {
    lista.sort((a, b) => a.start - b.start);
    const juntas: JanelaMin[] = [];
    for (const j of lista) {
      const ult = juntas[juntas.length - 1];
      if (ult && j.start <= ult.end) ult.end = Math.max(ult.end, j.end);
      else juntas.push({ ...j, weekday: wd });
    }
    ok.push(...juntas);
  }
  return { ok, erros };
}

/** Horas líquidas: tempo das janelas menos as pausas entre blocos de estudo. */
export function resumoSemanal(d: Disponibilidade): { brutoMin: number; liquidoMin: number; sessoes: number; diasComEstudo: number; porDia: number[] } {
  const { ok } = normalizarJanelas(d.windows);
  const porDia = Array<number>(7).fill(0);
  let sessoes = 0;
  for (const j of ok) {
    const bruto = j.end - j.start;
    // cada bloco (blockMin) é seguido de uma pausa (breakMin), exceto o último
    const ciclo = d.blockMin + d.breakMin;
    const cheios = Math.floor((bruto + d.breakMin) / ciclo);
    const resto = bruto + d.breakMin - cheios * ciclo;
    const parcial = resto - d.breakMin >= 20 ? 1 : 0;
    const liquido = cheios * d.blockMin + (parcial ? Math.min(d.blockMin, resto - d.breakMin) : 0);
    porDia[j.weekday]! += liquido;
    sessoes += cheios + parcial;
  }
  const brutoMin = ok.reduce((a, j) => a + (j.end - j.start), 0);
  return { brutoMin, liquidoMin: porDia.reduce((a, b) => a + b, 0), sessoes, diasComEstudo: porDia.filter((x) => x > 0).length, porDia };
}
