"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Caveira que desce junto com a rolagem da home e agarra a borda de um card.
 * Poses (recortes do chat): em pé → agachada alcançando → pendurada espiando por cima do card.
 * A camada vive DENTRO da área rolável (.hc): depois de encaixada no card ela rola nativamente, sem JS e sem engasgo.
 * Só durante a descida a posição é recalculada (transform), com medidas em cache (nada de ler layout a cada quadro).
 * Medidas em pixels da imagem recortada (w,h); (hx,hy) = centro da caveira (alinha as poses); CORTE = linha do card.
 */
const POSES = [
  { id: "em-pe", src: "/home/caveira-op/pose-em-pe.webp", w: 644, h: 1499, hx: 379, hy: 194 },
  { id: "alcanca", src: "/home/caveira-op/pose-alcanca.webp", w: 851, h: 1282, hx: 454, hy: 261 },
  { id: "espia", src: "/home/caveira-op/pose-espia.webp", w: 998, h: 566, hx: 530, hy: 239 },
] as const;
const CORTE = 491; // y (na pose "espia") onde o corpo some atrás do card
const ALVO = 1; // 2º card da home

const lim = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const suave = (v: number, a: number, b: number) => { const t = lim((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** posição de um elemento dentro do conteúdo rolável (ignora transformações e animações) */
function naPagina(el: HTMLElement, raiz: HTMLElement) {
  let x = 0, y = 0;
  let e: HTMLElement | null = el;
  while (e && e !== raiz) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent as HTMLElement | null; }
  return { x, y };
}

export default function CaveiraDescida() {
  const [alvo, setAlvo] = useState<HTMLElement | null>(null);
  const raiz = useRef<HTMLDivElement>(null);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- o portal só existe no cliente
  useEffect(() => { setAlvo(document.querySelector<HTMLElement>(".hc")); }, []);

  useEffect(() => {
    if (!alvo) return;
    const el = raiz.current;
    if (!el) return;
    const imgs = POSES.map((p) => el.querySelector<HTMLElement>(`[data-pose="${p.id}"]`));
    let raf = 0, timer = 0, preso = false, ultimoS = -1, escondido = true;
    let heroVis = -1;
    // medidas em cache: cabeça no herói e posição/largura do card alvo (em coordenadas da página)
    let m = { xs: 0, ys: 0, cx: 0, cy: 0, cw: 0, vh: 0, fw: 0, ok: false };

    const medir = () => {
      const mentor = alvo.querySelector<HTMLElement>(".hc-mentor");
      const fig = mentor?.querySelector<HTMLElement>(".hc-robo");
      const card = alvo.querySelectorAll<HTMLElement>(".hc-cards .hc-card")[ALVO];
      if (!mentor || !fig || !card) { m.ok = false; return; }
      const f = naPagina(fig, alvo), c = naPagina(card, alvo);
      m = { xs: f.x + fig.offsetWidth * 0.515, ys: f.y + fig.offsetHeight * 0.11, cx: c.x, cy: c.y, cw: card.offsetWidth, vh: alvo.clientHeight, fw: fig.offsetWidth, ok: true };
    };

    const quadro = () => {
      raf = 0;
      if (!m.ok) return;
      const mentor = alvo.querySelector<HTMLElement>(".hc-mentor");
      const card = alvo.querySelectorAll<HTMLElement>(".hc-cards .hc-card")[ALVO];
      if (!mentor || !card) return;
      const s = Math.max(0, alvo.scrollTop);
      ultimoS = s;
      const { vh, cw } = m;

      // a figura do herói some nos primeiros instantes da rolagem; a da descida assume
      const entra = suave(s, 6, 70);
      const hv = entra >= 0.999 ? 1 : entra <= 0 ? 0 : 0.5;
      if (hv !== heroVis) { heroVis = hv; mentor.style.setProperty("--cv-hero", String(1 - entra)); mentor.dataset.cv = hv === 1 ? "1" : ""; }
      else if (hv === 0.5) mentor.style.setProperty("--cv-hero", String(1 - entra));

      const Sd = (cw * 0.62) / 998;
      const S0 = Math.max((cw * 0.66) / 998, (m.fw * 0.5) / 644); // começa do tamanho do herói e encolhe até o card
      const pd1 = m.cy - (CORTE - POSES[2].hy) * Sd; // y (na página) da cabeça quando encaixada
      // a descida termina quando a borda do card chega à metade da tela
      const R = Math.max(240, pd1 + (CORTE - POSES[2].hy) * Sd - vh * 0.5);
      const u = lim(s / R);
      const fora = entra === 0 || s > R + vh * 1.2;
      if (fora !== escondido) { escondido = fora; el.style.visibility = fora ? "hidden" : "visible"; }
      if (fora) return;

      const t = u;
      const S = S0 + (Sd - S0) * t;
      // em tela: sai da cabeça do herói e vai até o ponto do card; em página: + rolagem
      const yTela = (m.ys - s) + ((m.cy - s - (CORTE - POSES[2].hy) * S) - (m.ys - s)) * suave(t, 0, 1);
      const y = yTela + s;
      const xd = m.cx + cw * 0.64;
      const x = m.xs + (xd - m.xs) * suave(t, 0.1, 1);

      const wC = suave(t, 0.85, 0.97);
      const wB = suave(t, 0.3, 0.42) - wC;
      const wA = 1 - suave(t, 0.3, 0.42);
      const pesos = [wA, wB, wC];
      POSES.forEach((p, i) => {
        const im = imgs[i];
        if (!im) return;
        const w = Math.max(0, pesos[i] ?? 0);
        im.style.visibility = w > 0.01 ? "visible" : "hidden";
        im.style.opacity = w.toFixed(3);
        im.style.transform = `translate3d(${(x - p.hx * S).toFixed(1)}px, ${(y - p.hy * S).toFixed(1)}px, 0) scale(${S.toFixed(4)})`;
      });

      // encaixou: o card cede um pouco, como se a caveira puxasse a borda
      const agora = t >= 0.97;
      if (agora && !preso) {
        card.classList.add("cv-agarrou");
        window.clearTimeout(timer);
        timer = window.setTimeout(() => card.classList.remove("cv-agarrou"), 700);
      }
      preso = agora;
      if (agora) el.dataset.preso = ""; else delete el.dataset.preso;
    };

    const pedir = () => { if (!raf) raf = requestAnimationFrame(quadro); };
    const remedir = () => { medir(); ultimoS = -1; pedir(); };

    remedir();
    alvo.addEventListener("scroll", pedir, { passive: true });
    window.addEventListener("resize", remedir);
    const ro = new ResizeObserver(remedir);
    ro.observe(alvo);
    const cards = alvo.querySelector(".hc-cards");
    if (cards) ro.observe(cards);
    const t1 = window.setTimeout(remedir, 700), t2 = window.setTimeout(remedir, 2000); // depois das animações de entrada
    const vigia = window.setInterval(() => { if (alvo.scrollTop !== ultimoS) pedir(); }, 150);
    return () => {
      alvo.removeEventListener("scroll", pedir);
      window.removeEventListener("resize", remedir);
      ro.disconnect();
      window.clearTimeout(t1); window.clearTimeout(t2); window.clearTimeout(timer); window.clearInterval(vigia);
      if (raf) cancelAnimationFrame(raf);
      const mentor = alvo.querySelector<HTMLElement>(".hc-mentor");
      mentor?.style.removeProperty("--cv-hero");
      if (mentor) delete mentor.dataset.cv;
    };
  }, [alvo]);

  if (!alvo) return null;
  return createPortal(
    <div ref={raiz} className="cv-desc" aria-hidden style={{ visibility: "hidden" }}>
      {POSES.map((p) => (
        // eslint-disable-next-line @next/next/no-img-element -- recorte da pose (WebP em public/home/caveira-op)
        <img key={p.id} data-pose={p.id} className="cv-pose" src={p.src} alt="" width={p.w} height={p.h} decoding="async" draggable={false} style={{ width: p.w, height: p.h, opacity: 0, visibility: "hidden" }} />
      ))}
    </div>,
    alvo,
  );
}
