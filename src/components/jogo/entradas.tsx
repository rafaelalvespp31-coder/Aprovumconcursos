"use client";
/* eslint-disable @next/next/no-img-element -- quadros próprios, já no tamanho de uso */
import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowRight } from "lucide-react";
import { gsap } from "@/motion/gsap";

const FIM = 30, arq = (i: number) => `/jogo/duelo/${String(i).padStart(2, "0")}.webp`;
/** O duelo filmado: dois blocos correm um contra o outro e se chocam quando a entrada aparece na tela. */
function Duelo() {
  const tela = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = tela.current, g = c?.getContext("2d"); if (!c || !g) return;
    const econ = !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (econ || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let vivo = true, tw: gsap.core.Tween | null = null, pronto = false, vendo = false, atual = -1; const q: HTMLImageElement[] = [], e = { f: 0 };
    const pinta = () => { const i = Math.round(e.f), m = q[i]; if (!m || i === atual) return; atual = i; g.drawImage(m, 0, 0, c.width, c.height); c.dataset.on = ""; };
    const toca = () => { if (!pronto || !vendo || tw) return; tw = gsap.fromTo(e, { f: 0 }, { f: FIM, duration: 1.9, ease: "none", onUpdate: pinta }); };
    const perto = new IntersectionObserver(([x]) => {
      if (!x?.isIntersecting) return; perto.disconnect();
      void Promise.all(Array.from({ length: FIM + 1 }, (_, i) => new Promise<void>((ok) => { const m = new Image(); m.onload = () => { void m.decode().catch(() => undefined).then(() => { q[i] = m; ok(); }); }; m.onerror = () => ok(); m.src = arq(i); }))).then(() => { if (!vivo || q.filter(Boolean).length <= FIM) return; pronto = true; toca(); });
    }, { rootMargin: "500px 0px" });
    const dentro = new IntersectionObserver(([x]) => { vendo = !!x?.isIntersecting; toca(); }, { threshold: 0.65 });
    perto.observe(c); dentro.observe(c);
    return () => { vivo = false; perto.disconnect(); dentro.disconnect(); tw?.kill(); };
  }, []);
  return <><img src={arq(FIM)} alt="" width={760} height={605} loading="lazy" /><canvas ref={tela} width={760} height={605} aria-hidden="true" /></>;
}

/** As duas saídas da página: o duelo ao vivo e o ranking. */
export function Entradas({ onRanking }: { onRanking: () => void }) {
  return (
    <div className="jg-entradas">
      <Link href="/quiz/tatico" className="jg-porta jg-porta-d" data-testid="tatico-entrada">
        <span className="jg-porta-arte"><Duelo /></span>
        <span className="jg-porta-t"><span><strong className="patio-sr">Desafio Tático</strong><span>10 questões contra outro aluno, ao vivo. Vitória vale 200 XP, derrota custa 100. São 3 por dia.</span></span><i className="jg-tecla jg-verm" aria-hidden="true"><ArrowRight /></i></span>
      </Link>
      <button type="button" className="jg-porta" onClick={onRanking} data-testid="abrir-ranking">
        <span className="jg-porta-arte"><img src="/jogo/podio.webp" alt="" width={760} height={605} loading="lazy" /></span>
        <span className="jg-porta-t"><span><strong>Ranking</strong><span>Sua posição entre todos os alunos, hoje, na semana e no geral.</span></span><i className="jg-tecla jg-osso" aria-hidden="true"><ArrowRight /></i></span>
      </button>
    </div>
  );
}
