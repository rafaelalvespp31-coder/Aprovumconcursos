"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowUp, ChevronRight, Mic, PhoneOff, RotateCcw, X } from "lucide-react";
import { gsap } from "@/motion/gsap";
import { lockScroll } from "@/lib/scroll-lock";
import { GlassEffect } from "@/components/vidro/glass-effect";
import { MentorVoz, type EstadoVoz } from "@/components/mentor/mentor-voz";
import type { Bands } from "@/components/mentor/skull-orb-fx";
import type { MentorPanelState } from "@/components/mentor/types";
import { ABRIR_EQUIPE } from "@/components/mentor/equipe-popup";
import { formatClock } from "@/domain/mentor/voice";
import { mentorPanelAction } from "@/app/(app)/mentor/actions";
import { RETRATO, type EsferaViva, type Quadro } from "./esfera-gl";
import type { Base } from "./estado";
import { responder, sugestoes, type Item, type Resposta } from "./leitura";
import { MenuRadial, type ControleMenu } from "./menu-radial";
import { painel, type RecursoId } from "./recursos";
import "@fontsource-variable/mona-sans/wdth.css";
import "./experiencia.css";
import "./menu-radial.css";

/**
 * Aprovum Mentor Experience. A esfera da página inicial não vira outra coisa: a pele de vidro dela se solta, cresce e traz o ambiente,
 * enquanto a própria esfera viaja até o lugar que ocupa aqui dentro. Fechar faz o caminho de volta.
 * Ao assentar no centro, ela solta oito botões (menu-radial.tsx): conversa, plano, questões, revisão, desempenho, planejamento, objetivos e
 * dicas (recursos.ts). Voltar traz a esfera e o menu de novo.
 * O que o Mentor diz vem do motor de recomendações do app e a voz é a mesma de sempre (MentorVoz): nenhum serviço novo.
 */
type Modo = "inicio" | "conversa" | "voz" | "recurso";
interface Volta { id: number; pergunta: string; resposta: Resposta | null }
const AVISO: Partial<Record<EstadoVoz["fase"], string>> = { plano: "O Mentor por voz faz parte dos planos pagos.", esgotado: "Seu tempo de voz de hoje acabou. Ele volta amanhã.", indisponivel: "A voz está indisponível agora. Tente mais tarde." };
const calmo = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
// a conversa vale enquanto o app estiver aberto; os dados valem por um minuto
let memoria: Volta[] = [], guardado: { em: number; dados: MentorPanelState } | null = null, contador = 0;
/** Adianta a leitura quando o dedo encosta na esfera. */
export const adiantar = () => { if (!guardado || Date.now() - guardado.em > 60_000) void buscar(); };
let pedido: Promise<MentorPanelState> | null = null;
function buscar(): Promise<MentorPanelState> { pedido ??= mentorPanelAction().catch((): MentorPanelState => ({ state: "erro" })).then((d) => { pedido = null; if (d.state === "ok") guardado = { em: Date.now(), dados: d }; return d; }); return pedido; }

interface Props { esfera: EsferaViva | null; /** onde a esfera vive na página */ origem: () => DOMRect | null; toque: { x: number; y: number } | null; vozJa?: boolean; demo?: MentorPanelState | undefined; base?: string; aoFechar: () => void }

