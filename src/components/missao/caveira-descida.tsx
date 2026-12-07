"use client";

import { useEffect, useRef } from "react";

/**
 * A caveira acompanha a rolagem da home e agarra a borda do 1º card.
 * - Ela é a figura do herói (pose em pé) e fica numa trilha "sticky": a descida é nativa do navegador (suave, sem JS por quadro).
 * - A camada fica DEPOIS do Mentor e ANTES dos cards no DOM: passa por cima do Mentor e por trás dos cards.
 * - Só as poses (em pé → agachada → pendurada) e o escalonamento mudam com a rolagem (opacity/transform, sem ler layout).
 * Medidas em pixels da imagem recortada (w,h); (hx,hy) = centro da caveira (alinha as poses); CORTE = linha do card.
 */
const POSES = [
  { id: "em-pe", src: "/home/caveira-op/pose-em-pe.webp", w: 644, h: 1499, hx: 379, hy: 194 },
  { id: "alcanca", src: "/home/caveira-op/pose-alcanca.webp", w: 851, h: 1282, hx: 454, hy: 261 },
  { id: "espia", src: "/home/caveira-op/pose-espia.webp", w: 998, h: 566, hx: 530, hy: 239 },
] as const;
const CORTE = 491; // y (na pose "espia") onde o corpo some atrás do card

const lim = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const suave = (v: number, a: number, b: number) => { const t = lim((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** posição de um elemento no conteúdo rolável (ignora transformações e animações) */
function naPagina(el: HTMLElement, raiz: HTMLElement) {
  let x = 0, y = 0;
  let e: HTMLElement | null = el;
  while (e && e !== raiz) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent as HTMLElement | null; }
  return { x, y };
}

export default function CaveiraDescida() {
  const trilho = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = trilho.current;
    const hc = el?.closest<HTMLElement>(".hc");
    if (!el || !hc) return;
    const imgs = POSES.map((p) => el.querySelector<HTMLElement>(`[data-pose="${p.id}"]`));
    let raf = 0, timer = 0, preso = false, ultimoS = -1;
    let m = { sD: 0, S0: 1, Sd: 1, xs: 0, xd: 0, ok: false };

    const medir = () => {
      const robo = hc.querySelector<HTMLElement>(".hc-mentor .hc-robo");
      const card = hc.querySelectorAll<HTMLElement>(".hc-cards .hc-card")[0];
      if (!robo || !card) { m.ok = false; return; }
      const r = naPagina(robo, hc), c = naPagina(card, hc), w = naPagina(el, hc);
      const S0 = robo.offsetWidth / POSES[0].w; // mesma escala do herói
      const Sd = Math.min(S0, (card.offsetWidth * 0.62) / 998);
      const xs = r.x + POSES[0].hx * S0, ys = r.y + POSES[0].hy * S0;
      const pd1 = c.y - (CORTE - POSES[2].hy) * Sd; // y (na página) da cabeça quando encaixada
      const xd = c.x + card.offsetWidth * 0.64;
      el.style.setProperty("--cv-top", `${ys - w.y}px`);
      el.style.setProperty("--cv-h", `${Math.max(0, pd1 - ys)}px`);
      el.style.setProperty("--cv-st", `${ys}px`);
      el.style.setProperty("--cv-x", `${xs - w.x}px`);
      m = { sD: Math.max(80, pd1 - ys), S0, Sd, xs, xd, ok: true };
    };

    const quadro = () => {
      raf = 0;
      if (!m.ok) return;
      const s = Math.max(0, hc.scrollTop);
      ultimoS = s;
      const u = lim(s / m.sD);
      const S = m.S0 + (m.Sd - m.S0) * suave(u, 0.05, 0.7);
      const dx = (m.xd - m.xs) * suave(u, 0.35, 1);
      const wC = suave(u, 0.84, 0.92);
      const wA = 1 - suave(u, 0.15, 0.23);
      const pesos = [wA, Math.max(0, 1 - wA - wC), wC];
      POSES.forEach((p, i) => {
        const im = imgs[i];
        if (!im) return;
        const w = pesos[i] ?? 0;
        im.style.visibility = w > 0.01 ? "visible" : "hidden";
        im.style.opacity = w.toFixed(3);
        im.style.transform = `translate3d(${(dx - p.hx * S).toFixed(1)}px, ${(-p.hy * S).toFixed(1)}px, 0) scale(${S.toFixed(4)})`;
      });
      // encaixou: o card cede um pouco, como se a caveira puxasse a borda
      const agora = u >= 0.995;
      if (agora && !preso) {
        const card = hc.querySelectorAll<HTMLElement>(".hc-cards .hc-card")[0];
        card?.classList.add("cv-agarrou");
        window.clearTimeout(timer);
        timer = window.setTimeout(() => card?.classList.remove("cv-agarrou"), 700);
      }
      preso = agora;
      if (agora) el.dataset.preso = ""; else delete el.dataset.preso;
    };

    const pedir = () => { if (!raf) raf = requestAnimationFrame(quadro); };
    const remedir = () => { medir(); ultimoS = -1; pedir(); };

    remedir();
    hc.addEventListener("scroll", pedir, { passive: true });
    window.addEventListener("resize", remedir);
    const ro = new ResizeObserver(remedir);
    ro.observe(hc);
    const cards = hc.querySelector(".hc-cards");
    if (cards) ro.observe(cards);
    const t1 = window.setTimeout(remedir, 700), t2 = window.setTimeout(remedir, 2200); // depois das animações de entrada
    const vigia = window.setInterval(() => { if (hc.scrollTop !== ultimoS) pedir(); }, 200);
    return () => {
      hc.removeEventListener("scroll", pedir);
      window.removeEventListener("resize", remedir);
      ro.disconnect();
      window.clearTimeout(t1); window.clearTimeout(t2); window.clearTimeout(timer); window.clearInterval(vigia);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={trilho} className="cv-trilho" aria-hidden>
      <div className="cv-pista">
        <div className="cv-fig">
          {POSES.map((p) => (
            // eslint-disable-next-line @next/next/no-img-element -- recorte da pose (WebP em public/home/caveira-op)
            <img key={p.id} data-pose={p.id} className="cv-pose" src={p.src} alt="" width={p.w} height={p.h} decoding="async" draggable={false} fetchPriority={p.id === "em-pe" ? "high" : "auto"} style={{ width: p.w, height: p.h, opacity: p.id === "em-pe" ? 1 : 0, visibility: p.id === "em-pe" ? "visible" : "hidden" }} />
          ))}
        </div>
      </div>
    </div>
  );
}
