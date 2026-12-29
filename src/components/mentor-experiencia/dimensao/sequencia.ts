import { gsap } from "@/motion/gsap";
import type { Cena } from "./dimensao";

/**
 * A abertura da base: as fitas se tecem uma a uma em volta do núcleo, o anel atravessa o quarto eixo e se equilibra. Na mesma visita, da
 * segunda vez em diante, ela só se tece depressa. Não prende nada: a página e a esfera respondem o tempo todo.
 */
export function apresentar(cena: Cena): gsap.core.Timeline {
  let vista = false; try { vista = !!sessionStorage.getItem("aprovum:base"); sessionStorage.setItem("aprovum:base", "1"); } catch { /* sem armazenamento: apresenta de novo */ }
  gsap.killTweensOf(cena); Object.assign(cena, { abre: 0, distorce: 0, quarta: 0, luz: 0 });
  if (vista) return gsap.timeline({ id: "base-volta" }).to(cena, { abre: 1, luz: 1, duration: 1.4, ease: "power2.out" });
  return gsap.timeline({ id: "base-abertura" })
    .to(cena, { abre: 1, duration: 2.9, ease: "power2.inOut" }, 0).to(cena, { luz: 1.5, duration: 1.6, ease: "sine.inOut" }, 1.5) // tece e acende
    .to(cena, { quarta: 1, duration: 1.7, ease: "sine.inOut" }, 2.1).to(cena, { distorce: 1, duration: 1.5, ease: "sine.inOut" }, 2) // passa pelo quarto eixo, rolando
    .to(cena, { quarta: 0, duration: 2, ease: "power2.inOut" }, 3.8).to(cena, { distorce: 0, duration: 2.4, ease: "sine.inOut" }, 3.5).to(cena, { luz: 1, duration: 1.8, ease: "sine.inOut" }, 3.8); // e se equilibra
}
