import { gsap } from "@/motion/gsap";

/**
 * O instrumento sai da barra, faz o trabalho no próprio texto e volta: o marca-texto passa pelo trecho, a lupa o percorre ampliando.
 * É só a encenação: o post-it e a explicação já estão sendo feitos enquanto isso. Rolar a página encerra o voo.
 */
export interface Trecho { texto: string; linhas: Array<{ x: number; y: number; w: number; h: number }>; fonte: string }

/** As linhas ocupadas por um trecho, em coordenadas da tela. */
export function linhasDe(r: Range): Trecho["linhas"] {
  const linhas: Trecho["linhas"] = [];
  for (const b of r.getClientRects()) { if (b.width < 3 || b.height < 6) continue; const u = linhas.at(-1); if (u && Math.abs(u.y - b.top) < b.height * 0.6 && b.left <= u.x + u.w + 14) { const x = Math.min(u.x, b.left); u.w = Math.max(u.x + u.w, b.right) - x; u.x = x; } else linhas.push({ x: b.left, y: b.top, w: b.width, h: b.height }); }
  return linhas;
}
/** O trecho selecionado agora. */
export function trechoAtual(): Trecho | null {
  const s = getSelection(); if (!s || s.isCollapsed || !s.rangeCount) return null; const r = s.getRangeAt(0), linhas = linhasDe(r);
  const e = r.startContainer.parentElement; return linhas.length ? { texto: s.toString().replace(/\s+/g, " ").trim(), linhas, fonte: e ? getComputedStyle(e).font : "" } : null;
}
const pode = () => document.documentElement.dataset.nivel !== "performance" && !matchMedia("(prefers-reduced-motion: reduce)").matches;
let atual: (() => void) | null = null;
function palco(origem: HTMLElement, src: string, lado: number) {
  atual?.(); const p = document.createElement("div"); p.className = "ej-palco"; p.setAttribute("aria-hidden", "true"); const o = document.createElement("div"); o.className = "ej-obj"; o.style.width = o.style.height = `${lado}px`; const i = new Image(); i.src = src; i.alt = ""; o.append(i); p.append(o); document.body.append(p);
  const r = origem.getBoundingClientRect(), casa = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; origem.style.visibility = "hidden";
  const tl = gsap.timeline({ onComplete: () => fim() }), y0 = scrollY, rolou = () => { if (Math.abs(scrollY - y0) > 24) fim(); }, fim = () => { if (atual !== fim) return; atual = null; tl.kill(); window.removeEventListener("scroll", rolou); origem.style.visibility = ""; delete document.documentElement.dataset.marcando; p.remove(); }; atual = fim; window.addEventListener("scroll", rolou, { passive: true });
  return { p, o, tl, casa };
}

export function voarMarcador(origem: HTMLElement | null, t: Trecho | null) {
  if (!origem || !t || !pode()) return; const L = 104, px = 0.755 * L, py = 0.765 * L, linhas = t.linhas.slice(0, 4), { p, o, tl, casa } = palco(origem, "/estojo/marcador-solto.webp", L), a = linhas[0]!; document.documentElement.dataset.marcando = "";
  gsap.set(o, { x: casa.x - L / 2, y: casa.y - L / 2, scale: 0.5, rotate: 0, transformOrigin: "75.5% 76.5%" }); const total = linhas.reduce((s, l) => s + l.w, 0);
  tl.to(o, { x: a.x - px, duration: 0.42, ease: "power2.inOut" }, 0).to(o, { y: a.y + a.h * 0.72 - py, duration: 0.42, ease: "power3.in" }, 0).to(o, { scale: 1, rotate: -10, duration: 0.42, ease: "power2.out" }, 0);
  for (const [i, l] of linhas.entries()) {
    const f = document.createElement("i"); f.className = "ej-tinta"; Object.assign(f.style, { left: `${l.x - 2}px`, top: `${l.y + l.h * 0.1}px`, width: `${l.w + 4}px`, height: `${l.h * 0.84}px` }); p.prepend(f); const d = Math.max(0.16, 0.62 * (l.w / total));
    if (i) tl.to(o, { x: l.x - px, y: l.y + l.h * 0.72 - py, duration: 0.14, ease: "power2.inOut" }); tl.to(o, { x: l.x + l.w - px, duration: d, ease: "sine.inOut" }).fromTo(f, { scaleX: 0 }, { scaleX: 1, duration: d, ease: "sine.inOut" }, "<");
  }
  tl.to(o, { x: casa.x - L / 2, duration: 0.4, ease: "power2.inOut" }).to(o, { y: casa.y - L / 2, scale: 0.5, rotate: 0, duration: 0.4, ease: "power3.out" }, "<").call(() => { delete document.documentElement.dataset.marcando; }, undefined, "<").to(p.querySelectorAll(".ej-tinta"), { opacity: 0, duration: 0.3 }, "<0.05");
}

export function voarLupa(origem: HTMLElement | null, t: Trecho | null) {
  if (!origem || !t || !pode()) return; const L = 164, cx = 0.385 * L, cy = 0.375 * L, R = 0.265 * L, l = t.linhas[0]!, { o, tl, casa } = palco(origem, "/estojo/lente-solta.webp", L), meio = l.y + l.h / 2, z = 1.55;
  // dentro da lente, a mesma linha ampliada: ela corre ao contrário para o que está sob o centro ficar no centro
  const v = document.createElement("div"), s = document.createElement("span"); v.className = "ej-vidro"; Object.assign(v.style, { left: `${cx - R}px`, top: `${cy - R}px`, width: `${R * 2}px`, height: `${R * 2}px` }); s.textContent = t.texto.slice(0, 90); s.style.font = t.fonte; s.style.fontSize = `${parseFloat(/(\d+(?:\.\d+)?)px/.exec(t.fonte)?.[1] ?? "17") * z}px`; v.append(s); o.prepend(v);
  const fim = Math.min(l.x + l.w, innerWidth - 20), ini = l.x; gsap.set(o, { x: casa.x - L / 2, y: casa.y - L / 2, scale: 0.34 }); gsap.set(s, { x: R });
  tl.to(o, { x: ini - cx, duration: 0.45, ease: "power2.inOut" }, 0).to(o, { y: meio - cy, scale: 1, duration: 0.45, ease: "power3.inOut" }, 0).to(o, { x: fim - cx, duration: 0.95, ease: "sine.inOut" }).to(s, { x: R - (fim - ini) * z, duration: 0.95, ease: "sine.inOut" }, "<")
    .to(o, { x: casa.x - L / 2, duration: 0.42, ease: "power2.inOut" }).to(o, { y: casa.y - L / 2, scale: 0.34, duration: 0.42, ease: "power3.inOut" }, "<");
}
