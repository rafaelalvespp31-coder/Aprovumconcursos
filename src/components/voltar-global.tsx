"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import "./voltar-global.css";

/** Páginas-raiz (sem "voltar"): o painel/home do aluno e a Central de Missão. */
const RAIZES = new Set(["/", "/painel", "/login", "/cadastro"]);

/** Botão flutuante "Voltar" presente em todas as páginas internas. Volta no histórico; sem histórico, vai ao painel.
 *  Some quando a própria página já exibe um botão/link "Voltar" no conteúdo, para não duplicar. */
export function VoltarGlobal({ destino = "/painel" }: { destino?: string }) {
  const rota = usePathname();
  const router = useRouter();
  const [oculto, setOculto] = useState(false);

  useEffect(() => {
    const checar = () => {
      const achou = Array.from(document.querySelectorAll<HTMLElement>("main a, main button")).some((el) => {
        const t = `${el.getAttribute("aria-label") ?? ""} ${el.textContent ?? ""}`.trim().toLowerCase();
        return /^voltar\b/.test(t) && el.getAttribute("data-voltar-global") === null;
      });
      setOculto(achou);
    };
    checar();
    const t = window.setTimeout(checar, 700);
    return () => window.clearTimeout(t);
  }, [rota]);

  if (RAIZES.has(rota) || oculto) return null;

  const voltar = () => {
    let mesmoSite = false;
    try { mesmoSite = !!document.referrer && new URL(document.referrer).origin === window.location.origin; } catch { /* ignora */ }
    if (window.history.length > 1 && mesmoSite) router.back();
    else router.push(destino);
  };

  return (
    <button type="button" className="vg" data-voltar-global onClick={voltar} aria-label="Voltar">
      <ArrowLeft aria-hidden />
      <span>Voltar</span>
    </button>
  );
}
