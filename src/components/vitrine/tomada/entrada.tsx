"use client";

import { useEffect } from "react";
import { gsap } from "@/motion/gsap";

/** Entrada da primeira tela: as linhas sobem de trás da própria base e "sempre" se alarga até a borda (eixo de largura da fonte). */
export function Entrada() {
  useEffect(() => {
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.timeline({ defaults: { ease: "expo.out", duration: 1 } })
        .from(".en-l > span", { yPercent: 108, stagger: 0.09 }, 0)
        .fromTo(".en-sempre", { "--wd": 62 }, { "--wd": 125, duration: 1.5, ease: "expo.inOut", clearProps: "--wd" }, 0.25)
        .from(".en-oferta > *", { y: 28, autoAlpha: 0, stagger: 0.07, duration: 0.8, clearProps: "all" }, 0.35);
    });
    return () => mm.revert();
  }, []);
  return null;
}
