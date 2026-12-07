"use client";

import { useEffect, useRef } from "react";

/**
 * A caveira acompanha a rolagem da home e agarra a borda de CADA card.
 * - Cada passagem tem uma trilha "sticky" própria: a descida é nativa do navegador (suave, sem JS por quadro).
 * - A camada fica DEPOIS do Mentor e ANTES dos cards no DOM: passa por cima do Mentor e por trás dos cards
 *   (ela surge de trás do card de cima, desce e agarra a borda do seguinte).
 * - Celular: uma passagem por card (empilhados). Desktop (cards lado a lado): agarra o 1º e percorre a borda dos demais.
 * Só poses/escala mudam com a rolagem (opacity/transform), com medidas em cache.
 */
const POSES = {
  "em-pe": { src: "/home/caveira-op/pose-em-pe.webp", w: 644, h: 1499, hx: 379, hy: 194 },
  alcanca: { src: "/home/caveira-op/pose-alcanca.webp", w: 851, h: 1282, hx: 454, hy: 261 },
  espia: { src: "/home/caveira-op/pose-espia.webp", w: 998, h: 566, hx: 530, hy: 239 },
} as const;
type Id = keyof typeof POSES;
const CORTE = 491; // y (na pose "espia") onde o corpo some atrás do card
const N = 3; // cards da home
const FIGS: Id[][] = [["em-pe", "alcanca", "espia"], ["alcanca", "espia"], ["alcanca", "espia"]];

