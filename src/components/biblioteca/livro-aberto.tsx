"use client";

import { useActionState, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { ArrowRight, ChevronLeft, ChevronRight, LoaderCircle, X } from "lucide-react";
import { gsap } from "@/motion/gsap";
import { lockScroll } from "@/lib/scroll-lock";
import { formatarDuracao, type AssuntoCatalogo } from "@/domain/missao/materias";
import { abrirAssuntoAction, type AbrirAssuntoState } from "@/app/(missao)/materias/actions";
import { Capa } from "./capa";
import { Popup } from "./popup";
import { paginar, plural, type Volume } from "./dados";

/**
 * O livro aberto. Ele sai da estante no lugar exato em que estava, cresce e a capa gira de verdade; por dentro, o sumário da matéria em páginas
 * que viram com o dedo. Tocar num assunto passa o marca-texto por ele e abre a aula. Fechar faz o caminho de volta até a prateleira.
 */
const LINHA = 68, calmo = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function Linha({ materia, a, n, marcada }: { materia: string; a: AssuntoCatalogo; n: number; marcada: boolean }) {
  const [estado, acao, indo] = useActionState<AbrirAssuntoState, FormData>(abrirAssuntoAction, {});
  return (
    <li>
      <form action={acao} data-indo={indo ? "" : undefined} data-marcada={marcada ? "" : undefined}>
        <input type="hidden" name="materia" value={materia} /><input type="hidden" name="assunto" value={a.titulo} />
        <button type="submit" disabled={indo} aria-label={`Abrir aula: ${a.titulo}`} title={a.titulo}>
          <i aria-hidden>{n}</i><span><b><mark>{a.titulo}</mark></b><small role={estado.error ? "alert" : undefined} data-erro={estado.error ? "" : undefined}>{estado.error ?? (indo ? "Abrindo a aula" : plural(a.aulas, "aula", "aulas"))}</small></span>{indo ? <LoaderCircle className="bb-gira" aria-hidden /> : <ArrowRight aria-hidden />}
        </button>
      </form>
    </li>
  );
}

export function LivroAberto({ v, de, assunto, aoFechar }: { v: Volume; /** onde a capa estava na tela */ de: DOMRect | null; /** assunto achado pela busca: abre na página dele */ assunto?: string | undefined; aoFechar: () => void }) {
  const raiz = useRef<HTMLDivElement>(null), livro = useRef<HTMLDivElement>(null), capa = useRef<HTMLDivElement>(null), topo = useRef<HTMLDivElement>(null), area = useRef<HTMLDivElement>(null), saindo = useRef(false), ang = useRef(0), ocupada = useRef(false), sentido = useRef<0 | 1 | -1>(0);
  const [cabe, setCabe] = useState<{ a: number; b: number; duplo: boolean }>({ a: 5, b: 8, duplo: false }), pags = useMemo(() => paginar(v.m.assuntos, cabe.a, cabe.b), [v, cabe]), N = pags.length, pct = Math.round(v.m.progresso ?? 0);
  const [par, setPar] = useState({ topo: 0, baixo: 1 }), [vez, setVez] = useState(0), [apos] = useState(() => performance.now() + 1050);
  // quantas linhas cabem: a folha manda, não o contrário
  useLayoutEffect(() => {
    const medir = () => { const c = area.current; if (!c) return; const duplo = matchMedia("(min-width:900px)").matches, h = c.clientHeight, rosto = c.querySelector<HTMLElement>(".bb-rosto")?.offsetHeight ?? 210, b = Math.max(1, Math.floor((h - 76) / LINHA)), a = duplo ? b : Math.max(1, Math.floor((h - rosto - 58) / LINHA)); setCabe((x) => (x.a === a && x.b === b && x.duplo === duplo ? x : { a, b, duplo })); };
    medir(); const ro = new ResizeObserver(medir); ro.observe(area.current!); void document.fonts?.ready.then(medir); return () => ro.disconnect();
  }, []);
  const mostrar = useCallback((i: number) => { const k = Math.min(N - 1, Math.max(0, i)); ang.current = 0; sentido.current = 0; ocupada.current = false; setPar({ topo: k, baixo: Math.min(N - 1, k + 1) }); setVez(k); }, [N]);
  const alvoBusca = assunto ? Math.max(0, pags.findIndex((p) => p.some((a) => a.titulo === assunto))) : 0, posto = useRef(-1);
  useLayoutEffect(() => {
    const k = posto.current !== alvoBusca ? alvoBusca : vez; posto.current = alvoBusca; if (k >= N || k !== vez) mostrar(k);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só reposiciona quando a paginação muda
  }, [N, alvoBusca]);

  // ---------- virar a página ----------
  const girar = useCallback(() => { const e = topo.current; if (!e) return; const a = ang.current, s = Math.sin((-a * Math.PI) / 180); e.style.transform = a ? `rotateY(${a.toFixed(2)}deg) skewY(${(-s * 3.4).toFixed(2)}deg)` : ""; e.style.setProperty("--s", s.toFixed(3)); e.style.visibility = a < -174 ? "hidden" : ""; e.toggleAttribute("data-verso", a < -90); }, []);
  useLayoutEffect(girar, [par, girar]);
  const preparar = useCallback((d: 1 | -1, alvo: number) => { if (sentido.current === d) return; sentido.current = d; ang.current = d === 1 ? 0 : -180; flushSync(() => setPar(d === 1 ? { topo: vez, baixo: alvo } : { topo: alvo, baixo: vez })); girar(); }, [vez, girar]);
  const terminar = useCallback((d: 1 | -1, alvo: number, vai: boolean, dur: number) => { ocupada.current = true; const o = { a: ang.current }; gsap.to(o, { a: d === 1 ? (vai ? -180 : 0) : vai ? 0 : -180, duration: dur, ease: vai ? "power2.out" : "power2.inOut", onUpdate: () => { ang.current = o.a; girar(); }, onComplete: () => mostrar(vai ? alvo : vez) }); }, [vez, girar, mostrar]);
  const ir = useCallback((alvo: number) => { if (ocupada.current || alvo === vez || alvo < 0 || alvo >= N) return; if (calmo()) { mostrar(alvo); return; } const d = alvo > vez ? 1 : -1; sentido.current = 0; preparar(d, alvo); terminar(d, alvo, true, 0.72); }, [vez, N, mostrar, preparar, terminar]);
  const g = useRef<{ mover: (dx: number) => void; soltar: (dx: number, vx: number) => void }>({ mover: () => {}, soltar: () => {} });
  useEffect(() => {
    g.current = {
      mover: (dx) => { if (ocupada.current || calmo()) return; const d = dx < 0 ? 1 : -1, alvo = vez + d; if (alvo < 0 || alvo >= N) { if (!sentido.current && topo.current) { ang.current = d === 1 ? Math.max(-9, dx * 0.05) : 0; girar(); } return; } preparar(d, alvo); const k = Math.min(1, Math.abs(dx) / (area.current!.clientWidth * 0.9)); ang.current = d === 1 ? -180 * k : -180 + 180 * k; girar(); },
      soltar: (dx, vx) => { if (ocupada.current) return; if (!sentido.current) { const o = { a: ang.current }; gsap.to(o, { a: 0, duration: 0.3, onUpdate: () => { ang.current = o.a; girar(); } }); if (calmo() && Math.abs(dx) > 40) ir(vez + (dx < 0 ? 1 : -1)); return; } terminar(sentido.current, vez + sentido.current, Math.abs(dx) > area.current!.clientWidth * 0.22 || Math.abs(vx) > 0.5, 0.5); },
    };
  });
  useEffect(() => {
    const el = area.current!; let vai = false, andou = false, x0 = 0, y0 = 0, ux = 0, ut = 0, vx = 0;
    const baixo = (e: PointerEvent) => { if (e.button) return; vai = true; andou = false; x0 = ux = e.clientX; y0 = e.clientY; ut = performance.now(); vx = 0; };
    const move = (e: PointerEvent) => { if (!vai) return; const dx = e.clientX - x0; if (!andou) { if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(e.clientY - y0)) return; andou = true; try { el.setPointerCapture(e.pointerId); } catch { /* o gesto já acabou */ } } const n = performance.now(); if (n - ut > 8) { vx = (e.clientX - ux) / (n - ut); ux = e.clientX; ut = n; } g.current.mover(dx); };
    const fim = (e: PointerEvent) => { if (!vai) return; vai = false; if (andou) { g.current.soltar(e.type === "pointercancel" ? 0 : e.clientX - x0, e.type === "pointercancel" ? 0 : vx); setTimeout(() => { andou = false; }, 60); } }, clique = (e: MouseEvent) => { if (andou) { e.preventDefault(); e.stopPropagation(); } };
    el.addEventListener("pointerdown", baixo); el.addEventListener("pointermove", move); addEventListener("pointerup", fim); el.addEventListener("pointercancel", fim); el.addEventListener("click", clique, true);
    return () => { el.removeEventListener("pointerdown", baixo); el.removeEventListener("pointermove", move); removeEventListener("pointerup", fim); el.removeEventListener("pointercancel", fim); el.removeEventListener("click", clique, true); };
  }, []);

  // ---------- sair da estante e abrir ----------
  /** da folha da direita (onde a capa fecha) até o retângulo da capa na estante */
  const encaixe = useCallback((r: DOMRect) => { const c = capa.current!, l = livro.current!, b = { x: l.offsetLeft + c.offsetLeft, y: l.offsetTop + c.offsetTop, w: c.offsetWidth, h: c.offsetHeight }; return { x: r.left - b.x, y: r.top - b.y, scaleX: r.width / b.w, scaleY: r.height / b.h, transformOrigin: `${c.offsetLeft}px ${c.offsetTop}px` }; }, []);
  useLayoutEffect(() => {
    const el = raiz.current!, foco = document.activeElement as HTMLElement | null, solta = lockScroll(), fora = [...document.body.children].filter((x): x is HTMLElement => x instanceof HTMLElement && x !== el && !x.inert); fora.forEach((x) => { x.inert = true; }); el.focus({ preventScroll: true });
    const ctx = gsap.context(() => {
      if (calmo()) { gsap.set(capa.current, { rotationY: -180 }); gsap.from(el, { opacity: 0, duration: 0.2 }); return; }
      const t = gsap.timeline(); t.from(".bb-veu", { opacity: 0, duration: 0.45, ease: "none" }, 0);
      if (de) t.from(livro.current, { ...encaixe(de), duration: 0.72, ease: "power3.inOut" }, 0).fromTo(livro.current, { rotationY: 0, rotationX: 0 }, { keyframes: [{ rotationY: -16, rotationX: 7, duration: 0.34, ease: "sine.out" }, { rotationY: 0, rotationX: 0, duration: 0.5, ease: "sine.inOut" }] }, 0); else t.from(livro.current, { y: 60, scale: 0.9, opacity: 0, duration: 0.5, ease: "power3.out" }, 0);
      t.fromTo(capa.current, { rotationY: 0 }, { rotationY: -180, duration: 1.0, ease: "power2.inOut" }, de ? 0.42 : 0.25).from(".bb-pe,.bb-x,.bb-abas", { opacity: 0, duration: 0.3 }, ">-.3").from(".bb-pag[data-topo] :is(.bb-rosto>:not(.bb-pop),.bb-sum li)", { opacity: 0, y: 10, duration: 0.4, stagger: 0.028, ease: "power2.out", clearProps: "opacity,transform" }, ">-.55");
    }, el);
    return () => { ctx.revert(); fora.forEach((x) => { x.inert = false; }); solta(); foco?.focus({ preventScroll: true }); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a abertura acontece uma vez
  }, []);
  const fechar = useCallback(() => {
    if (saindo.current) return; saindo.current = true; if (calmo()) { gsap.to(raiz.current, { opacity: 0, duration: 0.15, onComplete: aoFechar }); return; }
    const t = gsap.timeline({ onComplete: aoFechar }); t.to(".bb-pe,.bb-x,.bb-abas", { opacity: 0, duration: 0.15, overwrite: true }, 0).to(".bb-obj", { rotationX: -88, yPercent: 30, scale: 0.6, duration: 0.24, ease: "power2.in", overwrite: true }, 0).to(".bb-pop-som", { opacity: 0, duration: 0.2 }, 0).to(capa.current, { rotationY: 0, duration: 0.6, ease: "power2.inOut", overwrite: true }, 0);
    if (de) t.to(livro.current, { ...encaixe(de), duration: 0.6, ease: "power3.inOut", overwrite: true }, 0.34); else t.to(livro.current, { y: 40, opacity: 0, duration: 0.3, overwrite: true }, 0.4); t.to(".bb-veu", { opacity: 0, duration: 0.36, ease: "none", overwrite: true }, 0.5);
  }, [aoFechar, de, encaixe]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); fechar(); } else if (e.key === "ArrowRight") ir(vez + 1); else if (e.key === "ArrowLeft") ir(vez - 1); else if (e.key === "Tab") { const f = [...raiz.current!.querySelectorAll<HTMLElement>("button:not(:disabled)")].filter((x) => !x.closest("[inert]") && x.offsetParent !== null), a = f[0], z = f[f.length - 1]; if (!a || !z) return; if (e.shiftKey && (document.activeElement === a || document.activeElement === raiz.current)) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } } };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, [fechar, ir, vez]);

  const rosto = (
    <header className="bb-rosto">
      <Popup objeto={v.objeto} apos={apos} /><h2 style={{ "--mp": Math.max(8, ...v.m.nome.split(" ").map((w) => w.length)) } as React.CSSProperties}>{v.m.nome}</h2>
      <p>{plural(v.m.assuntos.length, "assunto", "assuntos")}, {plural(v.m.aulas, "aula", "aulas")}{v.m.minutos > 0 && `, ${formatarDuracao(v.m.minutos)}`}</p>
      {v.m.progresso !== null && <div className="bb-lido" data-zero={pct ? undefined : ""}><span role="progressbar" aria-label="Concluído" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${pct}%` }} /></span>{pct ? `${pct}% concluído` : "Ainda não começou"}</div>}
    </header>
  );
  const inicio = pags.map((_, i) => (i ? cabe.a + (i - 1) * cabe.b : 0));
  const folha = (i: number) => (
    <>
      {!i && !cabe.duplo ? rosto : <p className="bb-cab">{cabe.duplo ? "Sumário" : v.m.nome}</p>}
      <ol className="bb-sum" start={(inicio[i] ?? 0) + 1}>{(pags[i] ?? []).map((a, k) => <Linha key={a.titulo} materia={v.m.slug} a={a} n={(inicio[i] ?? 0) + k + 1} marcada={a.titulo === assunto} />)}</ol>
      {!v.m.assuntos.length && <p className="bb-nada">As aulas desta matéria ainda não foram publicadas.</p>}
      {N > 1 && <i className="bb-num" aria-hidden>{i + 1}</i>}
    </>
  );
  return createPortal(
    <div ref={raiz} className="bb-aberto" role="dialog" aria-modal="true" aria-label={v.m.nome} tabIndex={-1} data-testid="livro-aberto">
      <div className="bb-veu" onClick={fechar} />
      <button type="button" className="bb-x" onClick={fechar} aria-label="Fechar o livro"><X aria-hidden /></button>
      <div ref={livro} className="bb-obra" data-couro={v.couro}>
        <div className="bb-tabua" data-couro={v.couro} aria-hidden="true" /><div className="bb-miolo" aria-hidden="true" />
        {N > 1 && N <= 12 && <div className="bb-abas" role="group" aria-label="Páginas do sumário">{pags.map((_, i) => <button key={i} type="button" aria-label={`Página ${i + 1}`} aria-pressed={i === vez} onClick={() => ir(i)}>{i + 1}</button>)}</div>}
        <div ref={area} className="bb-folhas">
          <div className="bb-pag" inert aria-hidden="true">{folha(par.baixo)}</div>
          <div ref={topo} className="bb-pag" data-topo="">{folha(par.topo)}</div>
        </div>
        <div ref={capa} className="bb-porta">
          <div className="bb-porta-f"><Capa v={v} /></div>
          <div className="bb-porta-v">{cabe.duplo && rosto}</div>
        </div>
      </div>
      {N > 1 && <nav className="bb-pe" aria-label="Folhear"><button type="button" onClick={() => ir(vez - 1)} disabled={!vez} aria-label="Página anterior"><ChevronLeft aria-hidden /></button><span aria-live="polite">Página {vez + 1} de {N}</span><button type="button" onClick={() => ir(vez + 1)} disabled={vez === N - 1} aria-label="Próxima página"><ChevronRight aria-hidden /></button></nav>}
    </div>,
    document.body,
  );
}
