/* Orbe do Mentor (estilo orbe de voz): aura fluida em canvas + esfera que respira, se deforma e "fala" de tempos em tempos.
   Tudo em código: só transform/opacity no DOM e um canvas pequeno; pausa fora da tela, com a aba oculta e quando o edital está aberto. */
export default function initOrb(root: HTMLElement, onOpen: () => void, reduced: boolean): () => void {
  const btn = root.querySelector<HTMLButtonElement>(".morb");
  const cv = root.querySelector<HTMLCanvasElement>(".morb-aura");
  const corpo = root.querySelector<HTMLElement>(".morb-corpo");
  const ctx = cv?.getContext("2d");
  if (!btn || !cv || !corpo || !ctx) return () => {};

  let W = 2, H = 2, dpr = 1, raf = 0, vis = true, last = 0;
  let e = 0.3, burst = 0, hover = 0, hoverT = 0, press = 0, pressT = 0;
  const t0 = performance.now();
  let nextBurst = t0 + 2200;
  const rings: number[] = [];
  let lastRing = 0;

  const fit = () => {
    const r = cv.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = Math.max(2, Math.round(r.width * dpr)); H = Math.max(2, Math.round(r.height * dpr));
    if (cv.width !== W) cv.width = W;
    if (cv.height !== H) cv.height = H;
  };
  const ro = new ResizeObserver(fit); ro.observe(cv); fit();

  // cores da aura: vermelhos da marca com um toque de branco quente
  const BLOBS: [number, number, number, number, number, number, number][] = [
    [1.0, 0.8, 0.0, 255, 30, 48, 0.55], [0.8, 1.1, 2.1, 185, 0, 13, 0.6], [1.3, 0.7, 4.2, 255, 120, 130, 0.3],
    [0.6, 1.4, 1.3, 255, 235, 238, 0.13], [1.1, 0.9, 5.5, 255, 60, 70, 0.38],
  ];

  const frame = (now: number) => {
    raf = 0;
    if (!vis || document.hidden || root.classList.contains("off")) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0.001, (now - (last || now - 16)) / 1000)); last = now;
    const t = (now - t0) / 1000;

    // energia: respiração + "falas" ocasionais + reação ao mouse/toque
    const estado = root.dataset.estado; // "conectando" | "ao-vivo" quando a conversa por voz está aberta
    const nv = parseFloat(root.style.getPropertyValue("--nv")) || 0;
    if (!estado && now > nextBurst) { burst = 1; nextBurst = now + 3600 + Math.random() * 3200; rings.push(now); }
    if (estado === "ao-vivo" && nv > 0.45 && now - lastRing > 700) { rings.push(now); lastRing = now; }
    burst *= Math.exp(-dt * 0.9);
    hover += (hoverT - hover) * (1 - Math.exp(-dt * 6));
    press += (pressT - press) * (1 - Math.exp(-dt * 14));
    const alvo = 0.3 + 0.1 * Math.sin(t * 1.1) + 0.06 * Math.sin(t * 2.7 + 1) + burst * (0.42 + 0.14 * Math.sin(t * 9)) + hover * 0.22 + press * 0.3 + (estado === "conectando" ? 0.18 + 0.12 * Math.sin(t * 6) : 0) + nv * 0.75;
    e += (alvo - e) * (1 - Math.exp(-dt * 7));

    // corpo: aperta e estica como um líquido (volume constante), com leve giro
    const k = 0.028 * (0.4 + e * 1.6);
    const s1 = Math.sin(t * 1.9) * k + Math.sin(t * 3.3 + 1.3) * k * 0.5;
    corpo.style.setProperty("--sx", (1 + s1 + e * 0.05 - press * 0.07).toFixed(4));
    corpo.style.setProperty("--sy", (1 - s1 + e * 0.05 - press * 0.07).toFixed(4));
    corpo.style.setProperty("--rz", (Math.sin(t * 0.7) * 1.6 * (0.5 + e)).toFixed(3) + "deg");
    root.style.setProperty("--e", e.toFixed(3));

    // aura
    const cx = W / 2, cy = H / 2, R = W / 3.4;
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < BLOBS.length; i++) {
      const [fa, fb, ph, r, g, b, a] = BLOBS[i]!;
      const x = cx + Math.cos(t * fa * 0.8 + ph) * R * 0.42 * (0.6 + e);
      const y = cy + Math.sin(t * fb * 0.7 + ph * 1.7) * R * 0.42 * (0.6 + e);
      const rad = R * (0.92 + 0.26 * e + 0.08 * Math.sin(t * 1.7 + ph)) * 1.15;
      const gr = ctx.createRadialGradient(x, y, 0, x, y, rad);
      const al = a * (0.55 + e);
      gr.addColorStop(0, `rgba(${r},${g},${b},${al})`); gr.addColorStop(0.55, `rgba(${r},${g},${b},${al * 0.35})`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, rad, 0, 6.2832); ctx.fill();
    }
    // ondas que saem da esfera quando ela "fala" ou é tocada
    ctx.globalCompositeOperation = "source-over";
    for (let i = rings.length - 1; i >= 0; i--) {
      const age = (now - rings[i]!) / 1700;
      if (age >= 1) { rings.splice(i, 1); continue; }
      const rr = R * (1.02 + age * 0.85), al = (1 - age) * (1 - age) * 0.55;
      ctx.lineWidth = Math.max(1, dpr * (2.2 - age * 1.6));
      ctx.strokeStyle = `rgba(255,70,84,${al})`; ctx.beginPath(); ctx.arc(cx, cy, rr, 0, 6.2832); ctx.stroke();
    }
  };

  const loop = () => { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } };
  const io = new IntersectionObserver(([x]) => { vis = !!x?.isIntersecting; if (vis) loop(); });
  io.observe(root);
  const kick = new MutationObserver(loop); kick.observe(root, { attributes: true, attributeFilter: ["class"] });

  if (reduced) { // sem movimento: um quadro estático
    frame(performance.now()); cancelAnimationFrame(raf); raf = 0;
  } else loop();

  const onEnter = () => { hoverT = 1; };
  const onLeave = () => { hoverT = 0; pressT = 0; btn.style.removeProperty("--px"); btn.style.removeProperty("--py"); };
  const onMove = (ev: PointerEvent) => { const r = btn.getBoundingClientRect(); btn.style.setProperty("--px", ((ev.clientX - r.left) / r.width).toFixed(3)); btn.style.setProperty("--py", ((ev.clientY - r.top) / r.height).toFixed(3)); };
  const onDown = () => { pressT = 1; rings.push(performance.now()); };
  const onUp = () => { pressT = 0; };
  const onClick = () => onOpen();
  btn.addEventListener("pointerenter", onEnter); btn.addEventListener("pointerleave", onLeave); btn.addEventListener("pointermove", onMove, { passive: true });
  btn.addEventListener("pointerdown", onDown); btn.addEventListener("pointerup", onUp); btn.addEventListener("pointercancel", onUp); btn.addEventListener("click", onClick);

  return () => {
    cancelAnimationFrame(raf); raf = 0; ro.disconnect(); io.disconnect(); kick.disconnect();
    btn.removeEventListener("pointerenter", onEnter); btn.removeEventListener("pointerleave", onLeave); btn.removeEventListener("pointermove", onMove);
    btn.removeEventListener("pointerdown", onDown); btn.removeEventListener("pointerup", onUp); btn.removeEventListener("pointercancel", onUp); btn.removeEventListener("click", onClick);
  };
}
