import { gsap, ScrollTrigger } from "@/motion/gsap";

/** Placas de laca: assentam uma vez ao entrar na tela; depois, só o reflexo da luz de estúdio corre com a rolagem. Nada se deforma. */
export function montarLaca(grade: HTMLElement): () => void {
  const mm = gsap.matchMedia();
  mm.add("(prefers-reduced-motion: no-preference)", () => {
    const cels = grade.querySelectorAll(".in-cel"), imgs = grade.querySelectorAll(".in-cena img"), luzes = grade.querySelectorAll(".in-cena i");
    // só transform e opacidade: os links seguem alcançáveis pelo teclado antes da rolagem
    gsap.timeline({ scrollTrigger: { trigger: grade, start: "top 88%", once: true }, defaults: { ease: "power3.out" } })
      .from(cels, { y: 26, opacity: 0, duration: 0.65, stagger: 0.07, clearProps: "transform,opacity" })
      .from(imgs, { scale: 1.09, duration: 1.2, stagger: 0.07, clearProps: "transform" }, 0);
    if (!document.documentElement.hasAttribute("data-leve")) gsap.fromTo(luzes, { xPercent: -140 }, { xPercent: 240, ease: "none", stagger: 0.05, scrollTrigger: { trigger: grade, start: "top bottom", end: "bottom top", scrub: 0.4 } });
  });
  ScrollTrigger.refresh();
  return () => mm.revert();
}
