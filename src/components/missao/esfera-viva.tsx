"use client";

import type { RefObject } from "react";
import type { Bands } from "@/components/mentor/skull-orb-fx";
import type { FaseMentor } from "./falar-mentor";
import { RaiosEsfera } from "./raios-esfera";

/**
 * Efeitos vivos por cima da esfera com o "A" da arte: brilho que pulsa, aro de luz girando e raios finos
 * (canvas) com o estrondo. Quando o Mentor fala, o ritmo e a intensidade acompanham a voz.
 */
export function EsferaViva({ fonte, fase }: { fonte: RefObject<(() => Bands) | null>; fase: FaseMentor }) {
  return (
    <>
      <RaiosEsfera fonte={fonte} fase={fase} />
      <span className="hm-esfera" aria-hidden><i /><i /></span>
    </>
  );
}
