/** Tema do app (claro/escuro): escolha do usuário, guardada no aparelho e aplicada em todas as páginas. */
export type Tema = "claro" | "escuro";
export const CHAVE_TEMA = "aprovum:tema";

/** Roda antes da primeira pintura (inline no <head>) para a página já abrir no tema escolhido, sem piscar. */
export const SCRIPT_TEMA = `try{var t=localStorage.getItem("${CHAVE_TEMA}");if(t==="escuro"||t==="claro"){var h=document.documentElement;h.dataset.tema=t;h.style.colorScheme=t==="escuro"?"dark":"light"}}catch(e){}`;

export function temaAtual(): Tema {
  if (typeof document === "undefined") return "claro";
  return document.documentElement.dataset.tema === "escuro" ? "escuro" : "claro";
}

export function assinarTema(aviso: () => void) {
  window.addEventListener("aprovum:tema", aviso);
  window.addEventListener("storage", aviso);
  return () => {
    window.removeEventListener("aprovum:tema", aviso);
    window.removeEventListener("storage", aviso);
  };
}

function gravar(tema: Tema) {
  const html = document.documentElement;
  html.dataset.tema = tema;
  html.style.colorScheme = tema === "escuro" ? "dark" : "light";
  try { localStorage.setItem(CHAVE_TEMA, tema); } catch { /* modo privado: vale só nesta visita */ }
  window.dispatchEvent(new Event("aprovum:tema"));
}

/**
 * Troca o tema. Com View Transitions o tema novo "se espalha" em círculo a partir de `origem` (o clique) até cobrir a tela;
 * sem suporte, ou com movimento reduzido, a troca é direta.
 */
export function trocarTema(para: Tema, origem?: { x: number; y: number }) {
  if (temaAtual() === para) return;
  const html = document.documentElement;
  const reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduzido || typeof document.startViewTransition !== "function") return gravar(para);
  const x = origem?.x ?? window.innerWidth / 2;
  const y = origem?.y ?? window.innerHeight / 2;
  const raio = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  html.dataset.temaTransicao = "";
  const t = document.startViewTransition(() => gravar(para));
  t.ready
    .then(() => {
      html.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${raio}px at ${x}px ${y}px)`] },
        { duration: 760, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::view-transition-new(root)" },
      );
    })
    .catch(() => { /* transição cancelada: o tema já foi gravado */ });
  void t.finished.finally(() => { delete html.dataset.temaTransicao; });
}
