import { gsap } from "@/motion/gsap";
import type { Cena } from "./dimensao";

/**
 * A abertura da base: a brasa acende, o tempo corre para trás enquanto as peças sobem da chapa e as garras se fecham na esfera; então o
 * mecanismo inverte, dispara e entra no ritmo. Na mesma visita, da segunda vez em diante, ela só se monta depressa. Não prende nada.
 */
export function apresentar(cena: Cena): gsap.core.Timeline {
  let vista = false; try { vista = !!sessionStorage.getItem("aprovum:base"); sessionStorage.setItem("aprovum:base", "1"); } catch { /* sem armazenamento: apresenta de novo */ }
  gsap.killTweensOf(cena); Object.assign(cena, { abre: 0.02, distorce: 0, quarta: 0, luz: 0.2 });
  if (vista) return gsap.timeline({ id: "base-volta" }).to(cena, { abre: 1, luz: 1, duration: 1.3, ease: "power3.out" });
  return gsap.timeline({ id: "base-abertura" })
    .to(cena, { luz: 1.5, duration: 1.2, ease: "sine.inOut" }, 0).to(cena, { quarta: 1, duration: 1.1, ease: "power2.in" }, 0.2).to(cena, { abre: 1, duration: 2.3, ease: "power3.inOut" }, 0.5)
    .to(cena, { quarta: 0, duration: 1.1, ease: "power2.out" }, 1.9).to(cena, { distorce: 1, duration: 0.9, ease: "power2.in" }, 2.3).to(cena, { distorce: 0, duration: 2.4, ease: "power2.out" }, 3.2).to(cena, { luz: 1, duration: 1.8, ease: "sine.inOut" }, 3.2);
}
