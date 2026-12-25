"use client";
import { Circle, Hexagon, Square, Triangle } from "lucide-react";
import { MenuVidro } from "@/components/vidro/menu-vidro";

const T = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "aria-hidden": true } as const;
const Mais = () => <svg {...T}><path d="M12 2.5v19M2.5 12h19" /></svg>;
const Enviar = () => <svg {...T}><path d="M12 14V1.7M7.8 5.6 12 1.5l4.2 4.1M8.8 8.5H6.5a3 3 0 0 0-3 3v8a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-8a3 3 0 0 0-3-3h-2.3" /></svg>;
const ferramentas = [{ id: "a", rotulo: "Plus", icone: <Mais /> }, { id: "b", rotulo: "Circle", icone: <Circle /> }, { id: "c", rotulo: "Triangle", icone: <Triangle /> }];
const opcoes = [["One", <Circle key="1" />], ["Two", <Triangle key="2" />], ["Three", <Square key="3" />], ["Four", <Hexagon key="4" />]].map(([r, i]) => ({ id: r as string, rotulo: r as string, icone: i, ferramentas }));

/** Bancada: a mesma cena do vídeo de referência, para comparar material, geometria e movimento. */
export function Bancada() {
  return (
    <div id="bancada" style={{ position: "fixed", inset: 0, zIndex: 9999, display: "grid", placeItems: "center", background: "radial-gradient(120% 90% at 0% 85%,#d2d2d6 0,#a5a5a9 22%,#6d6e72 48%,#45474b 72%,#2c2e32 100%)" }}>
      <MenuVidro canto="centro" rotulo="Share" icone={<Enviar />} opcoes={opcoes} />
    </div>
  );
}
