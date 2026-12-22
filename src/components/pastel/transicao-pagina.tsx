"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/**
 * Troca de página "feixe de luz".
 * Este componente só decide DUAS coisas e deixa o resto para o CSS (src/app/transicao.css):
 *   1) a direção da navegação (avançar ou voltar), gravada em <html data-tp="f|b"> antes da troca;
 *   2) o elemento do feixe (.tp-luz), que o CSS só mostra durante a View Transition.
 * Sem JS, sem View Transitions ou com "movimento reduzido": a página troca direto, sem efeito.
 */
const AVANCA = "f";
const VOLTA = "b";

/** Posição de uma rota na ordem do menu (-1 se não for uma aba principal). */
function indiceAba(caminho: string, ordem: string[]): number {
  let melhor = -1;
  let tam = -1;
  ordem.forEach((h, i) => {
    if ((caminho === h || caminho.startsWith(`${h}/`)) && h.length > tam) {
      melhor = i;
      tam = h.length;
    }
  });
  return melhor;
}

function direcao(de: string, para: string, ordem: string[]): typeof AVANCA | typeof VOLTA {
  if (para.startsWith(`${de}/`)) return AVANCA; // entrou num filho
  if (de.startsWith(`${para}/`)) return VOLTA; // subiu para o pai
  const i = indiceAba(de, ordem);
  const j = indiceAba(para, ordem);
  if (i >= 0 && j >= 0 && i !== j) return j > i ? AVANCA : VOLTA;
  return AVANCA;
}

export function TransicaoPagina({ ordem }: { ordem: string[] }) {
  const path = usePathname();
  const ordemRef = useRef(ordem);
  const pathRef = useRef(path);
  useEffect(() => {
    ordemRef.current = ordem;
    pathRef.current = path;
  });

  useEffect(() => {
    const html = document.documentElement;
    let reserva: number | undefined;
    const marcar = (d: string) => {
      html.dataset.tp = d;
      window.clearTimeout(reserva);
      // rede de segurança: se a navegação não acontecer, a marca some sozinha
      reserva = window.setTimeout(() => delete html.dataset.tp, 3000);
    };
    const aoClicar = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download") || a.hasAttribute("data-tp-off")) return;
      let url: URL;
      try {
        url = new URL(a.href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
      marcar(direcao(window.location.pathname, url.pathname, ordemRef.current));
    };
    // "voltar" que só muda a busca (?pasta=…) continua na mesma página: não é troca de página, não tem feixe
    const aoVoltar = () => {
      if (window.location.pathname !== pathRef.current) marcar(VOLTA);
    };
    document.addEventListener("click", aoClicar, true);
    window.addEventListener("popstate", aoVoltar);
    return () => {
      document.removeEventListener("click", aoClicar, true);
      window.removeEventListener("popstate", aoVoltar);
      window.clearTimeout(reserva);
      delete html.dataset.tp;
    };
  }, []);

  // Depois da troca: espera a transição realmente terminar para tirar a marca (assim ela não cai no meio da animação
  // em aparelhos lentos). Sem suporte a :active-view-transition, usa um prazo fixo.
  useEffect(() => {
    const html = document.documentElement;
    if (!html.dataset.tp) return;
    let tentativas = 0;
    let temporizador = 0;
    const checar = () => {
      tentativas += 1;
      let ativa = false;
      try {
        ativa = html.matches(":active-view-transition");
      } catch {
        ativa = tentativas < 14; // ≈ 2 s
      }
      if (ativa && tentativas < 40) temporizador = window.setTimeout(checar, 150);
      else delete html.dataset.tp;
    };
    temporizador = window.setTimeout(checar, 300);
    return () => window.clearTimeout(temporizador);
  }, [path]);

  return <div className="tp-luz" aria-hidden="true" />;
}
