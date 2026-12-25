/**
 * O crachá pendurado: um pêndulo (giro em torno do alto do cordão) com torção própria. Arrastar puxa o crachá; ao soltar, ele balança até
 * parar. Tocar vira. O laço de quadros só existe enquanto há movimento.
 */
export interface Pendulo { empurra: (forca: number) => void; vira: (voltas: number) => void; off: () => void }

const rad = 180 / Math.PI;
export function montarPendulo(haste: HTMLElement, cartao: HTMLElement, op: { toque: () => void; lado: (verso: boolean) => void }): Pendulo {
  const calmo = window.matchMedia("(prefers-reduced-motion: reduce)").matches, fino = window.matchMedia("(hover:hover) and (pointer:fine)").matches;
  const e = { a: 0, va: 0, y: 0, vy: 0, x: 0, vx: 0 };
  let alvoA = 0, alvoY = 0, alvoX = 0, base = 0, preso = false, raf = 0, antes = 0, verso = false;
  const pintar = () => {
    haste.style.transform = `rotate(${(e.a * rad).toFixed(3)}deg)`;
    cartao.style.transform = `rotateX(${e.x.toFixed(2)}deg) rotateY(${e.y.toFixed(2)}deg)`;
    haste.style.setProperty("--g", (Math.sin((e.y / rad)) + e.a * 2.2).toFixed(3)); haste.style.setProperty("--a", (e.a * rad).toFixed(2));
    const v = Math.cos(e.y / rad) < 0; if (v !== verso) { verso = v; op.lado(v); }
  };
  const passo = (t: number) => {
    let dt = Math.min(0.034, (t - antes) / 1000 || 0.016); antes = t; const n = Math.max(1, Math.round(dt / 0.008)); dt /= n;
    for (let i = 0; i < n; i++) {
      // solto: gravidade e atrito do ar. preso: a mão puxa como mola firme
      e.va += (preso ? (alvoA - e.a) * 210 - e.va * 21 : -Math.sin(e.a) * 27 - e.va * 1.55) * dt; e.a += e.va * dt;
      e.vy += ((alvoY + base - e.y) * 62 - e.vy * 9.5) * dt; e.y += e.vy * dt;
      e.vx += ((alvoX - e.x) * 80 - e.vx * 13) * dt; e.x += e.vx * dt;
    }
    pintar();
    const parado = !preso && Math.abs(e.a) < 0.0006 && Math.abs(e.va) < 0.004 && Math.abs(e.y - alvoY - base) < 0.06 && Math.abs(e.vy) < 0.4 && Math.abs(e.x - alvoX) < 0.05;
    if (parado) { e.a = 0; e.va = 0; e.y = alvoY + base; e.vy = 0; e.x = alvoX; pintar(); raf = 0; return; }
    raf = requestAnimationFrame(passo);
  };
  const acorda = () => { if (!raf) { antes = performance.now(); raf = requestAnimationFrame(passo); } };

  let x0 = 0, y0 = 0, xa = 0, ativo = false, puxou = false;
  const baixo = (ev: PointerEvent) => { if (ev.button) return; ativo = true; puxou = false; x0 = xa = ev.clientX; y0 = ev.clientY; };
  const move = (ev: PointerEvent) => {
    if (ativo) {
      const dx = ev.clientX - x0;
      if (!puxou) { if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(ev.clientY - y0)) return; puxou = true; preso = !calmo; cartao.setPointerCapture(ev.pointerId); }
      if (calmo) return;
      const r = haste.getBoundingClientRect(); const lim = window.innerWidth < 1000 ? 0.2 : 0.32; alvoA = Math.max(-lim, Math.min(lim, -Math.atan2(dx, Math.max(260, r.height * 0.8)))); e.vy += (ev.clientX - xa) * 5; xa = ev.clientX; acorda(); return;
    }
    if (!fino || calmo || ev.pointerType !== "mouse") return;
    const r = cartao.getBoundingClientRect(); alvoY = ((ev.clientX - r.left) / r.width - 0.5) * 26; alvoX = (0.5 - (ev.clientY - r.top) / r.height) * 14; acorda();
  };
  const solta = () => { ativo = false; if (preso) { preso = false; alvoA = 0; acorda(); } };
  const sai = () => { if (!ativo) { alvoY = 0; alvoX = 0; acorda(); } };
  const clique = (ev: MouseEvent) => { if (puxou) { ev.preventDefault(); puxou = false; return; } op.toque(); };
  cartao.addEventListener("pointerdown", baixo); cartao.addEventListener("pointermove", move); cartao.addEventListener("pointerup", solta); cartao.addEventListener("pointercancel", solta); cartao.addEventListener("pointerleave", sai); cartao.addEventListener("click", clique);
  if (!calmo) { e.a = 0.2; e.y = -74; acorda(); } // chega balançando e assenta
  return {
    empurra: (f) => { if (calmo) return; e.va += f; acorda(); },
    vira: (v) => { base += v * 180; if (calmo) { e.y = base; pintar(); } else acorda(); },
    off: () => { cancelAnimationFrame(raf); cartao.removeEventListener("pointerdown", baixo); cartao.removeEventListener("pointermove", move); cartao.removeEventListener("pointerup", solta); cartao.removeEventListener("pointercancel", solta); cartao.removeEventListener("pointerleave", sai); cartao.removeEventListener("click", clique); },
  };
}
