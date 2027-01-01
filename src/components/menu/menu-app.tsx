"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AudioLines, BookOpenText, ChartNoAxesCombined, Gamepad2, Headset, Landmark, ListChecks, MessageCircle, Route, UserRound, X } from "lucide-react";
import "@fontsource-variable/mona-sans/wdth.css";
import { TemaLinha } from "@/components/tema/tema-toggle";
import "@/components/ui/borda-viva.css";
import { useBordaViva } from "@/components/ui/borda-viva";
import { ligarMotor, type Motor, type Ouvintes } from "./dock-motor";
import { abrirMentor, lerPonte, porPonte, usePonte } from "./ponte";
import "./menu-app.css";

/** O que não cabe na barra: aparece quando ela se expande. */
const MAIS = [
  { href: "/concursos", rotulo: "Concursos e editais", Icone: Landmark },
  { href: "/quiz", rotulo: "Modo Jogo", Icone: Gamepad2 },
  { href: "/desempenho", rotulo: "Desempenho", Icone: ChartNoAxesCombined },
  { href: "/trilhas", rotulo: "Aulas e estudos", Icone: BookOpenText },
  { href: "/perfil", rotulo: "Meu perfil", Icone: UserRound },
] as const;
/** O leque do botão central: as áreas do Mentor e a conversa escrita, na ordem do arco. */
const LEQUE = [
  { aba: "plano", nome: "Meu plano", sobre: "Seu concurso e o que estudar", Icone: Route },
  { aba: "voz", nome: "Voz", sobre: "Converse falando com o Mentor", Icone: AudioLines },
  { aba: null, nome: "Chat", sobre: "Escreva sua dúvida para o Mentor", Icone: MessageCircle },
  { aba: "prioridades", nome: "Prioridades", sobre: "O que mais importa agora", Icone: ListChecks },
  { aba: "equipe", nome: "Equipe", sobre: "Fale com a nossa equipe", Icone: Headset },
] as const;
const ABAS = [
  { k: "inicio", href: "/painel", nome: "Início", arte: "inicio" },
  { k: "redacao", href: "/redacao", nome: "Redação IA", arte: "redacao_ia" },
  { k: "questoes", href: "/questoes", nome: "Questões", arte: "questoes" },
  { k: "mais", href: "", nome: "Mais", arte: "mais" },
] as const;

/**
 * Menu inferior ÚNICO do app (celular): Início, Redação IA, a esfera (Mentor), Questões e Mais. É um vidro só que muda de forma: tocar em Mais
 * ou puxar a barra para cima a transforma no menu expandido. A gota de novidades sai da esfera e se abre em card (cartao-avisos.tsx).
 * Tocar na esfera suga a barra para dentro dela e abre o leque do Mentor. O Mentor flutuante fica por cima da esfera e recebe o toque; no computador o menu é o do topo.
 */