export function MentorExperiencia({ esfera, origem, toque, vozJa = false, demo, base = "", aoFechar }: Props) {
  const raiz = useRef<HTMLDivElement>(null), ambiente = useRef<HTMLDivElement>(null), palco = useRef<HTMLDivElement>(null), assento = useRef<HTMLButtonElement>(null), figura = useRef<HTMLDivElement>(null), rolo = useRef<HTMLDivElement>(null), campo = useRef<HTMLInputElement>(null);
  const [modo, setModo] = useState<Modo>(vozJa ? "voz" : "inicio"), [dados, setDados] = useState<MentorPanelState | null>(() => demo ?? (guardado && Date.now() - guardado.em < 60_000 ? guardado.dados : null));
  const [voltas, setVoltas] = useState<Volta[]>(() => memoria), [texto, setTexto] = useState(""), [voz, setVoz] = useState<EstadoVoz | null>(null), [ligada, setLigada] = useState(vozJa), [aviso, setAviso] = useState<{ fase: EstadoVoz["fase"]; msg: string } | null>(null);
  const [recurso, setRecurso] = useState<Exclude<RecursoId, "conversar">>("plano"), menu = useRef<ControleMenu>(null), deRotulo = useRef<DOMRect | null>(null), [jaAbriu, setJaAbriu] = useState(false);
  const caminho = usePathname(), ok = dados?.state === "ok" ? dados : null, abriu = useRef(false), saindo = useRef(false), tl = useRef<gsap.core.Timeline | null>(null), solto = useRef<(() => void) | null>(null), salto = useRef<DOMRect | null>(null);
  // sem WebGL, a mesma coreografia move a imagem da esfera
  const quadroRef = useRef<Quadro>(esfera?.quadro ?? { cx: 0, cy: 0, r: 1, px: 0, py: 0, pr: 0, pf: 0 });
  const aplicar = useCallback(() => {
    const q = quadroRef.current;
    if (!esfera && figura.current) figura.current.style.transform = `translate(${q.cx}px,${q.cy}px) scale(${q.r / 100})`;
    const a = ambiente.current; if (a) { a.style.setProperty("--ex", `${q.cx}px`); a.style.setProperty("--ey", `${q.cy}px`); a.style.setProperty("--er", `${q.r}px`); }
  }, [esfera]);
  const recorte = useCallback((r: number | null) => { const a = ambiente.current, q = quadroRef.current; if (a) a.style.clipPath = r === null ? "" : `circle(${Math.max(0, r)}px at ${q.px}px ${q.py}px)`; }, []);
  const lugar = useCallback(() => { const b = assento.current!.getBoundingClientRect(), a = raiz.current!.getBoundingClientRect(); return { cx: b.left - a.left + b.width / 2, cy: b.top - a.top + b.height / 2, r: b.width / 2 }; }, []);

  // ---------- abrir ----------
  useLayoutEffect(() => {
    const q = quadroRef.current, el = raiz.current!, foco = document.activeElement as HTMLElement | null; solto.current = lockScroll();
    const fora = [...document.body.children].filter((e): e is HTMLElement => e instanceof HTMLElement && e !== el.parentElement && !e.contains(el) && e !== el && !e.inert); fora.forEach((e) => { e.inert = true; });
    const o = origem(), a = el.getBoundingClientRect(), fim = lugar(), reduz = calmo();
    if (esfera) { palco.current!.append(esfera.tela); esfera.calma(false); }
    const de = o ? { cx: o.left - a.left + o.width / 2, cy: o.top - a.top + o.height / 2, r: o.width / 2 } : fim;
    if (reduz) { Object.assign(q, fim, { pf: 0 }); aplicar(); esfera?.medir(); esfera?.pausar(false); const t = gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.2, onComplete: () => { abriu.current = true; } }); el.focus({ preventScroll: true }); return () => { t.kill(); fora.forEach((e) => { e.inert = false; }); solto.current?.(); foco?.focus({ preventScroll: true }); }; }
    Object.assign(q, de, { px: de.cx, py: de.cy, pr: de.r * 0.96, pf: 0 }); aplicar(); recorte(q.pr); esfera?.medir(); esfera?.pausar(false);
    if (toque) esfera?.onda(toque.x, toque.y, 1.15); esfera?.maquina.entrar("despertar");
    const longe = Math.hypot(Math.max(de.cx, a.width - de.cx), Math.max(de.cy, a.height - de.cy)) * 1.08;
    const ctx = gsap.context(() => {
      // reconhece (a onda já corre) → a pele se solta e leva o ambiente → a esfera cresce na direção de quem olha e assenta no lugar
      tl.current = gsap.timeline({ id: "mentor-abertura", onUpdate: () => { aplicar(); recorte(q.pr); }, onComplete: () => { abriu.current = true; recorte(null); q.pf = 0; Object.assign(q, lugar()); aplicar(); } })
        .to(q, { pf: 1, duration: 0.16, ease: "none" }, 0.02).to(q, { pr: longe, duration: 0.86, ease: "power2.inOut" }, 0.04).to(q, { pf: 0, duration: 0.24, ease: "none" }, 0.7)
        .to(q, { r: Math.max(de.r * 1.2, fim.r * 1.08), duration: 0.4, ease: "power2.out" }, 0.08).to(q, { r: fim.r, duration: 0.62, ease: "power3.inOut" }, 0.46).to(q, { cx: fim.cx, cy: fim.cy, duration: 0.86, ease: "power3.inOut" }, 0.2)
        .fromTo(".mx-entra", { opacity: 0, y: 34 }, { opacity: 1, y: 0, duration: 0.62, stagger: 0.05, ease: "power3.out", clearProps: "transform,opacity" }, 0.56);
    }, el);
    el.focus({ preventScroll: true });
    return () => { ctx.revert(); fora.forEach((e) => { e.inert = false; }); solto.current?.(); foco?.focus({ preventScroll: true }); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a abertura acontece uma vez
  }, []);

  // a placa de vídeo caiu com a tela aberta: a imagem assume no mesmo lugar
  useEffect(() => { if (!esfera) aplicar(); }, [esfera, aplicar]);

  // ---------- fechar: de onde estiver, a esfera volta para a página e a pele se recolhe nela ----------
  const fechar = useCallback((depois?: () => void) => {
    if (saindo.current) return; saindo.current = true; setLigada(false); esfera?.nivel(null); esfera?.maquina.base("repouso"); solto.current?.(); solto.current = null;
    const q = quadroRef.current, el = raiz.current!, fim = () => { aoFechar(); depois?.(); }, o = origem(); tl.current?.kill();
    if (calmo() || !o) { gsap.to(el, { opacity: 0, duration: 0.16, onComplete: fim }); return; }
    const a = el.getBoundingClientRect(), para = { cx: o.left - a.left + o.width / 2, cy: o.top - a.top + o.height / 2, r: o.width / 2 }, longe = Math.hypot(Math.max(para.cx, a.width - para.cx), Math.max(para.cy, a.height - para.cy)) * 1.08;
    if (abriu.current) q.pr = longe; esfera?.soltar(); esfera?.maquina.entrar("recolhe"); esfera?.dimensao.menu(0); esfera?.dimensao.mostrar(1); menu.current?.recolher(0.3); q.px = para.cx; q.py = para.cy;
    gsap.killTweensOf(q); el.dataset.sai = "";
    tl.current = gsap.timeline({ id: "mentor-fechamento", onUpdate: () => { aplicar(); recorte(q.pr); }, onComplete: fim })
      .to(el.querySelectorAll(".mx-corpo,.mx-topo,.mx-baixo"), { opacity: 0, duration: 0.16, ease: "none", overwrite: true }, 0)
      .to(q, { pf: 1, duration: 0.1, ease: "none" }, 0.04).to(q, { pr: para.r * 0.94, duration: 0.6, ease: "power3.inOut" }, 0.04).to(q, { ...para, duration: 0.6, ease: "power3.inOut" }, 0.04).to(q, { pf: 0, duration: 0.12, ease: "none" }, 0.54);
  }, [aoFechar, aplicar, esfera, origem, recorte]);

  // ---------- a esfera acompanha o lugar dela em cada modo, na rotação do aparelho e com o teclado aberto ----------
  useEffect(() => {
    const ir = (dur: number) => { if (!abriu.current || saindo.current || !assento.current) return; const l = lugar(); gsap.to(quadroRef.current, { ...l, duration: calmo() ? 0 : dur, ease: "power3.inOut", overwrite: "auto", onUpdate: aplicar }); };
    const id = requestAnimationFrame(() => ir(0.7)), vv = window.visualViewport;
    const janela = () => { const el = raiz.current; if (!el) return; if (vv) { el.style.setProperty("--vh", `${vv.height}px`); el.style.setProperty("--vt", `${vv.offsetTop}px`); } ir(0.25); };
    vv?.addEventListener("resize", janela); vv?.addEventListener("scroll", janela); window.addEventListener("resize", janela);
    return () => { cancelAnimationFrame(id); vv?.removeEventListener("resize", janela); vv?.removeEventListener("scroll", janela); window.removeEventListener("resize", janela); };
  }, [modo, aplicar, lugar]);
  // entrada do conteúdo de cada modo; a frase tocada vira a pergunta da conversa
  const modoAntes = useRef(modo);
  useLayoutEffect(() => {
    if (modoAntes.current === modo) return; modoAntes.current = modo; if (calmo() || !abriu.current) return;
    const t = gsap.fromTo(raiz.current!.querySelectorAll(".mx-corpo .mx-entra"), { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.5, stagger: 0.04, delay: 0.12, ease: "power3.out", clearProps: "transform,opacity" });
    return () => { t.progress(1).kill(); };
  }, [modo]);

  // ---------- dados ----------
  const carregar = useCallback(() => { setDados(null); void buscar().then(setDados); }, []);
  useEffect(() => { if (demo || guardado && Date.now() - guardado.em < 60_000) return; let vivo = true; void buscar().then((d) => { if (vivo) setDados(d); }); return () => { vivo = false; }; }, [demo]);
  useEffect(() => { memoria = demo ? [] : voltas.filter((v) => v.resposta).slice(-12); }, [voltas, demo]);

  // ---------- perguntar ----------
  const pensando = voltas.some((v) => !v.resposta);
  const perguntar = (bruta: string, de?: DOMRect) => {
    const p = bruta.trim().slice(0, 300); if (!p || pensando) return; salto.current = de ?? null; setAviso(null); if (ligada) { setLigada(false); setVoz(null); }
    setTexto(""); setModo("conversa"); setVoltas((v) => [...v, { id: ++contador, pergunta: p, resposta: null }]);
    const c = campo.current?.getBoundingClientRect(); if (c && !de) esfera?.onda(c.left + c.width / 2, c.top, 0.7);
  };
  // a resposta sai dos dados já carregados; se ainda estão chegando, a esfera continua pensando até chegarem
  useEffect(() => {
    if (!pensando || !ok) return; const t = setTimeout(() => { setVoltas((v) => v.map((x) => (x.resposta ? x : { ...x, resposta: responder(x.pergunta, ok) }))); esfera?.maquina.entrar("confirma"); }, calmo() ? 0 : 420); return () => clearTimeout(t);
  }, [pensando, ok, esfera]);
  const voltar = () => { if (ligada) { setLigada(false); setVoz(null); } setAviso(null); deRotulo.current = null; setJaAbriu(true); setModo("inicio"); };
  const escolher = (id: RecursoId, rotulo: DOMRect, x: number, y: number) => {
    esfera?.onda(x, y, 0.5); deRotulo.current = rotulo; setAviso(null); setJaAbriu(true);
    if (id === "conversar") { setModo("conversa"); requestAnimationFrame(() => campo.current?.focus({ preventScroll: true })); return; }
    setRecurso(id); setModo("recurso"); requestAnimationFrame(() => raiz.current?.querySelector<HTMLElement>("[data-voltar]")?.focus({ preventScroll: true }));
  };
  // o campo 4D acompanha: recua com o menu aberto e descansa quando há outra coisa na tela
  useEffect(() => { if (saindo.current) return; esfera?.dimensao.menu(1); esfera?.dimensao.mostrar(modo === "inicio" ? 1 : 0); }, [modo, esfera]);

  // ---------- voz: a mesma conversa da página inicial ----------
  const nivel = useRef<(() => Bands) | null>(null), vozRef = useRef<EstadoVoz | null>(null), aoVivo = ligada && voz?.fase === "ao-vivo", conectando = ligada && !aoVivo;
  const aoEstado = (x: EstadoVoz) => {
    vozRef.current = x; setVoz(x); const falhou = x.fase === "plano" || x.fase === "esgotado" || x.fase === "indisponivel" || x.fase === "erro" || x.fase === "encerrada" || (x.fase === "pronto" && !!x.msg);
    if (falhou) { const m = x.msg ?? AVISO[x.fase]; setAviso(m ? { fase: x.fase, msg: m } : null); queueMicrotask(() => { setLigada(false); if (x.fase === "encerrada" && !m) { setJaAbriu(true); setModo("inicio"); } }); }
  };
  const falar = () => { setAviso(null); setVoz(null); vozRef.current = null; setModo("voz"); setLigada(true); };
  const desligar = () => { setLigada(false); setVoz(null); setJaAbriu(true); setModo(voltas.length ? "conversa" : "inicio"); };
  useEffect(() => {
    const b: Base = aoVivo ? (voz?.speaking ? "fala" : "escuta") : conectando || pensando ? "pensa" : "repouso"; esfera?.maquina.base(b);
    esfera?.nivel(aoVivo ? () => { const n = nivel.current?.(); return !n ? 0 : vozRef.current?.speaking ? Math.min(1, (n.me ?? n.vol ?? 0) * 1.7) : Math.min(1, (n.mic ?? 0) * 0.9); } : null);
    if (raiz.current) raiz.current.dataset.esfera = b;
  }, [aoVivo, conectando, pensando, voz?.speaking, esfera]);
  const status = aoVivo ? (voz?.speaking ? "Falando" : "Ouvindo") : conectando ? "Conectando" : pensando ? "Pensando" : modo === "conversa" || modo === "recurso" ? "Mentor" : "";

  // ---------- teclado: Esc volta ao menu; no menu, fecha ----------
  const escRef = useRef<(() => void) | null>(null); useEffect(() => { escRef.current = modo === "recurso" || modo === "conversa" ? voltar : null; });
  useEffect(() => {
    const t = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (escRef.current) escRef.current(); else fechar(); return; }
      if (e.key !== "Tab") return; const f = [...raiz.current!.querySelectorAll<HTMLElement>("a[href],button:not(:disabled),input")].filter((x) => x.offsetParent !== null && x.tabIndex >= 0), a = f[0], z = f[f.length - 1]; if (!a || !z) return;
      if (e.shiftKey && (document.activeElement === a || document.activeElement === raiz.current)) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    };
    window.addEventListener("keydown", t, true); return () => window.removeEventListener("keydown", t, true);
  }, [fechar]);
  // a última pergunta fica no alto da leitura
  const ultima = voltas[voltas.length - 1]?.id, respondida = !!voltas[voltas.length - 1]?.resposta;
  useLayoutEffect(() => { const c = rolo.current, a = c?.querySelector<HTMLElement>(`[data-volta="${ultima}"]`); if (modo !== "conversa" || !c || !a) return; c.scrollTo({ top: a.offsetTop - 6, behavior: calmo() || voltas.length < 2 ? "auto" : "smooth" }); }, [ultima, respondida, modo, voltas.length]);
  const ir = () => fechar();

  const vazio = dados && dados.state !== "ok" ? (
    <div className="mx-falta" role="alert">
      <p>{dados.state === "sessao" ? "Sua sessão expirou. Entre de novo para eu ver o seu progresso." : "Não consegui ler o seu progresso agora."}</p>
      {dados.state === "sessao" ? <a className="mx-tecla" href={`/entrar?next=${encodeURIComponent(caminho)}`}>Entrar</a> : <button type="button" className="mx-tecla" onClick={carregar}><RotateCcw aria-hidden />Tentar de novo</button>}
    </div>
  ) : null;

  return createPortal(
    <div ref={raiz} className="mx" role="dialog" aria-modal="true" aria-labelledby="mx-titulo" tabIndex={-1} data-modo={modo} data-testid="mentor-experiencia" onClick={(e) => { if (modo === "inicio" && !(e.target as Element).closest("button,a,input")) fechar(); }}>
      <div ref={ambiente} className="mx-ambiente" aria-hidden="true" />
      <div ref={palco} className="mx-palco" aria-hidden="true">{!esfera && <div ref={figura} className="mx-figura">{/* a arte da esfera, para aparelhos sem WebGL ou em modo leve */}<img src={RETRATO} alt="" width={1000} height={1000} draggable={false} /></div>}</div>

      <header className="mx-topo mx-entra">
        {modo !== "inicio" ? <button type="button" className="mx-redondo" data-voltar="" onClick={voltar} aria-label="Voltar ao menu"><ArrowLeft aria-hidden /></button> : <span />}
        <p className="mx-status" role="status" aria-live="polite" data-ativo={aoVivo || conectando || pensando ? "" : undefined}>{status}{aoVivo && voz && !voz.unlimited ? <span aria-hidden="true">{formatClock(voz.left)}</span> : null}</p>
        <button type="button" className="mx-redondo" onClick={() => fechar()} aria-label="Fechar o Mentor" data-testid="mx-fechar"><X aria-hidden /></button>
      </header>

      <button ref={assento} type="button" className="mx-assento" onClick={modo === "inicio" ? () => fechar() : modo === "recurso" ? voltar : ligada ? desligar : falar} aria-label={modo === "inicio" ? "Fechar o menu" : modo === "recurso" ? "Voltar ao menu" : ligada ? "Encerrar a conversa por voz" : "Falar com o Mentor por voz"}
        onPointerEnter={(e) => { if (e.pointerType !== "touch") esfera?.maquina.entrar("atencao"); }} onPointerMove={(e) => esfera?.ponteiro(e.clientX, e.clientY, e.buttons > 0)} onPointerDown={(e) => { esfera?.maquina.entrar("pressao"); esfera?.ponteiro(e.clientX, e.clientY, true); }} onPointerUp={(e) => { esfera?.maquina.sair("pressao"); esfera?.soltar(); esfera?.onda(e.clientX, e.clientY); }} onPointerCancel={() => { esfera?.maquina.sair("pressao"); esfera?.soltar(); }} onPointerLeave={() => { esfera?.maquina.sair(); esfera?.soltar(); }} />

      {modo === "inicio" && <MenuRadial ref={menu} centro={assento} dados={ok} atraso={jaAbriu ? 0.34 : 0.6} aoEscolher={escolher} />}

      <main className="mx-corpo" ref={rolo}>
        <h2 id="mx-titulo" className="mx-oculto">Mentor Aprovum</h2>
        {modo === "recurso" && (vazio ?? (ok ? <PainelRecurso key={recurso} id={recurso} dados={ok} deRef={deRotulo} base={base} aoSair={ir} /> : <p className="mx-convite" role="status">Lendo o seu progresso.</p>))}
        {modo === "conversa" && (
          <div className="mx-conversa" aria-live="polite" data-testid="mx-conversa">
            {!voltas.length && <p className="mx-convite mx-entra">{ok?.name ? `${ok.name}, o` : "O"} que você quer saber sobre os seus estudos?</p>}
            {vazio}
            {voltas.map((v, i) => <Troca key={v.id} v={v} nova={i === voltas.length - 1} saltoRef={salto} base={base} aoSair={ir} aoFazer={(f) => { if (f === "voz") falar(); else fechar(() => window.dispatchEvent(new CustomEvent(ABRIR_EQUIPE, { cancelable: true }))); }} />)}
          </div>
        )}
        {modo === "voz" && (
          <div className="mx-voz">
            <p className="mx-convite mx-entra" key={aviso ? "aviso" : status}>{aviso ? aviso.msg : aoVivo ? (voz?.speaking ? "Se quiser, interrompa falando." : "Pode falar, estou ouvindo.") : conectando ? "Abrindo a conversa." : "Toque na esfera para falar."}</p>
            <div className="mx-voz-acoes mx-entra">
              {ligada ? <button type="button" className="mx-tecla" data-escura="" onClick={desligar}><PhoneOff aria-hidden />Encerrar conversa</button>
                : aviso?.fase === "plano" ? <Link className="mx-tecla" href="/plano" onClick={ir}>Ver planos</Link>
                : aviso?.fase === "esgotado" ? null : <button type="button" className="mx-tecla" onClick={falar}><Mic aria-hidden />{aviso ? "Tentar de novo" : "Falar com o Mentor"}</button>}
            </div>
          </div>
        )}
      </main>

      {modo !== "inicio" && modo !== "recurso" && <footer className="mx-baixo mx-entra">
        {modo === "conversa" && !pensando && ok && <div className="mx-sugestoes" role="group" aria-label="Perguntas prontas">{sugestoes(voltas.map((v) => v.pergunta)).map((s) => <button key={s.label} type="button" onClick={(e) => perguntar(s.text, e.currentTarget.getBoundingClientRect())}>{s.label}</button>)}</div>}
        <div className="mx-barra">
          <GlassEffect spacing={11} />
          <form data-glass="" onSubmit={(e) => { e.preventDefault(); perguntar(texto); }}>
            <label htmlFor="mx-campo" className="mx-oculto">Sua pergunta para o Mentor</label>
            <input ref={campo} id="mx-campo" value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={300} autoComplete="off" enterKeyHint="send" placeholder="Escreva sua pergunta" />
            <button type="submit" disabled={!texto.trim() || pensando} aria-label="Enviar pergunta" data-tem={texto.trim() ? "" : undefined}><ArrowUp aria-hidden /></button>
          </form>
          <button type="button" className="mx-mic" data-glass="" data-glass-toque="" aria-pressed={ligada} onClick={ligada ? desligar : falar} aria-label={ligada ? "Encerrar a conversa por voz" : "Falar por voz"}>{ligada ? <PhoneOff aria-hidden /> : <Mic aria-hidden />}</button>
        </div>
      </footer>}
      {ligada && <MentorVoz semTela autoStart boasVindas onEstado={aoEstado} onLevel={(f) => { nivel.current = f; }} />}
    </div>, document.body);
}

