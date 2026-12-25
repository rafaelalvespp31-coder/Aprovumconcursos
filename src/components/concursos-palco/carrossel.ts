import { gsap } from "@/motion/gsap";

/**
 * As placas giram em volta de uma plataforma. Só `transform` e a opacidade do escurecido mudam; o arrasto é horizontal (a rolagem vertical da
 * página continua do navegador), com inércia e encaixe na placa mais próxima. Com menos de cinco editais a fila tem começo e fim.
 */
export interface Carrossel { ir: (i: number) => void; passo: (d: number) => void; off: () => void }

/** Raio do giro, em larguras de placa. O trilho (public/fundos/trilho.webp) foi modelado com este raio e com a perspectiva do CSS: mudar um pede refazer o outro. */
const RAIO = 1.82, PASSO = (32 * Math.PI) / 180;
export function montarCarrossel(palco: HTMLElement, op: { inicial: number; aoMudar: (i: number) => void; aoAbrir: () => void }): Carrossel {
  const placas = [...palco.querySelectorAll<HTMLElement>("[data-placa]")], n = placas.length, volta = n >= 5;
  const calmo = window.matchMedia("(prefers-reduced-motion: reduce)").matches, fino = window.matchMedia("(hover:hover) and (pointer:fine)").matches;
  const e = { v: calmo ? op.inicial : op.inicial - 2.4, rx: 0, ry: 0, luz: 0 };
  let W = 1, atual = op.inicial, alvo = op.inicial, tw: gsap.core.Tween | null = null;
  const mod = (a: number) => ((a % n) + n) % n;
  const dist = (i: number) => { if (!volta) return i - e.v; const d = mod(i - e.v); return d > n / 2 ? d - n : d; };
  const pintar = () => {
    const R = W * RAIO;
    placas.forEach((p, i) => {
      const k = dist(i), a = Math.abs(k), longe = a > 1.8;
      p.style.visibility = longe ? "hidden" : "visible"; if (longe) return;
      const g = k * PASSO, perto = Math.max(0, 1 - a);
      p.style.transform = `translate3d(${(Math.sin(g) * R).toFixed(2)}px,0,${((Math.cos(g) - 1) * R).toFixed(2)}px) rotateY(${(k * 32 + e.ry * perto).toFixed(2)}deg) rotateX(${(e.rx * perto).toFixed(2)}deg)`;
      p.style.opacity = a > 1.25 ? ((1.8 - a) / 0.55).toFixed(3) : ""; p.style.zIndex = String(50 - Math.round(a * 10)); p.style.setProperty("--s", Math.min(0.78, a * 0.42).toFixed(3)); p.style.setProperty("--l", (e.luz * perto - k * 0.5).toFixed(3));
    });
    const i = volta ? mod(Math.round(e.v)) : Math.max(0, Math.min(n - 1, Math.round(e.v)));
    if (i !== atual) { atual = i; op.aoMudar(i); }
  };
  const levar = (v: number, dur = 0.85) => { alvo = volta ? v : Math.max(0, Math.min(n - 1, v)); tw?.kill(); if (calmo) { e.v = alvo; pintar(); return; } tw = gsap.to(e, { v: alvo, duration: dur, ease: "power3.out", onUpdate: pintar }); };
  const ir = (i: number) => { if (!volta) return levar(i); const d = mod(i - alvo); levar(alvo + (d > n / 2 ? d - n : d)); };
  const passo = (d: number) => levar(Math.round(alvo) + d);

  // arrasto
  let x0 = 0, y0 = 0, v0 = 0, xa = 0, ta = 0, vel = 0, ativo = false, arrastou = false;
  const baixo = (ev: PointerEvent) => { if (ev.button) return; ativo = true; arrastou = false; x0 = xa = ev.clientX; y0 = ev.clientY; v0 = e.v; ta = ev.timeStamp; vel = 0; };
  const move = (ev: PointerEvent) => {
    if (ativo) {
      const dx = ev.clientX - x0;
      if (!arrastou) { if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(ev.clientY - y0)) return; arrastou = true; tw?.kill(); v0 = e.v; x0 = ev.clientX; palco.setPointerCapture(ev.pointerId); palco.dataset.arrasta = ""; return; }
      const dt = Math.max(1, ev.timeStamp - ta); vel = vel * 0.6 + ((ev.clientX - xa) / dt) * 0.4; xa = ev.clientX; ta = ev.timeStamp;
      let v = v0 - dx / (W * 0.95); if (!volta) { if (v < 0) v *= 0.3; if (v > n - 1) v = n - 1 + (v - n + 1) * 0.3; } e.v = v; pintar(); return;
    }
    if (!fino || calmo || ev.pointerType !== "mouse") return;
    const r = palco.getBoundingClientRect(), mx = (ev.clientX - r.left) / r.width - 0.5, my = (ev.clientY - r.top) / r.height - 0.5;
    gsap.to(e, { rx: -my * 13, ry: mx * 22, luz: mx * 1.6, duration: 0.6, ease: "power2.out", overwrite: "auto", onUpdate: pintar });
  };
  const solta = () => { if (!ativo) return; ativo = false; if (!arrastou) return; delete palco.dataset.arrasta; levar(Math.round(e.v - Math.max(-1.6, Math.min(1.6, (vel * 190) / (W * 0.95))))); setTimeout(() => { arrastou = false; }, 0); };
  const cancela = () => { if (!ativo) return; ativo = false; if (arrastou) { delete palco.dataset.arrasta; levar(Math.round(e.v)); arrastou = false; } };
  const sai = () => { if (!ativo) gsap.to(e, { rx: 0, ry: 0, luz: 0, duration: 0.8, ease: "power2.out", overwrite: "auto", onUpdate: pintar }); };
  const clique = (ev: MouseEvent) => { if (arrastou) { ev.preventDefault(); ev.stopPropagation(); return; } const p = (ev.target as HTMLElement).closest<HTMLElement>("[data-placa]"); if (!p) return; const i = placas.indexOf(p); if (i === atual) op.aoAbrir(); else ir(i); };
  palco.addEventListener("pointerdown", baixo); palco.addEventListener("pointermove", move); palco.addEventListener("pointerup", solta); palco.addEventListener("pointercancel", cancela); palco.addEventListener("pointerleave", sai); palco.addEventListener("click", clique, true);
  const medir = () => { W = placas[0]?.offsetWidth || 1; pintar(); }, ro = new ResizeObserver(medir); ro.observe(palco); medir();
  palco.dataset.pronto = "";
  if (!calmo) tw = gsap.to(e, { v: op.inicial, duration: 1.5, ease: "power4.out", delay: 0.1, onUpdate: pintar });
  return { ir, passo, off: () => { tw?.kill(); gsap.killTweensOf(e); ro.disconnect(); palco.removeEventListener("pointerdown", baixo); palco.removeEventListener("pointermove", move); palco.removeEventListener("pointerup", solta); palco.removeEventListener("pointercancel", cancela); palco.removeEventListener("pointerleave", sai); palco.removeEventListener("click", clique, true); } };
}
