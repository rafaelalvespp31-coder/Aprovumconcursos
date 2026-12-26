import { gsap } from "@/motion/gsap";

/**
 * O mecanismo da gaveta. As pastas ficam em pé, uma atrás da outra; `v` é a posição (0 = a primeira na frente). Folhear faz a da frente tombar
 * e descer atrás do painel. As medidas estão em "u" (1/390 da largura do palco) e usam a mesma câmera do cenário renderizado
 * (perspective 1000u, origem 760u acima do piso): mudar um pede refazer o outro. Só `transform` e opacidade mudam.
 */
export interface Folhear { ir: (i: number) => void; passo: (d: number) => void; sobe: (i: number, abre: () => void) => void; off: () => void }
const PRIMEIRO = 84, VAO = 64, ATRAS = 5.4;
export const calmo = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function montar(palco: HTMLElement, op: { inicial: number; entrada: boolean; aoMudar: (i: number) => void; aoAbrir: () => void }): Folhear {
  const pastas = [...palco.querySelectorAll<HTMLElement>("[data-pasta]")], n = pastas.length, parado = calmo();
  const e = { v: op.inicial }, alto = pastas.map(() => ({ y: 0 })); let u = 1, atual = op.inicial, alvo = op.inicial, tw: gsap.core.Tween | null = null, preso = false;
  const pintar = () => {
    pastas.forEach((p, i) => {
      const d = i - e.v, some = d < -0.97 || d > ATRAS + 0.6; p.style.visibility = some ? "hidden" : "visible"; if (some) return;
      let y = -alto[i]!.y, z: number, rx: number;
      if (d >= 0) { z = -34 - Math.min(d, 1) * PRIMEIRO - Math.max(0, Math.min(d, ATRAS + 0.6) - 1) * VAO; rx = 2.5 + Math.min(d, 1) * 1.5; }
      else { const t = -d; z = -34 + t * 26; rx = 2.5 - 74 * t ** 1.25; y += 250 * t ** 2.1; }
      p.style.transform = `translate3d(0,${(y * u).toFixed(2)}px,${(z * u).toFixed(2)}px) rotateX(${rx.toFixed(2)}deg)`;
      p.style.opacity = d > ATRAS - 0.4 ? Math.max(0, 1 - (d - ATRAS + 0.4)).toFixed(3) : ""; p.style.zIndex = String(500 - i);
      p.style.setProperty("--s", (d >= 0 ? Math.min(0.52, d * 0.115) : Math.min(0.5, -d * 0.6)).toFixed(3)); p.style.setProperty("--l", d.toFixed(3));
    });
    const i = Math.max(0, Math.min(n - 1, Math.round(e.v))); if (i !== atual) { atual = i; op.aoMudar(i); if (vibra) navigator.vibrate?.(6); }
  };
  let vibra = false;
  const levar = (v: number, dur = 0.7) => { alvo = Math.max(0, Math.min(n - 1, v)); tw?.kill(); if (parado) { e.v = alvo; pintar(); return; } tw = gsap.to(e, { v: alvo, duration: dur + Math.min(0.7, Math.abs(alvo - e.v) * 0.07), ease: "power3.out", onUpdate: pintar }); };
  // a pasta sob o dedo ou o ponteiro sobe um pouco, como quem a escolhe pela aba
  const erguer = (k: number) => alto.forEach((a, i) => { const y = i === k ? 13 : 0; if (a.y !== y) gsap.to(a, { y, duration: 0.32, ease: "power3.out", overwrite: true, onUpdate: pintar }); });
  const qual = (t: EventTarget | null) => pastas.indexOf((t as HTMLElement | null)?.closest?.<HTMLElement>("[data-pasta]") as HTMLElement);

  let x0 = 0, y0 = 0, v0 = 0, xa = 0, ta = 0, vel = 0, ativo = false, arrastou = false;
  const baixo = (ev: PointerEvent) => { if (ev.button || preso) return; ativo = true; arrastou = false; x0 = xa = ev.clientX; y0 = ev.clientY; ta = ev.timeStamp; vel = 0; if (!parado) erguer(qual(ev.target)); };
  const move = (ev: PointerEvent) => {
    if (!ativo) { if (ev.pointerType === "mouse" && !parado && !preso) erguer(qual(ev.target)); return; }
    const dx = ev.clientX - x0;
    if (!arrastou) { if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(ev.clientY - y0)) return; arrastou = vibra = true; tw?.kill(); v0 = e.v; x0 = ev.clientX; palco.setPointerCapture(ev.pointerId); palco.dataset.arrasta = ""; erguer(-1); return; }
    const dt = Math.max(1, ev.timeStamp - ta); vel = vel * 0.6 + ((ev.clientX - xa) / dt) * 0.4; xa = ev.clientX; ta = ev.timeStamp;
    let v = v0 - dx / (u * 176); if (v < 0) v *= 0.22; if (v > n - 1) v = n - 1 + (v - n + 1) * 0.22; e.v = v; pintar();
  };
  const solta = () => { if (!ativo) return; ativo = false; erguer(-1); if (!arrastou) return; delete palco.dataset.arrasta; levar(Math.round(e.v - Math.max(-3.4, Math.min(3.4, (vel * 210) / (u * 176))))); setTimeout(() => { arrastou = vibra = false; }, 0); };
  const cancela = () => { if (!ativo) return; ativo = false; erguer(-1); if (arrastou) { delete palco.dataset.arrasta; levar(Math.round(e.v)); arrastou = vibra = false; } };
  const sai = () => { if (!ativo) erguer(-1); };
  const clique = (ev: MouseEvent) => { if (arrastou || preso) { ev.preventDefault(); ev.stopPropagation(); return; } const i = qual(ev.target); if (i < 0) return; if (i === atual) op.aoAbrir(); else levar(i); };
  palco.addEventListener("pointerdown", baixo); palco.addEventListener("pointermove", move); palco.addEventListener("pointerup", solta); palco.addEventListener("pointercancel", cancela); palco.addEventListener("pointerleave", sai); palco.addEventListener("click", clique, true);
  const medir = () => { u = Math.min(palco.offsetWidth / 390, parseFloat(getComputedStyle(palco).getPropertyValue("--teto")) || 1.2); pintar(); }, ro = new ResizeObserver(medir); ro.observe(palco); medir(); palco.dataset.pronta = "";
  // entrada: alguém folheia do fundo até a pasta que interessa
  if (op.entrada && !parado) { e.v = n > 1 ? Math.max(-0.9, op.inicial - Math.min(3.2, n)) : -0.9; if (op.inicial === 0) e.v = -0.95; pintar(); atual = op.inicial; tw = gsap.to(e, { v: op.inicial, duration: 1.35, delay: 0.12, ease: "power4.out", onUpdate: pintar }); }

  return {
    ir: (i) => levar(i), passo: (d) => levar(Math.round(alvo) + d),
    /** Abrir: a pasta sobe da gaveta, a capa tomba e a folha cresce até virar a página. */
    sobe: (i, abre) => {
      const p = pastas[i]; if (!p || preso) return; if (parado) return abre();
      preso = true; tw?.kill(); e.v = i; pintar(); const capa = p.querySelector(".aq-capa"), folha = p.querySelector(".aq-folha"), a = alto[i]!; gsap.killTweensOf(a);
      gsap.timeline({ onComplete: abre })
        .to(a, { y: 118, duration: 0.42, ease: "power3.out", onUpdate: pintar }, 0)
        .to(capa, { rotationX: -152, duration: 0.56, ease: "power2.inOut" }, 0.12)
        .to(folha, { y: -26 * u, duration: 0.4, ease: "power3.out" }, 0.3);
    },
    off: () => { tw?.kill(); alto.forEach((a) => gsap.killTweensOf(a)); ro.disconnect(); palco.removeEventListener("pointerdown", baixo); palco.removeEventListener("pointermove", move); palco.removeEventListener("pointerup", solta); palco.removeEventListener("pointercancel", cancela); palco.removeEventListener("pointerleave", sai); palco.removeEventListener("click", clique, true); },
  };
}

/** A folha da pasta aberta cresce até cobrir a tela; quando some, a página da matéria já está embaixo. */
export function folhaVirarPagina(de: HTMLElement | null, troca: () => void) {
  if (!de || calmo()) return troca();
  const r = de.getBoundingClientRect(), f = document.createElement("div"); f.className = "aq-voo"; document.body.append(f);
  const topo = Math.max(0, innerHeight - r.bottom), lado = Math.max(0, r.left);
  gsap.timeline({ onComplete: () => f.remove() })
    .fromTo(f, { clipPath: `inset(${Math.max(0, r.top)}px ${lado}px ${topo}px ${lado}px round 12px)` }, { clipPath: "inset(0px 0px 0px 0px round 0px)", duration: 0.42, ease: "power3.inOut" })
    .add(troca).to(f, { opacity: 0, duration: 0.3, ease: "power1.out" }, "+=.04");
}
