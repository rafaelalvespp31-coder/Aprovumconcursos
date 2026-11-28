"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { Bands } from "@/components/mentor/skull-orb-fx";
import type { FaseMentor } from "./falar-mentor";
import { RaiosEsfera } from "./raios-esfera";

/**
 * Esfera de vidro com a fita de luz: é a animação enviada pelo Rafael, quadro a quadro, só recolorida para vermelho
 * (vídeo H.264 em laço, fundo preto, misturado à arte com `screen`). O desenho e o movimento não foram alterados.
 * Em repouso toca na velocidade original; quando o Mentor fala, só a velocidade e o brilho acompanham a energia da voz.
 */
export function EsferaViva({ fonte, fase, aoFalha }: { fonte: RefObject<(() => Bands) | null>; fase: FaseMentor; aoFalha: () => void }) {
  const caixa = useRef<HTMLDivElement | null>(null);
  const video = useRef<HTMLVideoElement | null>(null);
  const faseRef = useRef(fase);
  useEffect(() => { faseRef.current = fase; }, [fase]);

  useEffect(() => {
    const v = video.current, c = caixa.current; if (!v || !c) return;
    const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduzir) { v.pause(); return; }
    const tocar = () => { void v.play().catch(() => {}); };
    tocar();
    // se o sistema bloqueou o autoplay (economia de energia), toca no primeiro toque na tela
    window.addEventListener("pointerdown", tocar, { once: true });
    let raf = 0, voz = 0, ultimo = performance.now(), visivel = true;
    const io = new IntersectionObserver(([e]) => { visivel = !!e?.isIntersecting; if (visivel) tocar(); else v.pause(); }); io.observe(c);
    const quadro = (agora: number) => {
      raf = requestAnimationFrame(quadro);
      if (!visivel || document.hidden) return;
      const dt = Math.min(0.05, (agora - ultimo) / 1000); ultimo = agora;
      const f = faseRef.current;
      const b = fonte.current?.();
      const alvo = f === "respondendo" ? Math.min(1, Math.max(0.3, (b?.me ?? b?.vol ?? 0) * 1.9)) : f === "escutando" ? 0.1 : f === "processando" ? 0.2 : 0;
      voz += (alvo - voz) * (1 - Math.exp(-dt * (alvo > voz ? 16 : 5)));
      v.playbackRate = 1 + voz * 1.2;
      c.style.setProperty("--voz", voz.toFixed(3));
    };
    raf = requestAnimationFrame(quadro);
    return () => { cancelAnimationFrame(raf); io.disconnect(); window.removeEventListener("pointerdown", tocar); };
  }, [fonte]);

  return (
    <>
      <RaiosEsfera fonte={fonte} fase={fase} />
      <div ref={caixa} className="hm-esfera-video" aria-hidden>
        <span className="hm-esfera-fundo" />
        <video ref={video} src="/home/esfera-vermelha.mp4" poster="/home/esfera-vermelha.webp" muted loop playsInline autoPlay preload="auto" disablePictureInPicture onError={aoFalha} />
      </div>
      <span className="hm-vidro" aria-hidden />
    </>
  );
}
