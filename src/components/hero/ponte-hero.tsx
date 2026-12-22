"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./ponte-hero.css";

gsap.registerPlugin(ScrollTrigger);

/**
 * Costura entre a capa e o acesso rápido, em uma só cena e sem enfeite solto:
 *  - a capa recua (leve escala e descida, presa à rolagem — ver ponte-hero.css) enquanto a página seguinte chega;
 *  - um único fio de luz se desenha do centro para as pontas, marcando a passagem;
 *  - o título do acesso rápido entra por máscara (sobe de dentro de uma janela, nítido ao final), do rótulo ao título;
 *  - o brilho vermelho da esfera "desce" com a rolagem até o cartão central (halo suave).
 * Sem movimento: tudo aparece já desenhado, sem animar.
 */
export function PonteHero() {
  const raiz = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const fio = el.querySelector<HTMLElement>(".pt-fio");
      const brilho = el.querySelector<HTMLElement>(".pt-fio-brilho");
      const luz = el.querySelector<HTMLElement>(".pt-luz");
      el.setAttribute("data-anim", "");

      // 1) o fio se desenha do centro para as pontas e o brilho o atravessa uma vez
      gsap.set(fio, { scaleX: 0, opacity: 0 });
      gsap.set(brilho, { xPercent: -130 });
      const tl = gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: el, start: "top 96%", end: "bottom 52%", scrub: 0.6 } });
      tl.to(fio, { scaleX: 1, opacity: 1, duration: 0.6, ease: "power2.out" }, 0).to(brilho, { xPercent: 130, duration: 0.7 }, 0.3);

      // 2) rótulo e título do acesso rápido entram por máscara
      const cab = document.querySelector<HTMLElement>(".cmod-cab");
      const entrada: gsap.core.Tween[] = [];
      if (cab) {
        const eye = cab.querySelector<HTMLElement>(".cmod-eye");
        const barra = cab.querySelector<HTMLElement>(".cmod-eye i");
        const h2 = cab.querySelector<HTMLElement>("h2");
        if (h2 && !h2.dataset.mascara) {
          h2.dataset.mascara = "1";
          const texto = h2.textContent ?? "";
          h2.setAttribute("aria-label", texto);
          h2.innerHTML = texto.split(" ").map((p) => `<span class="pt-m" aria-hidden="true"><span class="pt-p">${p}</span></span>`).join(" ");
        }
        const palavras = cab.querySelectorAll<HTMLElement>(".pt-p");
        if (eye) gsap.set(eye, { autoAlpha: 0, y: 10 });
        if (barra) gsap.set(barra, { scaleX: 0, transformOrigin: "left center" });
        gsap.set(palavras, { yPercent: 115, rotate: 3, filter: "blur(6px)" });
        const t = gsap.timeline({ scrollTrigger: { trigger: cab, start: "top 84%", once: true } });
        if (eye) t.to(eye, { autoAlpha: 1, y: 0, duration: 0.7, ease: "power3.out" }, 0);
        if (barra) t.to(barra, { scaleX: 1, duration: 0.8, ease: "expo.out" }, 0.05);
        t.to(palavras, { yPercent: 0, rotate: 0, filter: "blur(0px)", duration: 1.05, ease: "expo.out", stagger: 0.09 }, 0.12);
        entrada.push(t as unknown as gsap.core.Tween);
      }

      // 3) halo da esfera descendo até o cartão central
      const alvoY = (sel: string) => {
        const a = document.querySelector(sel);
        if (!a) return null;
        const r = a.getBoundingClientRect(), b = el.getBoundingClientRect();
        return r.top + r.height / 2 - b.top;
      };
      const luzTl = luz
        ? gsap.fromTo(
            luz,
            { y: () => alvoY(".hx-esfera-w") ?? -el.offsetHeight, opacity: 0.0, scale: 0.8 },
            {
              y: () => alvoY(".cmod-palco") ?? el.offsetHeight, opacity: 1, scale: 1.1, ease: "none",
              scrollTrigger: { trigger: document.querySelector(".ho-hero") ?? el, start: "30% 80%", endTrigger: document.querySelector(".cmod-palco") ?? el, end: "center 62%", scrub: 0.8, invalidateOnRefresh: true },
            },
          )
        : null;

      // 4) a página seguinte "sobe" como uma folha: cantos arredondados que se desfazem e o palco chega com profundidade
      const cmod = document.querySelector<HTMLElement>(".cmod");
      const palco = document.querySelector<HTMLElement>(".cmod-palco");
      const folha = cmod ? ScrollTrigger.create({ trigger: cmod, start: "top 98%", end: "top 38%", scrub: 0.5, onUpdate: (self) => { cmod.style.setProperty("--folha", self.progress.toFixed(3)); } }) : null;
      const chegada = palco ? ScrollTrigger.create({ trigger: palco, start: "top 108%", end: "top 52%", scrub: 0.6, onUpdate: (self) => { palco.style.setProperty("--chega", self.progress.toFixed(3)); } }) : null;
      if (cmod) cmod.style.setProperty("--folha", "0");
      if (palco) palco.style.setProperty("--chega", "0");

      return () => {
        folha?.kill();
        chegada?.kill();
        cmod?.style.removeProperty("--folha");
        palco?.style.removeProperty("--chega");
        luzTl?.scrollTrigger?.kill();
        entrada.forEach((t) => (t as unknown as gsap.core.Timeline).scrollTrigger?.kill());
        el.removeAttribute("data-anim");
      };
    });
    return () => mm.revert();
  }, []);

  return (
    <div className="pt" ref={raiz} aria-hidden="true">
      <i className="pt-fio"><i className="pt-fio-brilho" /></i>
      <i className="pt-luz" />
    </div>
  );
}
