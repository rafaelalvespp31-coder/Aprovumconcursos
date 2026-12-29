import { gsap } from "@/motion/gsap";
import type { Cena } from "./dimensao";

/**
 * A abertura do campo, em seis segundos: desperta, se dobra, atravessa a quarta dimensão, se reorganiza e fica viva. Na mesma visita,
 * da segunda vez em diante, ele só se abre. Não prende nada: a página e a esfera respondem o tempo todo.
 */
export function apresentar(cena: Cena): gsap.core.Timeline {
  let vista = false; try { vista = !!sessionStorage.getItem("aprovum:campo"); sessionStorage.setItem("aprovum:campo", "1"); } catch { /* sem armazenamento: apresenta de novo */ }
  gsap.killTweensOf(cena); Object.assign(cena, { abre: 0, distorce: 0.15, quarta: 0, luz: 0.2 });
  if (vista) return gsap.timeline({ id: "campo-volta" }).to(cena, { abre: 1, distorce: 1, luz: 1, duration: 1.5, ease: "power3.out" });
  return gsap.timeline({ id: "campo-abertura" })
    .to(cena, { abre: 1, duration: 1.9, ease: "power3.out" }, 0).to(cena, { luz: 0.6, duration: 1.4, ease: "sine.inOut" }, 0.2) // desperta
    .to(cena, { distorce: 2.1, duration: 2, ease: "sine.inOut" }, 0.7) // o espaço cede
    .to(cena, { quarta: 1, duration: 3.6, ease: "sine.inOut" }, 1.5).to(cena, { luz: 1.5, duration: 1.5, ease: "sine.inOut" }, 1.9) // a volta pelo quarto eixo
    .to(cena, { distorce: 1, duration: 2, ease: "sine.inOut" }, 3.9).to(cena, { luz: 1, duration: 1.8, ease: "sine.inOut" }, 4.1).to(cena, { quarta: 0, duration: 2.4, ease: "sine.inOut" }, 4.2); // reorganiza
}