/** Uma pergunta e a resposta dela: a frase tocada viaja até virar a pergunta; as palavras do Mentor chegam no ritmo da leitura. */
function Itens({ itens, base, aoSair, aoFazer }: { itens: readonly Item[]; base: string; aoSair: () => void; aoFazer?: (f: "voz" | "equipe") => void }) {
  if (!itens.length) return null;
  return (
    <ul className="mx-itens">
      {itens.map((i, k) => {
        const dentro = <><span><strong>{i.titulo}</strong><small>{i.detalhe}</small>{i.valor !== undefined && <span className="mx-medida" aria-hidden="true"><i style={{ width: `${Math.max(3, i.valor)}%` }} /></span>}</span>{(i.href || i.faz) && <em>{i.acao ?? "Abrir"}<ChevronRight aria-hidden /></em>}</>;
        return <li key={k}>{i.href ? <Link href={`${base}${i.href}`} onClick={aoSair}>{dentro}</Link> : i.faz && aoFazer ? <button type="button" onClick={() => aoFazer(i.faz!)}>{dentro}</button> : <div>{dentro}</div>}</li>;
      })}
    </ul>
  );
}

/** Um recurso aberto pelo menu: o rótulo tocado vira o título, os números reais entram e a tecla leva à tela completa. */
function PainelRecurso({ id, dados, deRef, base, aoSair }: { id: Exclude<RecursoId, "conversar">; dados: Extract<MentorPanelState, { state: "ok" }>; deRef: React.RefObject<DOMRect | null>; base: string; aoSair: () => void }) {
  const raiz = useRef<HTMLElement>(null), [hoje] = useState(() => new Date().getDay()), p = painel(id, dados, hoje);
  useLayoutEffect(() => {
    if (calmo()) return; const el = raiz.current!, h = el.querySelector<HTMLElement>("h3")!, o = deRef.current, b = h.getBoundingClientRect();
    const t = gsap.timeline({ id: "recurso" }).fromTo(h, o ? { x: o.left + o.width / 2 - b.left, y: o.top - b.top, xPercent: -20, scale: 0.42, opacity: 0.4 } : { y: 40, opacity: 0 }, { x: 0, y: 0, xPercent: 0, scale: 1, opacity: 1, duration: 0.62, ease: "power3.out", clearProps: "transform,opacity" })
      .fromTo(el.querySelectorAll(".mx-texto,.mx-fatos>div,.mx-itens>li,.mx-abrir"), { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.5, stagger: 0.04, ease: "power3.out", clearProps: "transform,opacity" }, 0.16).fromTo(el.querySelectorAll(".mx-medida i"), { scaleX: 0 }, { scaleX: 1, duration: 0.9, stagger: 0.06, ease: "power3.out" }, 0.4);
    return () => { t.progress(1).kill(); };
  }, [deRef]);
  return (
    <section ref={raiz} className="mx-recurso" data-testid="mx-recurso" data-recurso={id}>
      <h3 className="mx-convite">{p.titulo}</h3>
      {p.fatos.length > 0 && <dl className="mx-fatos">{p.fatos.map((f) => <div key={f.rotulo}><dt>{f.rotulo}</dt><dd>{f.valor}</dd></div>)}</dl>}
      {p.texto && <p className="mx-texto">{p.texto}</p>}
      <Itens itens={p.itens} base={base} aoSair={aoSair} />
      <Link className="mx-tecla mx-abrir" href={`${base}${p.abrir.href}`} onClick={aoSair}>{p.abrir.rotulo}</Link>
    </section>
  );
}

