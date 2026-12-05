"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ChartNoAxesCombined, ChevronRight, Landmark, Crown, Gamepad2, Settings, SquareCheckBig, X } from "lucide-react";
import "@/components/ui/borda-viva.css";
import { useBordaViva } from "@/components/ui/borda-viva";
import "./menu-app.css";

/** Atalhos do "Mais": tudo o que a home antiga oferecia além dos três acessos, mais o que o menu antigo tinha. */
const MAIS = [
  { href: "/concursos", rotulo: "Concursos e editais", Icone: Landmark },
  { href: "/desempenho", rotulo: "Desempenho", Icone: ChartNoAxesCombined },
  { href: "/quiz", rotulo: "Modo Jogo", Icone: Gamepad2 },
  { href: "/questoes", rotulo: "Questões e Simulados", Icone: SquareCheckBig },
  { href: "/plano", rotulo: "Meu Plano", Icone: Crown },
  { href: "/perfil", rotulo: "Perfil e configurações", Icone: Settings },
] as const;


/** Posições na arte original (2048 x 330 px): ícone e rótulo de cada aba, recortados da própria arte. */
const ABAS = [
  { k: "inicio", href: "/painel", nome: "Início", cx: 246, i: [173, 96, 146, 90], t: [205, 209, 82, 38] },
  { k: "redacao", href: "/redacao", nome: "Redação IA", cx: 622, i: [555, 93, 135, 97], t: [536, 213, 177, 37] },
  { k: "aulas", href: "/trilhas", nome: "Aulas", cx: 1460, i: [1409, 95, 103, 92], t: [1410, 213, 88, 30] },
  { k: "mais", href: "", nome: "Mais", cx: 1824, i: [1771, 90, 107, 94], t: [1789, 214, 74, 29] },
] as const;
const pos = ([x, y, w, h]: readonly [number, number, number, number]) => ({ left: `${(x / 2048) * 100}%`, top: `${(y / 330) * 100}%`, width: `${(w / 2048) * 100}%`, height: `${(h / 330) * 100}%` });

/**
 * Menu inferior ÚNICO do app (celular): Início, Desempenho, A (Mentor), Aulas e Mais. O Mentor flutuante se encaixa em cima do A
 * (selo de novidades, avisos e painel do Mentor); no computador o menu é o da barra lateral / cabeçalho.
 */
