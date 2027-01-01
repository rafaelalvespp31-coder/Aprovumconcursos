import { gsap } from "@/motion/gsap";

/** Movimento da aula. Só transform e opacity, sempre curto, e nunca antes de o texto poder ser lido. */
export const nivelAtual = () => document.documentElement.dataset.nivel ?? "equilibrado";
const parado = () => nivelAtual() === "performance" || matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Saída da página que o aluno deixa. Resolve logo no nível de performance. */
export function sair(el: HTMLElement | null): Promise<void> {
  if (!el || parado()) return Promise.resolve();
  return new Promise((ok) => { const fim = setTimeout(ok, 260); gsap.to(el, { opacity: 0, y: -10, duration: 0.15, ease: "power2.in", overwrite: true, onComplete: () => { clearTimeout(fim); ok(); } }); });
}

/** Entrada: o título sobe por trás da própria linha, a abertura assenta em sequência. As seções já estão no lugar. */
export function entrar(el: HTMLElement | null, primeira: boolean): () => void {
  if (!el) return () => {}; gsap.killTweensOf(el); gsap.set(el, { clearProps: "opacity,transform" }); if (parado()) return () => {};
  const cine = nivelAtual() === "cinematico", ctx = gsap.context(() => {
    const tl = gsap.timeline({ defaults: { ease: "power3.out" } }), q = (s: string) => el.querySelectorAll(s);
    if (!primeira) tl.fromTo(el, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.34, clearProps: "opacity,transform" }, 0);
    if (q("[data-pal]").length) tl.fromTo(q("[data-pal]"), { yPercent: 108, rotate: cine ? 3 : 0 }, { yPercent: 0, rotate: 0, duration: cine ? 0.85 : 0.55, stagger: { amount: 0.22 }, ease: "power4.out", clearProps: "transform" }, 0.04);
    if (q("[data-mv]").length) tl.fromTo(q("[data-mv]"), { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, stagger: 0.055, clearProps: "opacity,transform" }, 0.12);
    if (q("[data-placa]").length) tl.fromTo(q("[data-placa]"), { clipPath: "inset(0% 9% 62% 9% round 44px)", y: 26 }, { clipPath: "inset(0% 0% 0% 0% round 28px)", y: 0, duration: cine ? 0.95 : 0.6, ease: "power4.out", clearProps: "clipPath,transform" }, 0);
    if (q("[data-num]").length) tl.fromTo(q("[data-num]"), { xPercent: 14, opacity: 0 }, { xPercent: 0, opacity: 1, duration: 0.9, clearProps: "opacity,transform" }, 0);
    if (cine && q("[data-cena]").length) { tl.fromTo(q("[data-cena]"), { scale: 1.12 }, { scale: 1, duration: 1.5, ease: "power2.out" }, 0); }
  }, el);
  return () => ctx.revert();
}
