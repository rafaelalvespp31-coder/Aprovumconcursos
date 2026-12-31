/** Linha visual (a partir de 0) em que está o cursor de uma textarea. Usa um espelho com o mesmo corpo de texto; não toca no texto do aluno. */
const PROPS = ["fontFamily", "fontSize", "fontWeight", "fontStretch", "letterSpacing", "lineHeight", "wordSpacing", "textIndent", "tabSize"] as const;
let espelho: HTMLDivElement | null = null;
export function linhaDoCursor(ta: HTMLTextAreaElement, alturaLinha: number): number {
  if (!espelho) { espelho = document.createElement("div"); espelho.setAttribute("aria-hidden", "true"); Object.assign(espelho.style, { position: "absolute", left: "-9999px", top: "0", visibility: "hidden", whiteSpace: "pre-wrap", overflowWrap: "break-word", padding: "0", border: "0" }); }
  if (!espelho.isConnected) document.body.append(espelho); const cs = getComputedStyle(ta); for (const p of PROPS) espelho.style[p] = cs[p]; espelho.style.width = `${ta.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)}px`;
  const marca = document.createElement("span"); marca.textContent = "\u200b"; const i = ta.selectionEnd, resto = /^\S*/.exec(ta.value.slice(i))![0]; // a palavra inteira decide a quebra
  espelho.replaceChildren(document.createTextNode(ta.value.slice(0, i)), marca, document.createTextNode(resto)); return Math.round(marca.offsetTop / alturaLinha);
}
export const soltarEspelho = () => { espelho?.remove(); espelho = null; };
