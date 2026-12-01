"use client";

import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import type { Bands } from "@/components/mentor/skull-orb-fx";
import type { FaseMentor } from "./falar-mentor";

/**
 * Orbe da mão da caveira: anel de luz líquido (vídeo em loop, vermelho → branco). Fundo preto + mix-blend "screen"
 * (o preto some). Quando o Mentor fala, a animação acelera.
 */
export function EsferaViva({ fase, className = "hm-orbe" }: { fonte?: RefObject<(() => Bands) | null>; fase: FaseMentor; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.playbackRate = fase === "respondendo" ? 1.7 : fase === "escutando" || fase === "processando" ? 1.3 : 1;
    void v.play().catch(() => {});
  }, [fase]);
  return (
    <video ref={ref} className={className} src="/home/orb.mp4?v=1" autoPlay loop muted playsInline preload="auto" aria-hidden tabIndex={-1} />
  );
}