function Troca({ v, nova, saltoRef, base, aoSair, aoFazer }: { v: Volta; nova: boolean; saltoRef: React.RefObject<DOMRect | null>; base: string; aoSair: () => void; aoFazer: (f: "voz" | "equipe") => void }) {
  const raiz = useRef<HTMLElement>(null), r = v.resposta, entrou = useRef(!nova || !!r);
  useLayoutEffect(() => {
    const p = raiz.current?.querySelector<HTMLElement>(".mx-pergunta"), o = saltoRef.current; saltoRef.current = null; if (!p || entrou.current || calmo()) return;
    const b = p.getBoundingClientRect(), t = o ? gsap.fromTo(p, { x: o.left - b.left, y: o.top - b.top }, { x: 0, y: 0, duration: 0.62, ease: "power3.inOut", clearProps: "transform" }) : gsap.fromTo(p, { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: "power3.out", clearProps: "transform,opacity" });
    return () => { t.progress(1).kill(); };
  }, [saltoRef]);
  useLayoutEffect(() => {
    if (!r || entrou.current) return; entrou.current = true; if (calmo()) return; const el = raiz.current!, ps = el.querySelectorAll(".mx-dito i");
    const t = gsap.timeline().fromTo(ps, { opacity: 0, y: 9 }, { opacity: 1, y: 0, duration: 0.42, stagger: Math.min(0.022, 0.75 / Math.max(1, ps.length)), ease: "power2.out", clearProps: "transform,opacity" })
      .fromTo(el.querySelectorAll(".mx-itens>li"), { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.5, stagger: 0.05, ease: "power3.out", clearProps: "transform,opacity" }, 0.22).fromTo(el.querySelectorAll(".mx-medida i"), { scaleX: 0 }, { scaleX: 1, duration: 0.9, stagger: 0.06, ease: "power3.out" }, 0.4);
    return () => { t.progress(1).kill(); };
  }, [r]);
  return (
    <article ref={raiz} className="mx-troca" data-volta={v.id}>
      <h3 className="mx-pergunta">{v.pergunta}</h3>
      {r && (
        <div data-testid="mx-resposta" data-intencao={r.intencao}>
          {r.texto.map((t, k) => <p key={k} className="mx-dito"><span className="mx-oculto">{t}</span><span aria-hidden="true">{t.split(" ").map((w, i) => <span key={i}><i>{w}</i> </span>)}</span></p>)}
          <Itens itens={r.itens} base={base} aoSair={aoSair} aoFazer={aoFazer} />
        </div>
      )}
    </article>
  );
}