export function MenuApp({ basePath = "" }: { basePath?: string }) {
  const path = usePathname() ?? "";
  const rel = path.startsWith(basePath) ? path.slice(basePath.length) : path;
  const [mais, setMais] = useState(false);
  const fechar = useRef<HTMLButtonElement>(null);
  const raiz = useRef<HTMLElement>(null);
  useBordaViva();
  const barra = useRef<HTMLDivElement>(null);
  // Lanterna: um foco circular que investiga o fundo pontilhado em loop (vai a um ponto, para, aperta o foco, passa a outro); o dedo a chama
  useEffect(() => {
    const b = barra.current;
    if (!b) return;
    const parado = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // pontos a investigar (x, y em % da barra) e tempo parado em cada um (ms)
    // alvo aleatório: sempre longe o bastante do anterior, ora subindo/descendo, ora indo para o lado; cada parada tem seu jeito de examinar
    let padrao = 0, dur = 2800, px = 14, py = 52;
    const sorteia = () => {
      const eixo = Math.random();
      let nx = px, ny = py;
      for (let n = 0; n < 8; n++) {
        nx = eixo < 0.35 ? px + (Math.random() - 0.5) * 16 : 6 + Math.random() * 88;
        ny = eixo < 0.65 && eixo >= 0.35 ? (py < 50 ? 58 + Math.random() * 16 : 26 + Math.random() * 16) : 26 + Math.random() * 48;
        if (Math.hypot(nx - px, (ny - py) * 2.2) > 14) break;
      }
      px = nx; py = ny; padrao = Math.floor(Math.random() * 4); dur = 2200 + Math.random() * 2400;
    };
    let x = 14, y = 52, vx = 0, vy = 0, br = 0.12, alvoBr = 0.12, raf = 0, ultimo = 0, chegouEm = 0, seguraAte = 0, tx = 14, ty = 52;
    const pct = (e: PointerEvent) => { const r = b.getBoundingClientRect(); return [Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)), Math.max(20, Math.min(80, ((e.clientY - r.top) / r.height) * 100))] as const; };
    const pegar = (e: PointerEvent) => { const [px, py] = pct(e); tx = px; ty = py; seguraAte = performance.now() + 2200; b.dataset.luz = "foco"; };
    const solta = () => { seguraAte = performance.now() + 900; };
    b.addEventListener("pointerdown", pegar);
    b.addEventListener("pointermove", (e) => { if (e.buttons || e.pointerType === "mouse") pegar(e); });
    b.addEventListener("pointerup", solta);
    b.addEventListener("pointercancel", solta);
    b.addEventListener("pointerleave", solta);
    const quadro = (now: number) => {
      raf = requestAnimationFrame(quadro);
      if (document.hidden) return;
      const dt = Math.min(0.05, (now - (ultimo || now)) / 1000); ultimo = now;
      const preso = now < seguraAte;
      if (!preso) {
        b.dataset.luz = "investiga";
        const exame = chegouEm ? now - chegouEm : 0;
        const o = Math.sin(exame * 0.0021);
        // 0: sobe e desce  1: vai e volta de lado  2: pequenas voltas  3: olha para cima e depois para baixo
        const dx = padrao === 1 ? o * 6 : padrao === 2 ? Math.sin(exame * 0.0018) * 3.2 : 0;
        const dy = padrao === 0 ? o * 11 : padrao === 2 ? Math.cos(exame * 0.0015) * 6 : padrao === 3 ? Math.sin(exame * 0.0012) * 12 : 0;
        tx = px + dx; ty = Math.max(24, Math.min(76, py + dy));
        const d = Math.hypot(px - x, (py - y) * 2);
        if (d < 4) { if (!chegouEm) chegouEm = now; if (now - chegouEm > dur) { sorteia(); chegouEm = 0; } } else if (d > 26) chegouEm = 0;
      }
      // mola amortecida em direção ao alvo: arranca devagar, passa rápido e assenta com um pequeno balanço
      const k = preso ? 120 : 4.2, c = preso ? 2 * Math.sqrt(k) : 2 * Math.sqrt(k) * 0.95;
      vx += ((tx - x) * k - vx * c) * dt; vy += ((ty - y) * k - vy * c) * dt; x += vx * dt; y += vy * dt;
      // raio: aperta o foco ao parar (procurando) e abre ao se mover; leve tremor de mão
      const mov = Math.min(1, Math.hypot(vx, vy * 2) / 25);
      alvoBr = preso ? 0.17 : 0.115 + 0.06 * mov;
      br += (alvoBr - br) * Math.min(1, dt * 6);
      const tre = Math.sin(now * 0.006) * 0.25 + Math.sin(now * 0.011) * 0.15;
      b.style.setProperty("--bx", `${(x + tre * (1 - mov)).toFixed(2)}%`);
      b.style.setProperty("--by", `${(y + tre * 0.6).toFixed(2)}%`);
      b.style.setProperty("--br", br.toFixed(4));
      b.style.setProperty("--bi", (0.85 + 0.15 * Math.sin(now * 0.0017) * Math.sin(now * 0.0043) + (chegouEm ? 0.07 * Math.sin(now * 0.018) : 0)).toFixed(3));
    };
    if (parado) { b.style.setProperty("--bx", "24%"); b.style.setProperty("--by", "50%"); return; }
    raf = requestAnimationFrame(quadro);
    return () => { cancelAnimationFrame(raf); b.removeEventListener("pointerdown", pegar); };
  }, []);
  const [pend, setPend] = useState<string | null>(null);
  const ativo = rel === "/painel" || rel.startsWith("/painel/") ? "inicio" : rel.startsWith("/redacao") ? "redacao" : rel.startsWith("/trilhas") || rel.startsWith("/aula") || rel.startsWith("/estudar") ? "aulas" : null;
  useEffect(() => setPend(null), [ativo]);
  const sel = mais ? "mais" : (pend ?? ativo);
  const cxSel = ABAS.find((a) => a.k === sel)?.cx;

  // O Mentor só se encaixa no A enquanto o menu está mesmo visível; fora disso ele volta a ser a bolha solta.
  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const html = document.documentElement;
    const marcar = () => { if (el.getClientRects().length > 0) { html.dataset.menuInferior = ""; html.dataset.menuApp = ""; } else { delete html.dataset.menuInferior; delete html.dataset.menuApp; } };
    marcar();
    const ro = new ResizeObserver(marcar);
    ro.observe(el);
    return () => { ro.disconnect(); delete html.dataset.menuInferior; delete html.dataset.menuApp; };
  }, []);
  // Efeito de "dedo pressionando" no A: o toque cai na bolha do Mentor (por cima do A), então escutamos na janela e marcamos o html
  useEffect(() => {
    const html = document.documentElement;
    const alvo = (e: Event) => (e.target instanceof Element ? e.target.closest(".ma-a, .mentor-flut") : null);
    const baixo = (e: PointerEvent) => {
      if (!alvo(e)) return;
      html.dataset.maPress = "";
      try { navigator.vibrate?.(10); } catch { /* sem vibração neste aparelho */ }
    };
    const solta = () => { delete html.dataset.maPress; };
    window.addEventListener("pointerdown", baixo, true);
    window.addEventListener("pointerup", solta, true);
    window.addEventListener("pointercancel", solta, true);
    window.addEventListener("blur", solta);
    return () => {
      window.removeEventListener("pointerdown", baixo, true);
      window.removeEventListener("pointerup", solta, true);
      window.removeEventListener("pointercancel", solta, true);
      window.removeEventListener("blur", solta);
      delete html.dataset.maPress;
    };
  }, []);
  useEffect(() => {
    const abrir = () => setMais(true);
    window.addEventListener("hc:mais", abrir);
    return () => window.removeEventListener("hc:mais", abrir);
  }, []);
  useEffect(() => {
    if (!mais) return;
    fechar.current?.focus();
    const tecla = (ev: KeyboardEvent) => { if (ev.key === "Escape") setMais(false); };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [mais]);

  return (
    <>
      <nav ref={raiz} className="ma" aria-label="Menu principal" data-testid="menu-inferior" onPointerDown={() => { try { navigator.vibrate?.(6); } catch { /* sem vibração neste aparelho */ } }}>
        <div className="ma-barra" ref={barra}>
          <i className="ma-sombra" aria-hidden />
          <i className="ma-vidro" aria-hidden />
          <i className="ma-arte" aria-hidden />
          <span className="ma-luz" aria-hidden><i className="ma-pal" /><i className="ma-pal ma-pal-l" /><i className="ma-luz-g" /><i className="ma-luz-w" /><i className="ma-luz-b" /></span>
          {ABAS.map((a) => (
            <span key={a.k} className={"ma-ab" + (sel === a.k ? " on" : "")} aria-hidden>
              {/* eslint-disable-next-line @next/next/no-img-element -- ícone e rótulo recortados da arte do menu */}
              <img className="ma-ic" src={`/menu/${a.k}_i.png`} alt="" style={pos(a.i)} draggable={false} />
              {/* eslint-disable-next-line @next/next/no-img-element -- rótulo recortado da arte */}
              <img className="ma-tx" src={`/menu/${a.k}_t.png`} alt="" style={pos(a.t)} draggable={false} />
            </span>
          ))}
          <i className="ma-neon" aria-hidden style={cxSel ? { left: `${((cxSel - 64) / 2048) * 100}%`, opacity: 1 } : { left: "0%", opacity: 0 }} />
          {ABAS.map((a) => {
            const alvo = { left: `${((a.cx - 150) / 2048) * 100}%`, width: `${(300 / 2048) * 100}%` };
            return a.k === "mais" ? (
              <button key={a.k} type="button" className="ma-i" style={alvo} aria-label="Mais opções" aria-haspopup="dialog" aria-expanded={mais} onClick={() => setMais(true)} />
            ) : (
              <Link key={a.k} href={`${basePath}${a.href}`} onClick={() => setPend(a.k)} className="ma-i" style={alvo} aria-label={a.nome} aria-current={ativo === a.k ? "page" : undefined} />
            );
          })}
        </div>
        {/* A central: o Mentor flutuante fica por cima (transparente) e recebe o toque; sem ele, o A leva à conversa do Mentor */}
        <Link href={`${basePath}/mentor`} className="ma-a" aria-label="Mentor IA"><span className="ma-a-anel" aria-hidden /></Link>
      </nav>

      {mais && (
        <div className="ma-mais" role="dialog" aria-modal="true" aria-label="Mais opções">
          <button type="button" className="ma-mais-fundo" aria-label="Fechar" tabIndex={-1} onClick={() => setMais(false)} />
          <div className="ma-mais-folha">
            <div className="ma-mais-cab"><b>Mais</b><button ref={fechar} type="button" aria-label="Fechar" onClick={() => setMais(false)}><X aria-hidden /></button></div>
            <ul>
              {MAIS.map((m) => (
                <li key={m.href}><Link href={`${basePath}${m.href}`} className="bv" onClick={() => setMais(false)}><span className="ma-mais-ico" aria-hidden><m.Icone /></span><span>{m.rotulo}</span><ChevronRight aria-hidden /></Link></li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
