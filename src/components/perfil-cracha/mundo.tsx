"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { gsap } from "@/motion/gsap";
import { CENAS } from "./tipos";

/**
 * As quatro cenas ficam no mesmo espaço e a troca é uma única câmera andando entre elas, sem corte nem dissolução: vira a quina para a
 * parede ao lado, atravessa o painel que se abre ou desce como grua. Em repouso não há transformação nenhuma (texto nítido e rolagem normal).
 */
type Pose = { x: number; y: number; z: number; ry: number; rx: number; recuo: number; abre: boolean };
const passagem = (de: number, para: number, P: number): Pose => {
  const d = para > de ? 1 : -1, par = `${Math.min(de, para)}${Math.max(de, para)}`;
  if (par === "01") return { x: 0, y: 0, z: 0, ry: 45 * d, rx: 0, recuo: 0.16, abre: false }; // quina
  if (par === "12") return { x: 0, y: 0, z: -1.55 * P * d, ry: 0, rx: 0, recuo: 0, abre: true }; // atravessa
  if (par === "23") return { x: 0, y: 0.3 * P * d, z: 0, ry: 0, rx: 52 * d, recuo: 0.1, abre: false }; // grua
  return { x: 0.25 * P * d, y: 0, z: 0, ry: 62 * d, rx: 0, recuo: 0.5, abre: false }; // recua e contorna
};

export function Mundo({ cena, children }: { cena: number; children: ReactNode[] }) {
  const caixa = useRef<HTMLDivElement>(null), antes = useRef(cena), fim = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    const cx = caixa.current, de = antes.current; antes.current = cena; if (!cx || de === cena) return;
    fim.current?.();
    const A = cx.children[de] as HTMLElement, B = cx.children[cena] as HTMLElement, calmo = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // quem trocou de cena no meio da página volta ao começo da nova, sem a antiga dar um pulo
    const marco = cx.previousElementSibling?.previousElementSibling as HTMLElement | null, topoAbas = parseFloat(getComputedStyle(cx.previousElementSibling as HTMLElement).top) || 0, sobra = marco ? topoAbas - marco.getBoundingClientRect().top : 0;
    if (sobra > 1) window.scrollTo({ top: window.scrollY - sobra, behavior: "instant" as ScrollBehavior });
    if (calmo) return;
    const r = cx.getBoundingClientRect(), z = r.width / (cx.offsetWidth || 1) || 1, W = cx.clientWidth, P = Math.min(W * 1.25, 820), Yc = Math.max(120, (window.innerHeight * 0.56 - r.top) / z), topo = sobra > 1 ? -sobra / z : 0;
    A.dataset.sai = ""; A.style.top = `${topo}px`; cx.dataset.anda = ""; cx.style.perspective = `${P}px`; cx.style.perspectiveOrigin = `50% ${Yc}px`; cx.style.minHeight = `${Math.max(A.offsetHeight + topo, B.offsetHeight)}px`;
    A.style.transformOrigin = `50% ${Yc - topo}px`; B.style.transformOrigin = `50% ${Yc}px`;
    const f = passagem(de, cena, P), avanca = cena > de;
    const vista = (t: number) => new DOMMatrix().translate(0, 0, P).rotateAxisAngle(1, 0, 0, -f.rx * t).rotateAxisAngle(0, 1, 0, f.ry * t).translate(-f.x * t, -f.y * t, -(f.z * t + f.recuo * P * Math.sin(Math.PI * t)) - P);
    const MB = vista(1).inverse(), blocos = [...(avanca ? A : B).querySelectorAll<HTMLElement>("[data-bloco]")], e = { t: 0 };
    const pinta = () => {
      const V = vista(e.t); A.style.transform = V.toString(); B.style.transform = V.multiply(MB).toString();
      if (f.abre) { // o painel da frente se abre ao meio e a câmera passa
        const k = avanca ? e.t : 1 - e.t, q = Math.min(1, k / 0.42); blocos.forEach((b, i) => { b.style.transform = `translate3d(${(i % 2 ? 1 : -1) * q * (2 - q) * W * 1.05}px,0,0)`; });
        const [perto, longe] = avanca ? [A, B] : [B, A]; perto.style.opacity = String(Math.max(0, Math.min(1, (0.46 - k) / 0.1))); longe.style.opacity = String(Math.max(0, Math.min(1, (k - 0.1) / 0.22)));
      } else { A.style.opacity = String(Math.min(1, (1 - e.t) * 5)); B.style.opacity = String(Math.min(1, e.t * 6)); }
    };
    const tw = gsap.to(e, { t: 1, duration: 0.95, ease: "power3.inOut", onUpdate: pinta, onComplete: () => fim.current?.() });
    fim.current = () => { fim.current = null; tw.kill(); delete A.dataset.sai; delete cx.dataset.anda; for (const el of [A, B]) el.removeAttribute("style"); blocos.forEach((b) => { b.style.transform = ""; }); cx.removeAttribute("style"); };
    pinta();
  }, [cena]);
  useLayoutEffect(() => () => fim.current?.(), []);
  return (
    <div className="pf-mundo" ref={caixa}>
      {children.map((c, i) => <section key={CENAS[i]} id={`pf-cena-${i}`} role="tabpanel" aria-labelledby={`pf-aba-${i}`} className="pf-cena" data-ativa={i === cena ? "" : undefined} inert={i !== cena}>{c}</section>)}
    </div>
  );
}