const lim = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const suave = (v: number, a: number, b: number) => { const t = lim((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** posição de um elemento no conteúdo rolável (ignora transformações e animações) */
function naPagina(el: HTMLElement, raiz: HTMLElement) {
  let x = 0, y = 0;
  let e: HTMLElement | null = el;
  while (e && e !== raiz) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent as HTMLElement | null; }
  return { x, y };
}

type Seg = { ini: number; fim: number; x: number };

export default function CaveiraDescida() {
  const trilho = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = trilho.current;
    const hc = el?.closest<HTMLElement>(".hc");
    if (!el || !hc) return;
    const pistas = Array.from(el.querySelectorAll<HTMLElement>(".cv-pista"));
    const imgs = pistas.map((p) => Object.fromEntries(Array.from(p.querySelectorAll<HTMLElement>("[data-pose]")).map((i) => [i.dataset.pose as Id, i])) as Partial<Record<Id, HTMLElement>>);
    let raf = 0, timer = 0, ultimoS = -1, ultimoBump = -1;
    let m = { segs: [] as Seg[], S0: 1, Sd: 1, xs: 0, linha: false, xsCards: [] as number[], sD: 0, ok: false };
    const dock = new Array<boolean>(N).fill(false);

    const medir = () => {
      const robo = hc.querySelector<HTMLElement>(".hc-mentor .hc-robo");
      const cards = Array.from(hc.querySelectorAll<HTMLElement>(".hc-cards .hc-card")).slice(0, N);
      if (!robo || cards.length === 0) { m.ok = false; return; }
      const r = naPagina(robo, hc), w = naPagina(el, hc);
      const S0 = robo.offsetWidth / POSES["em-pe"].w; // mesma escala do herói
      const cw = cards[0]!.offsetWidth;
      const Sd = Math.min(S0, (cw * 0.62) / 998);
      const xs = r.x + POSES["em-pe"].hx * S0, ys = r.y + POSES["em-pe"].hy * S0;
      const pos = cards.map((c) => naPagina(c, hc));
      const linha = cards.length > 1 && Math.abs(pos[1]!.y - pos[0]!.y) < 40; // desktop: cards lado a lado
      const k = (CORTE - POSES.espia.hy) * Sd;
      const segs: Seg[] = [];
      pistas.forEach((pista, i) => {
        const c = pos[i];
        if (!c) { pista.style.display = "none"; return; }
        const pd = c.y - k; // y (na página) da cabeça quando encaixada
        const xd = c.x + (i % 2 === 0 ? 0.64 : 0.36) * cards[i]!.offsetWidth;
        let topo: number, alt: number;
        if (i === 0) { topo = ys; alt = Math.max(80, pd - ys); }
        else if (linha) { pista.style.display = "none"; return; }
        else { alt = Math.max(380, (c.y - pos[i - 1]!.y) - 100); topo = pd - alt; }
        pista.style.display = "";
        pista.style.setProperty("--cv-top", `${topo - w.y}px`);
        pista.style.setProperty("--cv-h", `${alt}px`);
        pista.style.setProperty("--cv-st", `${ys}px`);
        pista.style.setProperty("--cv-x", `${(i === 0 ? xs : xd) - w.x}px`);
        segs[i] = { ini: topo - ys, fim: pd - ys, x: xd };
      });
      m = { segs, S0, Sd, xs, linha, xsCards: pos.map((p, i) => p.x + 0.64 * cards[i]!.offsetWidth), sD: segs[0] ? segs[0].fim : 0, ok: true };
    };

    const pinta = (i: number, pesos: Partial<Record<Id, number>>, S: number, dx: number, dy: number, op: number) => {
      const mapa = imgs[i];
      if (!mapa) return;
      (FIGS[i] ?? []).forEach((id) => {
        const im = mapa[id];
        if (!im) return;
        const p = POSES[id];
        const w = (pesos[id] ?? 0) * op;
        im.style.visibility = w > 0.01 ? "visible" : "hidden";
        im.style.opacity = w.toFixed(3);
        im.style.transform = `translate3d(${(dx - p.hx * S).toFixed(1)}px, ${(dy - p.hy * S + (id === "espia" ? 4 : 0)).toFixed(1)}px, 0) scale(${S.toFixed(4)})`;
      });
    };

    const quadro = () => {
      raf = 0;
      if (!m.ok) return;
      const s = Math.max(0, hc.scrollTop);
      ultimoS = s;
      const cards = hc.querySelectorAll<HTMLElement>(".hc-cards .hc-card");
      const bump = (i: number) => {
        const c = cards[i];
        if (!c) return;
        c.classList.add("cv-agarrou");
        window.clearTimeout(timer);
        timer = window.setTimeout(() => c.classList.remove("cv-agarrou"), 700);
      };

      // passagem 0: herói (em pé) → agachada → pendurada no 1º card
      const s0 = m.segs[0];
      if (s0) {
        const u = lim(s / s0.fim);
        const S = m.S0 + (m.Sd - m.S0) * suave(u, 0.05, 0.7);
        let dx = (s0.x - m.xs) * suave(u, 0.35, 1);
        // desktop: depois de agarrar, percorre a borda dos outros cards
        if (m.linha && m.xsCards.length > 1) {
          const v = lim((s - s0.fim) / 420) * (m.xsCards.length - 1);
          const a = Math.min(m.xsCards.length - 2, Math.floor(v));
          const f = suave(v - a, 0.15, 0.85);
          dx = (m.xsCards[a]! + ((m.xsCards[a + 1] ?? m.xsCards[a]!) - m.xsCards[a]!) * f) - m.xs;
          const idx = Math.round(v);
          if (u >= 0.995 && idx !== ultimoBump) { ultimoBump = idx; bump(idx); }
        }
        const wC = lim((36 - (s0.fim - s)) / 30); // só nos últimos ~36px antes de a borda do card chegar
        const wA = (1 - suave(u, 0.15, 0.23)) * (1 - wC);
        pinta(0, { "em-pe": wA, alcanca: Math.max(0, 1 - wA - wC), espia: wC }, S, dx, 0, 1);
        const agora = u >= 0.995;
        if (agora && !dock[0]) { dock[0] = true; if (!m.linha) bump(0); }
        if (!agora) dock[0] = false;
      }

      // demais passagens (celular): surge de trás do card de cima, desce, agacha e agarra o card seguinte
      for (let i = 1; i < N; i++) {
        const sg = m.segs[i];
        if (!sg) continue;
        const u = (s - sg.ini) / (sg.fim - sg.ini);
        if (u <= 0) { pinta(i, {}, m.Sd, 0, 0, 0); continue; }
        const uc = lim(u);
        const entra = suave(uc, 0, 0.2);
        const wC = lim((36 - (sg.fim - s)) / 30);
        pinta(i, { alcanca: 1 - wC, espia: wC }, m.Sd, 0, -(1 - entra) * 140, entra);
        const agora = u >= 0.995;
        if (agora && !dock[i]) { dock[i] = true; bump(i); }
        if (!agora) dock[i] = false;
      }
    };

    const pedir = () => { if (!raf) raf = requestAnimationFrame(quadro); };
    const remedir = () => { medir(); ultimoS = -1; pedir(); };

    remedir();
    hc.addEventListener("scroll", pedir, { passive: true });
    window.addEventListener("resize", remedir);
    const ro = new ResizeObserver(remedir);
    ro.observe(hc);
    const cardsEl = hc.querySelector(".hc-cards");
    if (cardsEl) ro.observe(cardsEl);
    const t1 = window.setTimeout(remedir, 700), t2 = window.setTimeout(remedir, 2200); // depois das animações de entrada
    let assin = "";
    const vigia = window.setInterval(() => {
      const c0 = hc.querySelector<HTMLElement>(".hc-cards .hc-card"), c2 = hc.querySelectorAll<HTMLElement>(".hc-cards .hc-card")[2], r0 = hc.querySelector<HTMLElement>(".hc-mentor .hc-robo");
      const a = `${c0?.offsetTop}|${c2?.offsetTop}|${r0?.offsetHeight}|${hc.clientHeight}`;
      if (a !== assin) { assin = a; remedir(); return; }
      if (hc.scrollTop !== ultimoS) pedir();
    }, 200);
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
      {FIGS.map((poses, i) => (
        <div key={i} className="cv-pista">
          <div className="cv-fig">
            {poses.map((id) => {
              const p = POSES[id];
              return (
                // eslint-disable-next-line @next/next/no-img-element -- recorte da pose (WebP em public/home/caveira-op)
                <img key={id} data-pose={id} className="cv-pose" src={p.src} alt="" width={p.w} height={p.h} decoding="async" draggable={false} fetchPriority={i === 0 && id === "em-pe" ? "high" : "auto"} style={{ width: p.w, height: p.h, opacity: i === 0 && id === "em-pe" ? 1 : 0, visibility: i === 0 && id === "em-pe" ? "visible" : "hidden" }} />
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