export function MenuApp({ basePath = "" }: { basePath?: string }) {
  const path = usePathname() ?? "", router = useRouter(), rel = path.startsWith(basePath) ? path.slice(basePath.length) : path;
  const [mais, setMais] = useState(false), [pend, setPend] = useState<{ k: string; de: string | null } | null>(null), { aberto: card, radial } = usePonte(), [mira, setMira] = useState(-1);
  const raiz = useRef<HTMLElement>(null), botao = useRef<HTMLButtonElement>(null), folha = useRef<HTMLDivElement>(null), motor = useRef<Motor | null>(null);
  useBordaViva(); // o menu está em toda tela: é ele que liga a borda viva do app
  const ativo = rel === "/painel" || rel.startsWith("/painel/") || rel === "/trilhas" ? "inicio" : rel.startsWith("/redacao") ? "redacao" : rel.startsWith("/questoes") ? "questoes" : null;
  const sel = mais ? "mais" : pend && pend.de === ativo ? pend.k : ativo;
  const abrir = (sim: boolean) => { if (sim) porPonte({ aberto: false, radial: false }); setMais(sim); };
  const girar = (sim: boolean) => { if (sim) setMais(false); porPonte({ radial: sim, ...(sim ? { aberto: false } : {}) }); }, focoDe = useRef<HTMLElement | null>(null), arco = useRef<HTMLDivElement>(null);

  const acoes = useRef<Ouvintes>({ escolher: () => {}, abrir: () => {}, mirar: () => {} });
  useLayoutEffect(() => { acoes.current = { abrir, mirar: setMira, escolher: (k) => { if (k === "mais") return abrir(true); setMais(false); const a = ABAS.find((x) => x.k === k)!; if (k !== ativo || rel !== a.href) { setPend({ k, de: ativo }); router.push(`${basePath}${a.href}`); } } }; });
  useLayoutEffect(() => { const m = ligarMotor(raiz.current!, { escolher: (k) => acoes.current.escolher(k), abrir: (s) => acoes.current.abrir(s), mirar: (i) => acoes.current.mirar(i) }); motor.current = m; return () => { motor.current = null; m.fim(); }; }, []);
  useLayoutEffect(() => { motor.current?.aba(sel); }, [sel]);
  useLayoutEffect(() => { motor.current?.abrir(mais); }, [mais]);

  // O Mentor só se encaixa na esfera enquanto o menu está mesmo visível; fora disso ele volta a ser a bolha solta.
  useEffect(() => {
    const el = raiz.current; if (!el) return; const html = document.documentElement;
    const marcar = () => { const v = el.getClientRects().length > 0; if (v) { html.dataset.menuInferior = ""; html.dataset.menuApp = ""; } else { delete html.dataset.menuInferior; delete html.dataset.menuApp; } porPonte(v ? { menu: true } : { menu: false, aberto: false, radial: false }); };
    marcar(); const ro = new ResizeObserver(marcar); ro.observe(el);
    return () => { ro.disconnect(); delete html.dataset.menuInferior; delete html.dataset.menuApp; porPonte({ menu: false, aberto: false, radial: false }); };
  }, []);
  useEffect(() => { porPonte({ radial: false }); }, [path]);
  useEffect(() => {
    if (!radial) return; focoDe.current = document.activeElement as HTMLElement | null; const t = setTimeout(() => arco.current?.focus({ preventScroll: true }), 60);
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") return girar(false); const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0; if (!d) return; e.preventDefault(); const l = [...arco.current!.querySelectorAll<HTMLElement>(".ma-op")], i = l.indexOf(document.activeElement as HTMLElement); l[i < 0 ? (d > 0 ? 0 : l.length - 1) : (i + d + l.length) % l.length]!.focus();
    };
    window.addEventListener("keydown", tecla); return () => { clearTimeout(t); window.removeEventListener("keydown", tecla); if (arco.current?.contains(document.activeElement)) focoDe.current?.focus?.({ preventScroll: true }); };
  }, [radial]);
  useEffect(() => { const f = () => acoes.current.abrir(true); window.addEventListener("hc:mais", f); return () => window.removeEventListener("hc:mais", f); }, []);
  useEffect(() => {
    if (!mais) return; const b = botao.current, t = setTimeout(() => folha.current?.focus({ preventScroll: true }), 60), tecla = (e: KeyboardEvent) => { if (e.key === "Escape") setMais(false); };
    window.addEventListener("keydown", tecla); return () => { clearTimeout(t); window.removeEventListener("keydown", tecla); if (!lerPonte().aberto) b?.focus({ preventScroll: true }); };
  }, [mais]);

  return (
    <>
      <button type="button" className="ma-veu" data-on={mais || card || radial ? "" : undefined} tabIndex={-1} aria-hidden onClick={() => { setMais(false); porPonte({ aberto: false, radial: false }); }} />
      <nav ref={raiz} className="ma" data-mais={mais ? "" : undefined} data-card={card ? "" : undefined} data-radial={radial ? "" : undefined} aria-label="Menu principal" data-testid="menu-inferior" onContextMenu={(e) => e.preventDefault()}>
        <span className="ma-fosco" aria-hidden /><span className="ma-fosco ma-fosco-card" aria-hidden /><span className="ma-fosco ma-fosco-disco" aria-hidden /><span className="ma-fosco ma-fosco-orbe" aria-hidden />
        <div ref={folha} className="ma-folha" role="dialog" tabIndex={-1} aria-label="Mais opções" aria-hidden={!mais} inert={!mais}>
          <div className="ma-folha-in">
            <span className="ma-puxador" aria-hidden><i /></span>
            <ul>{MAIS.map((m, i) => <li key={m.href} style={{ "--i": i } as React.CSSProperties}><Link href={`${basePath}${m.href}`} onClick={() => setMais(false)} aria-current={rel === m.href ? "page" : undefined}><m.Icone aria-hidden /><span>{m.rotulo}</span></Link></li>)}</ul>
            <TemaLinha />
          </div>
        </div>
        <div ref={arco} className="ma-arco" role="dialog" aria-label="Mentor" tabIndex={-1} aria-hidden={!radial} inert={!radial} data-testid="menu-leque">
          <p aria-live="polite">{mira >= 0 ? LEQUE[mira]!.sobre : "Como posso ajudar?"}</p>
          {LEQUE.map((l) => {
            const cara = <><l.Icone aria-hidden /><span>{l.nome}</span></>;
            return l.aba === null ? <Link key={l.nome} href={`${basePath}/mentor`} className="ma-op" draggable={false} onClick={() => porPonte({ radial: false })}>{cara}</Link>
              : <button key={l.nome} type="button" className="ma-op" onClick={() => { porPonte({ radial: false }); if (!abrirMentor(l.aba)) router.push(`${basePath}/mentor`); }}>{cara}</button>;
          })}
        </div>
        <div className="ma-barra" inert={radial}>
          <i className="ma-lente" aria-hidden />
          {ABAS.map((a) => {
            const props = { className: "ma-i", "data-aba": a.k, "data-on": sel === a.k ? "" : undefined }, cara = <><i className="ma-ic" style={{ "--m": `url(/menu/glass/icones/icone_${a.arte}.webp)` } as React.CSSProperties} aria-hidden /><span>{a.nome}</span></>;
            return a.k === "mais" ? <button key={a.k} ref={botao} type="button" {...props} aria-label="Mais opções" aria-haspopup="dialog" aria-expanded={mais} onClick={() => abrir(!mais)}>{cara}<X className="ma-x" aria-hidden /></button>
              : <Link key={a.k} href={`${basePath}${a.href}`} {...props} draggable={false} onClick={() => { setMais(false); porPonte({ aberto: false }); setPend({ k: a.k, de: ativo }); }} aria-current={ativo === a.k && rel !== "/trilhas" ? "page" : undefined}>{cara}</Link>;
          })}
        </div>
        {/* Sem WebGL a marca aparece por CSS sobre a lente; com ele, a marca é desenhada dentro do vidro */}
        <span className="ma-gota" aria-hidden><i className="ma-disco" /></span>
        {/* O Mentor flutuante fica por cima e recebe o toque; com o leque aberto, ou sem ele na tela, o toque é daqui */}
        <button type="button" className="ma-a" aria-label={radial ? "Fechar o menu do Mentor" : "Menu do Mentor"} aria-expanded={radial} onClick={() => girar(!radial)} />
      </nav>
    </>
  );
}
