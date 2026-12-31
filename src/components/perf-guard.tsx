"use client";

import { useEffect } from "react";
import { CHAVE_NIVEL, EVENTO_NIVEL, lerEscolha, nivelDoAparelho } from "@/domain/experiencia";

const CHAVE = "aprovum-leve-2"; // o nome novo descarta marcas antigas, dadas por engano a aparelhos em economia de bateria

/**
 * Mantém a plataforma leve em qualquer aparelho: mede os quadros por segundo logo após abrir e, se o aparelho estiver
 * sofrendo (ou for fraco / modo economia de dados), liga o "modo leve" (html[data-leve]) que desliga pulsos e brilhos
 * infinitos e o desfoque de vidro. Também pausa todas as animações CSS quando a aba fica em segundo plano.
 */
export function PerfGuard() {
  useEffect(() => {
    const html = document.documentElement;
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    let leve = false;
    try { const g = Number(localStorage.getItem(CHAVE) ?? 0); leve = g > Date.now(); } catch { /* sem storage */ }
    if (nav.connection?.saveData || (nav.deviceMemory !== undefined && nav.deviceMemory <= 2) || nav.hardwareConcurrency <= 2) leve = true;
    // nível de efeitos: automático pelo aparelho, ou o que o aluno fixou em "Ajustes de leitura"
    const calmo = matchMedia("(prefers-reduced-motion: reduce)"); let sofreu = leve;
    const escolha = () => { try { return lerEscolha(localStorage.getItem(CHAVE_NIVEL)); } catch { return lerEscolha(null); } };
    const aplicar = () => { const e = escolha(); html.toggleAttribute("data-leve", e === "performance" || (e === "auto" && sofreu)); html.dataset.nivel = nivelDoAparelho({ escolha: e, leve: sofreu, menosMovimento: calmo.matches, nucleos: nav.hardwareConcurrency || 4, memoria: nav.deviceMemory }); };
    aplicar(); window.addEventListener(EVENTO_NIVEL, aplicar); calmo.addEventListener("change", aplicar);

    // Sonda de desempenho: 60 quadros depois que a página assentou
    let raf = 0, tm = 0, vivo = true;
    const sondar = () => {
      const t: number[] = []; let ult = performance.now();
      const f = (n: number) => {
        if (!vivo) return;
        if (document.hidden) { ult = n; raf = requestAnimationFrame(f); return; }
        t.push(n - ult); ult = n;
        if (t.length < 70) { raf = requestAnimationFrame(f); return; }
        const s = t.slice(5).sort((a, b) => a - b); const mediana = s[Math.floor(s.length / 2)]!; const p90 = s[Math.floor(s.length * 0.9)]!;
        // 30 quadros cravados é o limite que a economia de bateria impõe, não um aparelho sofrendo
        const limitado = mediana > 30 && mediana < 37 && p90 < 42;
        if (!limitado && (mediana > 24 || p90 > 45)) {
          sofreu = true; aplicar();
          try { localStorage.setItem(CHAVE, String(Date.now() + 864e5)); } catch { /* sem storage */ }
        }
      };
      raf = requestAnimationFrame(f);
    };
    if (!leve && escolha() === "auto") tm = window.setTimeout(sondar, 2500);

    // Aba em segundo plano: pausa as animações (volta ao retornar)
    const vis = () => html.toggleAttribute("data-oculto", document.hidden);
    document.addEventListener("visibilitychange", vis);
    return () => { vivo = false; cancelAnimationFrame(raf); clearTimeout(tm); document.removeEventListener("visibilitychange", vis); window.removeEventListener(EVENTO_NIVEL, aplicar); calmo.removeEventListener("change", aplicar); };
  }, []);
  return null;
}
