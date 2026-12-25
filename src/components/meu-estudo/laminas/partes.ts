import type { EstudoTrail } from "../base";

/** Uma lâmina = uma parte de aula. Acesa = já estudada. */
export interface Parte {
  trail: EstudoTrail;
  /** posição dentro da aula, a partir de 0 */
  i: number;
  feita: boolean;
}

/**
 * Transforma as aulas em lâminas, na ordem recebida. Acima de `max`, cada aula encolhe na mesma proporção (nunca some: pelo menos uma
 * lâmina, e nunca aparece concluída sem estar), para a cena continuar leve com centenas de partes.
 */
export function partesDe(trails: EstudoTrail[], max = 84): { partes: Parte[]; proporcional: boolean } {
  const soma = trails.reduce((s, t) => s + Math.max(1, t.progress.total), 0);
  const f = soma > max ? max / soma : 1;
  const partes: Parte[] = [];
  for (const t of trails) {
    const total = Math.max(1, t.progress.total), done = Math.min(t.progress.done, t.progress.total);
    const n = Math.max(1, Math.round(total * f));
    let acesas = Math.round((done / total) * n);
    if (done < total) acesas = Math.min(acesas, n - 1);
    if (done > 0 && n > 1) acesas = Math.max(1, acesas);
    for (let i = 0; i < n; i++) partes.push({ trail: t, i, feita: i < acesas });
  }
  return { partes, proporcional: f < 1 };
}

/** Primeira lâmina por estudar da aula indicada; sem aula, a primeira por estudar de todas. */
export function indiceDaProxima(partes: Parte[], trailId?: string | null): number {
  const naAula = trailId ? partes.findIndex((p) => p.trail.id === trailId && !p.feita) : -1;
  if (naAula >= 0) return naAula;
  const qualquer = partes.findIndex((p) => !p.feita);
  return qualquer >= 0 ? qualquer : Math.max(0, partes.length - 1);
}
