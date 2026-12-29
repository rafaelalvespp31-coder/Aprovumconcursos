"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import "./cena.css";

/**
 * Card com uma cena 3D filmada (renderizada fora do app, 30 quadros por segundo). Ao chegar na tela a história acontece uma vez e para no fim;
 * arrastar para os lados avança e volta a cena com o dedo; tocar abre a página. Sem movimento (ou sem reprodução automática), fica o quadro final.
 */
export function CardCena({ cena, titulo, acao, href }: { cena: "concursos" | "materias"; titulo: string; acao: string; href: string }) {
  const raiz = useRef<HTMLElement>(null), filme = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = raiz.current!, v = filme.current!; if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let visto = false, vai = false, andou = false, x0 = 0, y0 = 0, t0 = 0, quer = -1, raf = 0, rx = 0, ry = 0, ax = 0, ay = 0;
    const tocar = () => { v.play().then(() => { el.dataset.filme = ""; }, () => { delete el.dataset.filme; }); };
    const perto = new IntersectionObserver((e) => { if (e[e.length - 1]!.isIntersecting) { v.preload = "auto"; if (!v.src) v.src = `/inicio/cena/${cena}.mp4`; perto.disconnect(); } }, { rootMargin: "500px 0px" }); perto.observe(el);
    const tela = new IntersectionObserver((e) => { const r = e[e.length - 1]!; if (!r.isIntersecting) { v.pause(); if (visto && v.ended) { visto = false; } return; } if (r.intersectionRatio < 0.5) return; if (!visto) { visto = true; v.currentTime = 0; tocar(); } else if (!v.ended && !vai) tocar(); }, { threshold: [0, 0.5] }); tela.observe(el);
    // inclinação e procura do quadro: um passo por atualização da tela, e só enquanto houver o que fazer
    const passo = () => { raf = 0; rx += (ax - rx) * 0.14; ry += (ay - ry) * 0.14; el.style.setProperty("--ry", `${rx.toFixed(2)}deg`); el.style.setProperty("--rx", `${ry.toFixed(2)}deg`); el.style.setProperty("--mx", (rx / 9).toFixed(3)); if (quer >= 0 && !v.seeking) { v.currentTime = quer; quer = -1; } if (quer >= 0 || Math.abs(ax - rx) + Math.abs(ay - ry) > 0.03) raf = requestAnimationFrame(passo); }, acordar = () => { if (!raf) raf = requestAnimationFrame(passo); };
    const incl = (e: PointerEvent) => { const b = el.getBoundingClientRect(); ax = ((e.clientX - b.left) / b.width - 0.5) * 18; ay = -((e.clientY - b.top) / b.height - 0.5) * 11; acordar(); };
    const baixo = (e: PointerEvent) => { if (e.button) return; vai = true; andou = false; x0 = e.clientX; y0 = e.clientY; t0 = v.currentTime; incl(e); };
    const move = (e: PointerEvent) => { if (e.pointerType !== "touch" || vai) incl(e); if (!vai) return; const dx = e.clientX - x0; if (!andou) { if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - y0)) return; andou = true; v.pause(); el.dataset.filme = ""; try { el.setPointerCapture(e.pointerId); } catch { /* o gesto já acabou */ } } if (v.duration) { quer = Math.min(v.duration - 0.02, Math.max(0, t0 + (dx / (el.clientWidth * 1.1)) * v.duration)); acordar(); } };
    const solta = () => { if (!vai) return; vai = false; ax = ay = 0; acordar(); if (andou) { quer = -1; if (v.currentTime < v.duration - 0.1) tocar(); setTimeout(() => { andou = false; }, 60); } }, sai = () => { if (!vai) { ax = ay = 0; acordar(); } };
    const clique = (e: MouseEvent) => { if (andou) { e.preventDefault(); e.stopPropagation(); } };
    el.addEventListener("pointerdown", baixo); el.addEventListener("pointermove", move); addEventListener("pointerup", solta); el.addEventListener("pointercancel", solta); el.addEventListener("pointerleave", sai); el.addEventListener("click", clique, true);
    return () => { perto.disconnect(); tela.disconnect(); cancelAnimationFrame(raf); el.removeEventListener("pointerdown", baixo); el.removeEventListener("pointermove", move); removeEventListener("pointerup", solta); el.removeEventListener("pointercancel", solta); el.removeEventListener("pointerleave", sai); el.removeEventListener("click", clique, true); };
  }, [cena]);
  return (
    <article ref={raiz} className="in-cel in-q cc" data-cel={cena} onDragStart={(e) => e.preventDefault()}>
      <div className="cc-corpo">
        {/* eslint-disable-next-line @next/next/no-img-element -- o quadro final da cena, no tamanho de uso */}
        <img src={`/inicio/cena/${cena}.webp`} alt="" width={504} height={896} loading="lazy" decoding="async" draggable={false} />
        <video ref={filme} muted playsInline preload="none" width={504} height={896} aria-hidden="true" tabIndex={-1} disablePictureInPicture disableRemotePlayback />
        <i className="cc-brilho" aria-hidden="true" />
        <h3>{titulo}</h3>
        <span className="cc-ir" aria-hidden="true">{acao}<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg></span>
        <Link href={href} className="in-cobre cc-link" draggable={false} aria-label={titulo} />
      </div>
    </article>
  );
}
