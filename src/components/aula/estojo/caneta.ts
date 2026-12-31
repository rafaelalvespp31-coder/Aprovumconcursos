import { CHROME, SECTION_SELECTOR } from "../postit-dom";
import { linhasDe } from "./voo";

/**
 * A caneta ligada: o dedo (ou o mouse) passa sobre o texto e a tinta o acompanha; ao soltar, o trecho pintado é entregue.
 * Não usa a seleção do navegador: no celular ela exige segurar e arrastar alças. Um movimento claramente vertical e rápido continua
 * rolando a página; qualquer outro risca. As pontas do traço vão até a palavra inteira.
 */
interface Pedaco { no: Text; caixas: Array<{ x: number; y: number; w: number; h: number }> }
interface Ponto { no: Text; i: number }
const LETRA = /[\p{L}\p{N}]/u;

function pedacosDe(secao: Element): Pedaco[] {
  const out: Pedaco[] = [], r = document.createRange(), w = document.createTreeWalker(secao, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (!(n as Text).data.trim() || n.parentElement?.closest(CHROME) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  while (w.nextNode()) { const no = w.currentNode as Text; r.selectNodeContents(no); const caixas = [...r.getClientRects()].filter((b) => b.width > 0.5).map((b) => ({ x: b.left + scrollX, y: b.top + scrollY, w: b.width, h: b.height })); if (caixas.length) out.push({ no, caixas }); }
  return out;
}

/** A letra mais próxima do ponto (em coordenadas do documento): primeiro a linha, depois a posição nela. */
function letraEm(ps: Pedaco[], x: number, y: number): Ponto | null {
  let melhor: { no: Text; b: Pedaco["caixas"][number] } | null = null, menor = Infinity;
  for (const p of ps) for (const b of p.caixas) { const dy = Math.max(b.y - y, 0, y - b.y - b.h), dx = Math.max(b.x - x, 0, x - b.x - b.w), d = dy * 40 + dx; if (d < menor) { menor = d; melhor = { no: p.no, b }; } }
  if (!melhor) return null; const { no, b } = melhor, r = document.createRange(), meio = b.y + b.h / 2, px = Math.max(b.x, Math.min(b.x + b.w - 1, x)); let a = 0, z = no.length - 1;
  while (a < z) { const m = (a + z) >> 1; let k = m, c: DOMRect | undefined; for (; k <= z; k++) { r.setStart(no, k); r.setEnd(no, k + 1); c = [...r.getClientRects()].at(-1); if (c && c.width) break; } if (!c || !c.width) { z = m; continue; } const top = c.top + scrollY, antes = top + c.height <= meio || (top <= meio && c.right + scrollX <= px); if (antes) a = k + 1; else z = m; }
  return { no, i: Math.min(a, no.length - 1) };
}

/** Do primeiro ao último ponto, em ordem de leitura, com palavras inteiras. */
export function trechoEntre(a: Ponto, b: Ponto): Range | null {
  const r = document.createRange(), ordem = a.no === b.no ? a.i - b.i : a.no.compareDocumentPosition(b.no) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1, [p, q] = ordem <= 0 ? [a, b] : [b, a]; let i = p.i, f = q.i + 1; const s = p.no.data, t = q.no.data;
  if (LETRA.test(s[i] ?? "")) while (i > 0 && LETRA.test(s[i - 1]!)) i--; else while (i < s.length - 1 && !LETRA.test(s[i]!)) i++;
  if (LETRA.test(t[f - 1] ?? "")) while (f < t.length && LETRA.test(t[f]!)) f++; else while (f > 1 && !LETRA.test(t[f - 1]!)) f--;
  r.setStart(p.no, i); r.setEnd(q.no, f); return r.collapsed || !r.toString().trim() ? null : r;
}

export function ligarCaneta(aoMarcar: (r: Range) => void): () => void {
  const html = document.documentElement; html.dataset.caneta = ""; getSelection()?.removeAllRanges();
  let secao: Element | null = null, ps: Pedaco[] = [], de: Ponto | null = null, alcance: Range | null = null, x = 0, y = 0, x0 = 0, y0 = 0, t0 = 0, riscando = false, raf = 0, folha: HTMLDivElement | null = null, pena: HTMLImageElement | null = null;
  const pintar = () => {
    if (!de || !folha || !pena) return; const ate = letraEm(ps, x + scrollX, y + scrollY); if (!ate) return; alcance = trechoEntre(de, ate); const ls = alcance ? linhasDe(alcance) : [];
    while (folha.children.length > ls.length) folha.lastChild!.remove(); while (folha.children.length < ls.length) { const i = document.createElement("i"); i.className = "ej-tinta"; folha.append(i); }
    ls.forEach((l, k) => { Object.assign((folha!.children[k] as HTMLElement).style, { left: `${l.x + scrollX - 2}px`, top: `${l.y + scrollY + l.h * 0.08}px`, width: `${l.w + 4}px`, height: `${l.h * 0.86}px` }); });
    pena.style.transform = `translate(${x - 0.755 * 96}px, ${y - 0.765 * 96 - 6}px)`;
  };
  // perto do alto ou do pé da tela, a página anda sozinha para o traço continuar
  const andar = () => { raf = 0; if (!riscando) return; const topo = 110, pe = innerHeight - 120, v = y < topo ? (y - topo) / 9 : y > pe ? (y - pe) / 9 : 0; if (v) { scrollBy({ top: Math.max(-12, Math.min(12, v)), behavior: "instant" }); pintar(); } raf = requestAnimationFrame(andar); };
  const comecar = () => { if (!secao) return false; ps = pedacosDe(secao); de = letraEm(ps, x0 + scrollX, y0 + scrollY); if (!de) return false; riscando = true; html.dataset.riscando = ""; folha = document.createElement("div"); folha.className = "cn-folha"; pena = new Image(); pena.src = "/estojo/marcador-solto.webp"; pena.alt = ""; pena.className = "cn-pena"; for (const e of [folha, pena]) { e.setAttribute("aria-hidden", "true"); document.body.append(e); } raf = requestAnimationFrame(andar); return true; };
  const limpar = () => { cancelAnimationFrame(raf); raf = 0; riscando = false; delete html.dataset.riscando; folha?.remove(); pena?.remove(); folha = pena = null; secao = null; de = null; ps = []; };
  const soltar = () => { const r = riscando ? alcance : null; alcance = null; limpar(); if (r) aoMarcar(r); };
  const pousar = (alvo: EventTarget | null, cx: number, cy: number) => { const e = alvo instanceof Element ? alvo : null; secao = e && !e.closest("button, a, input, textarea, select, [data-st]") ? e.closest(SECTION_SELECTOR) : null; x = x0 = cx; y = y0 = cy; t0 = performance.now(); alcance = null; };

  const toca = (e: TouchEvent) => { if (e.touches.length > 1) { limpar(); return; } const t = e.touches[0]!; pousar(e.target, t.clientX, t.clientY); };
  const move = (e: TouchEvent) => {
    if (!secao) return; if (e.touches.length > 1) { limpar(); return; } const t = e.touches[0]!; x = t.clientX; y = t.clientY;
    if (!riscando) { const dx = Math.abs(x - x0), dy = Math.abs(y - y0); if (Math.hypot(dx, dy) < 4) return; if (!e.cancelable || (dy > dx * 1.6 && performance.now() - t0 < 160)) { secao = null; return; } if (!comecar()) { secao = null; return; } }
    if (e.cancelable) e.preventDefault(); pintar();
  };
  const levanta = (e: TouchEvent) => { if (riscando && e.cancelable) e.preventDefault(); soltar(); };
  const aperta = (e: MouseEvent) => { if (e.button) return; pousar(e.target, e.clientX, e.clientY); if (secao) e.preventDefault(); }, arrasta = (e: MouseEvent) => { if (!secao) return; x = e.clientX; y = e.clientY; if (!riscando && (Math.hypot(x - x0, y - y0) < 4 || !comecar())) return; pintar(); };
  const nada = (e: Event) => { if ((e.target as Node | null) && (e.target instanceof Element ? e.target : e.target instanceof Node ? e.target.parentElement : null)?.closest(SECTION_SELECTOR) && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) e.preventDefault(); };
  document.addEventListener("touchstart", toca, { passive: true }); document.addEventListener("touchmove", move, { passive: false }); document.addEventListener("touchend", levanta, { passive: false }); document.addEventListener("touchcancel", limpar);
  document.addEventListener("mousedown", aperta); document.addEventListener("mousemove", arrasta); document.addEventListener("mouseup", soltar); document.addEventListener("selectstart", nada); document.addEventListener("contextmenu", nada);
  return () => {
    limpar(); delete html.dataset.caneta; document.removeEventListener("touchstart", toca); document.removeEventListener("touchmove", move); document.removeEventListener("touchend", levanta); document.removeEventListener("touchcancel", limpar);
    document.removeEventListener("mousedown", aperta); document.removeEventListener("mousemove", arrasta); document.removeEventListener("mouseup", soltar); document.removeEventListener("selectstart", nada); document.removeEventListener("contextmenu", nada);
  };
}
