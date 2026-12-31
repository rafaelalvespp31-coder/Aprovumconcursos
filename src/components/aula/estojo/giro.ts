/** Giro dos instrumentos: 9 ângulos renderizados de cada um (0 a 8). Seguem o dedo, a rolagem e a inclinação do aparelho e voltam à pose. */
const POSE = [3, 5, 4, 5] as const, N = 8;
export function ligarGiro(barra: HTMLElement, objetos: HTMLElement[]): () => void {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  const st = objetos.map((_, i) => ({ a: 0, v: 0, q: -1, pose: POSE[i % POSE.length]! })); let raf = 0, antes = 0, x: number | null = null, rol = 0, inc = 0, y0 = scrollY, meios: number[] = [];
  const pintar = () => st.forEach((s, i) => { const q = Math.round(Math.max(0, Math.min(N, s.a))); if (q !== s.q) { s.q = q; objetos[i]!.style.setProperty("--f", String(q)); } });
  const passo = (t: number) => {
    const dt = Math.min(0.04, (t - (antes || t - 16)) / 1000); antes = t; rol *= Math.exp(-dt * 6); let mexe = Math.abs(rol) > 0.05;
    st.forEach((s, i) => { const alvo = x === null ? s.pose + rol + inc : 4 + Math.max(-4, Math.min(4, (x - meios[i]!) / 26)); s.v += ((alvo - s.a) * 90 - s.v * 11) * dt; s.a += s.v * dt; if (Math.abs(alvo - s.a) > 0.05 || Math.abs(s.v) > 0.2) mexe = true; }); pintar();
    if (mexe) raf = requestAnimationFrame(passo); else raf = antes = 0;
  };
  const acordar = () => { if (!raf && !document.hidden) raf = requestAnimationFrame(passo); };
  const mover = (e: PointerEvent) => { if (x === null) meios = objetos.map((o) => { const r = o.getBoundingClientRect(); return r.left + r.width / 2; }); x = e.clientX; acordar(); }, soltar = () => { x = null; acordar(); };
  const rolar = () => { const d = scrollY - y0; y0 = scrollY; if (document.documentElement.dataset.nivel === "performance") return; rol = Math.max(-3.4, Math.min(3.4, rol + d * 0.03)); acordar(); };
  const inclinar = (e: DeviceOrientationEvent) => { if (e.gamma === null) return; const n = Math.max(-2, Math.min(2, e.gamma / 18)); if (Math.abs(n - inc) > 0.4) { inc = n; acordar(); } };
  const ev: Array<[EventTarget, string, EventListener]> = [[barra, "pointerdown", mover as EventListener], [barra, "pointermove", mover as EventListener], [barra, "pointerleave", soltar], [window, "pointerup", soltar], [window, "pointercancel", soltar], [window, "scroll", rolar], [window, "deviceorientation", inclinar as EventListener]];
  ev.forEach(([a, n, f]) => a.addEventListener(n, f, { passive: true })); acordar();
  return () => { cancelAnimationFrame(raf); ev.forEach(([a, n, f]) => a.removeEventListener(n, f)); };
}
