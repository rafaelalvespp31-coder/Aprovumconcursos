"use client";

import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import type { Bands } from "@/components/mentor/skull-orb-fx";
import type { FaseMentor } from "./falar-mentor";

/**
 * Orbe da mão da caveira: anel de luz líquido (vídeo em loop, vermelho → branco). Fundo preto + mix-blend "screen"
 * (o preto some). Parado ele flutua devagar (vídeo já em câmera lenta e suave) e "respira"; quando o Mentor fala, pulsa no ritmo da voz
 * (volume da voz do Mentor, com ataque rápido e queda suave).
 */
export function EsferaViva({ fonte, fase, className = "hm-orbe" }: { fonte?: RefObject<(() => Bands) | null>; fase: FaseMentor; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const faseRef = useRef(fase);
  faseRef.current = fase;

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const reduz = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    v.playbackRate = 1; // a lentidão já está no próprio vídeo (interpolado a 60 fps): mudar a velocidade em tempo real engasga
    void v.play().catch(() => {});
    let raf = 0, env = 0, t0 = performance.now();
    const loop = (agora: number) => {
      const f = faseRef.current;
      let alvo = 0;
      const b = fonte?.current?.();
      if (b) {
        if (f === "respondendo") alvo = Math.min(1, (b.me ?? b.vol) * 1.6);
        else if (f === "escutando") alvo = Math.min(1, (b.mic ?? 0) * 0.8);
      }
      env += (alvo - env) * (alvo > env ? 0.55 : 0.1);
      const resp = reduz ? 0 : Math.sin(((agora - t0) / 1000) * 0.9) * 0.012; // respiração lenta
      const escala = 1 + resp + env * 0.17;
      v.style.transform = `scale(${escala.toFixed(4)})`;
      v.style.filter = env > 0.01 ? `brightness(${(1 + env * 0.75).toFixed(3)}) saturate(${(1 + env * 0.25).toFixed(3)})` : "";
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [fonte]);

  return (
    <video ref={ref} className={className} src="/home/orb.mp4?v=2" autoPlay loop muted playsInline preload="auto" aria-hidden tabIndex={-1} />
  );
}
