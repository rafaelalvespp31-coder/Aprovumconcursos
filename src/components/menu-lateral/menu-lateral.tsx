"use client";
/* eslint-disable @next/next/no-img-element -- objetos 3D próprios e logo oficial, já no tamanho de uso */

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode, type RefObject } from "react";
import { Bell, ChevronLeft, ChevronRight, UserRound } from "lucide-react";
import "@fontsource-variable/mona-sans/wdth.css";
import "./menu-lateral.css";
import type { ShellSummary } from "@/server/queries";
import { gsap } from "@/motion/gsap";
import { montarMorfo, type Morfo } from "./morfo";
import { SubjectsSubmenu } from "@/components/pastel/subjects-submenu";
import { TemaToggle } from "@/components/tema/tema-toggle";
import type { MenuItem } from "@/components/pastel/menu-tatico";

/** A ordem da lista é a ordem dos objetos na estante. Evolução reúne Desempenho e Revisões. */
const ORDEM = ["painel", "trilhas", "novo", "quiz", "questoes", "evolucao", "concursos", "redacao", "depoimentos", "perfil"];
type Parede = "menu" | "estudos" | "evolucao" | "aula";
type Linha = { id: string; label: string; desc: string; href?: string; badge?: string };

interface Props { menuRef: RefObject<HTMLDialogElement | null>; items: MenuItem[]; summary: ShellSummary; basePath: string; path: string; activeId: string | null }

const calmo = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const CHEIA = "'wdth' 112, 'wght' 800", FINA = "'wdth' 100, 'wght' 470", CORPO = 54;
/** Altura a mais da linha em foco (--h1 no CSS). */
const SALTO = 28;

/**
 * Menu lateral do celular, em morph: o botão do cabeçalho cresce até virar a sala, as barrinhas viram o X, o ponto e os nomes, e o objeto da
 * estante se transforma no da área seguinte. Os nomes são a peça principal: a letra abre (largura e peso) sob o dedo, como numa lente. Deslizar
 * e soltar abre; tocar também. Nas matérias, na evolução e nas aulas, o nome tocado vira o título da tela.
 */
export function MenuLateral({ menuRef, items, summary, basePath, path, activeId }: Props) {
  const isAula = path.includes("/aula"), n = summary.counts.dueReviews, inicial = (summary.name?.trim()[0] ?? "").toUpperCase();
  const acha = useCallback((id: string) => items.find((i) => i.id === id), [items]);
  const linhas = useMemo<Linha[]>(() => ORDEM.flatMap((id): Linha[] => {
    if (id === "evolucao") return acha("desempenho") || acha("revisoes") ? [{ id, label: "Evolução", desc: n ? `${n} ${n === 1 ? "revisão pendente" : "revisões pendentes"}` : "Desempenho e revisões" }] : [];
    const s = acha(id); return s && !s.hidden ? [{ id, label: s.label, desc: s.desc, href: s.href, badge: s.badge }] : [];
  }), [acha, n]);
  const daPagina = Math.max(0, linhas.findIndex((l) => l.id === (activeId === "desempenho" || activeId === "revisoes" ? "evolucao" : activeId)));

  const [aberto, setAberto] = useState(false), [parede, setParede] = useState<Parede>("menu"), [foco, setFoco] = useState(daPagina);
  const lista = useRef<HTMLUListElement>(null), tela = useRef<HTMLCanvasElement>(null), morfo = useRef<Morfo | null>(null), pos = useRef({ p: daPagina }), larguras = useRef<number[]>([]), focoRef = useRef(daPagina);
  const ids = linhas.map((l) => l.id).join(" ");
  useEffect(() => { if (tela.current) morfo.current = montarMorfo(tela.current, ids.split(" ")); }, [ids]);

  /** Uma posição só (fração de linha) comanda o peso das letras, o ponto vermelho e a forma do objeto. */
  const pinta = useCallback(() => {
    const l = lista.current, q = pos.current.p; if (!l) return;
    l.querySelectorAll<HTMLElement>("[data-l]").forEach((r, i) => r.style.setProperty("--f", Math.max(0, 1 - Math.abs(i - q)).toFixed(3))); l.style.setProperty("--p", q.toFixed(3)); morfo.current?.pinta(q);
    const w = larguras.current, k = Math.floor(q); if (w.length) l.style.setProperty("--w", `${(w[k]! + ((w[k + 1] ?? w[k]!) - w[k]!) * (q - k)).toFixed(1)}px`);
  }, []);
  const lente = useCallback((alvo: number, dedo = false) => {
    const q = Math.max(0, Math.min(linhas.length - 1, alvo)), i = Math.round(q); if (i !== focoRef.current) { focoRef.current = i; setFoco(i); }
    if (calmo()) { pos.current.p = q; pinta(); return; }
    gsap.to(pos.current, { p: q, duration: dedo ? 0.14 : Math.min(1.1, 0.42 + Math.abs(q - pos.current.p) * 0.13), ease: dedo ? "power1.out" : "power2.inOut", overwrite: true, onUpdate: pinta });
  }, [linhas.length, pinta]);

  /** Corpo de cada nome em foco: 54 px, ou o maior que cabe na linha (Redação Elite, Depoimentos). */
  const mede = useCallback(() => {
    const l = lista.current; if (!l?.clientWidth) return; const prova = document.createElement("span"); prova.className = "ml-prova"; prova.style.fontVariationSettings = CHEIA; l.appendChild(prova); const w: number[] = [];
    l.querySelectorAll<HTMLElement>("[data-l]").forEach((r) => { const n = r.querySelector<HTMLElement>(".ml-nome"), ao_lado = (r.querySelector<HTMLElement>("[data-extra]")?.offsetWidth ?? 0) + (n?.querySelector("sup") ? 46 : 0) + (r.querySelector("[data-ir] > svg") ? 28 : 0); prova.textContent = n?.firstChild?.textContent ?? ""; const corpo = Math.min(CORPO, Math.floor(((l.clientWidth - 52 - ao_lado) / Math.max(1, prova.offsetWidth)) * 100)); r.style.setProperty("--g", `${corpo}px`); w.push(Math.round((prova.offsetWidth * corpo) / 100 + 46 + (n?.querySelector("sup") ? 46 : 0) + (r.querySelector("[data-ir] > svg") ? 26 : 0))); });
    larguras.current = w; l.style.setProperty("--w", `${w[Math.round(pos.current.p)] ?? 0}px`);
    prova.remove(); l.dataset.rola = l.scrollHeight > l.clientHeight + 2 ? "1" : "0";
  }, []);

  // o diálogo é aberto pelos cabeçalhos com showModal(): observa o atributo para começar sempre do lugar certo
  useEffect(() => {
    const d = menuRef.current; if (!d) return;
    const ve = () => { const a = d.open; setAberto(a); if (a) { setParede(isAula ? "aula" : "menu"); } };
    const mo = new MutationObserver(ve); mo.observe(d, { attributes: true, attributeFilter: ["open"] }); return () => mo.disconnect();
  }, [menuRef, isAula]);
  useEffect(() => {
    if (!aberto) return; const l = lista.current, vizinho = daPagina ? daPagina - 1 : 1;
    mede(); morfo.current?.carrega(daPagina); void document.fonts.load(`800 54px "Mona Sans Variable"`).then(mede, () => undefined);
    // a peça da página nasce da vizinha; a barrinha do meio encolhe no ponto e desce até o nome
    pos.current.p = calmo() ? daPagina : vizinho; pinta(); pos.current.p = daPagina; if (larguras.current.length) l?.style.setProperty("--w", `${larguras.current[daPagina]}px`); const l0 = l?.querySelectorAll<HTMLElement>("[data-l]"); l0?.forEach((r, i) => r.style.setProperty("--f", i === daPagina ? "1" : "0")); l?.style.setProperty("--p", String(daPagina)); if (calmo()) return;
    const nasce = { p: vizinho }, tw = gsap.to(nasce, { p: daPagina, duration: 0.8, delay: 0.22, ease: "power2.inOut", onUpdate: () => { if (!gsap.isTweening(pos.current)) morfo.current?.pinta(nasce.p); } });
    const pt = l?.querySelector<HTMLElement>(".ml-ponto > i"), sala = menuRef.current?.getBoundingClientRect(); if (!pt || !sala || !l || isAula) return () => { tw.kill(); };
    const q = pt.getBoundingClientRect(), tp = gsap.fromTo(pt, { x: 35 - q.left - q.width / 2, y: 33 - q.top - q.height / 2, scaleX: 1.85, scaleY: 0.2 }, { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: 0.78, ease: "power3.inOut", clearProps: "transform" });
    return () => { tw.kill(); tp.kill(); gsap.set(pt, { clearProps: "transform" }); };
  }, [aberto, daPagina, pinta, mede, menuRef, isAula]);

  // a peça da página atual chega com a página parada; as passagens, só na primeira abertura
  useEffect(() => { if (!window.matchMedia("(max-width: 1023px)").matches) return; const t = setTimeout(() => { new Image().src = `/menu/estante/${ids.split(" ")[daPagina]}.webp`; }, 3000); return () => clearTimeout(t); }, [ids, daPagina]);

  const fechar = useCallback(() => {
    const d = menuRef.current; if (!d?.open || d.dataset.saindo) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return d.close();
    d.dataset.saindo = "1"; setTimeout(() => { delete d.dataset.saindo; d.close(); }, 340);
  }, [menuRef]);
  // ---- o nome tocado vira o título da outra tela, e o título volta a ser nome
  const voo = useRef<{ r: DOMRect; de: Parede } | null>(null);
  const nomeDe = (p: Parede) => menuRef.current?.querySelector<HTMLElement>(p === "aula" ? ".ml-aula > span" : `[data-l="${p === "estudos" ? "trilhas" : "evolucao"}"] .ml-nome`) ?? null;
  const tituloDe = (p: Parede) => menuRef.current?.querySelector<HTMLElement>(`[data-parede="${p}"] :is(h2 > span, .al-arvore-rotulo)`) ?? null;
  useLayoutEffect(() => {
    const v = voo.current; voo.current = null; if (!v || calmo()) return; const volta = parede === "menu", el = volta ? nomeDe(v.de) : tituloDe(parede), linha = nomeDe(volta ? v.de : parede)?.closest<HTMLElement>("li, .ml-aula"); if (!el) return;
    if (linha) linha.dataset.voa = volta ? "volta" : "vai"; const b = el.getBoundingClientRect(), z = b.width / (el.offsetWidth || 1) || 1;
    const tw = gsap.fromTo(el, { x: (v.r.left - b.left) / z, y: (v.r.top + v.r.height / 2 - b.top - b.height / 2) / z, scale: v.r.height / (b.height || 1), transformOrigin: "0 50%", fontVariationSettings: volta ? CHEIA : FINA }, { x: 0, y: 0, scale: 1, fontVariationSettings: volta ? FINA : CHEIA, duration: 0.62, ease: "power3.inOut", clearProps: "transform,transformOrigin,fontVariationSettings", onComplete: () => { if (linha) delete linha.dataset.voa; } });
    return () => { tw.kill(); gsap.set(el, { clearProps: "transform,transformOrigin,fontVariationSettings" }); if (linha) delete linha.dataset.voa; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só quando a tela muda
  }, [parede]);
  const vira = (p: Parede) => { const el = p === "menu" ? tituloDe(parede) : nomeDe(p); voo.current = el ? { r: el.getBoundingClientRect(), de: parede } : null; setParede(p); requestAnimationFrame(() => menuRef.current?.querySelector<HTMLElement>(`[data-parede="${p}"] [data-foco]`)?.focus({ preventScroll: true })); };
  const abre = (i: number) => lista.current?.querySelectorAll<HTMLElement>("[data-l] > [data-ir]")[i]?.click();

  // ---- dedo na lista: encosta, desliza e solta
  const g = useRef({ on: false, corre: false, x: 0, y: 0, i: 0, calou: false });
  const linhaEm = (y: number) => { const l = lista.current!, h0 = (l.scrollHeight - SALTO) / linhas.length; return (y - l.getBoundingClientRect().top + l.scrollTop - (h0 + SALTO) / 2) / h0; };
  const indice = (e: PointerEvent) => { const li = (e.target as HTMLElement).closest<HTMLElement>("[data-l]"); return li ? linhas.findIndex((l) => l.id === li.dataset.l) : -1; };
  const baixo = (e: PointerEvent) => { g.current.calou = false; if (e.button || (e.target as HTMLElement).closest("[data-extra]")) return; const i = indice(e); if (i < 0) return; g.current = { on: true, corre: false, x: e.clientX, y: e.clientY, i, calou: false }; lente(i); };
  const move = (e: PointerEvent) => {
    const d = g.current;
    if (!d.on) { if (e.pointerType === "mouse") { const i = indice(e); if (i >= 0 && i !== focoRef.current) lente(i); } return; }
    if (lista.current?.dataset.rola === "1") { if (Math.abs(e.clientY - d.y) > 9) cancela(); return; }
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (dx < -64 && Math.abs(dx) > Math.abs(dy) * 1.6) { d.on = false; return fechar(); }
    if (!d.corre) { if (Math.abs(dy) < 9) return; d.corre = true; lista.current!.setPointerCapture(e.pointerId); }
    lente(linhaEm(e.clientY), true);
  };
  // as linhas mudam de altura sob o dedo: quem decide o destino é a linha tocada, não o clique que o navegador monta depois
  const solta = (e: PointerEvent) => {
    const d = g.current; if (!d.on) return; d.on = false; d.calou = true;
    const r = lista.current!.getBoundingClientRect(), fora = d.corre && (e.clientY < r.top - 20 || e.clientY > r.bottom + 20 || e.clientX > r.right + 20), i = d.corre ? focoRef.current : d.i; lente(fora ? daPagina : i);
    setTimeout(() => { d.calou = false; if (!fora) abre(i); }, d.corre ? 150 : 110);
  };
  const cancela = () => { g.current.on = false; lente(daPagina); };
  const clique = (e: MouseEvent) => { if (g.current.calou) { e.preventDefault(); e.stopPropagation(); } };

  // ---- dedo na estante: a câmera acompanha na horizontal; tocar abre o que está no centro
  const s = useRef({ on: false, corre: false, x: 0, p: 0 });
  const eBaixo = (e: PointerEvent) => { if (e.button) return; s.current = { on: true, corre: false, x: e.clientX, p: pos.current.p }; };
  const eMove = (e: PointerEvent) => { const d = s.current; if (!d.on) return; const dx = e.clientX - d.x; if (!d.corre) { if (Math.abs(dx) < 7) return; d.corre = true; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } lente(d.p - dx / 132, true); };
  const eSolta = () => { const d = s.current; if (!d.on) return; d.on = false; if (d.corre) lente(focoRef.current); else abre(focoRef.current); };

  const teclas = (e: KeyboardEvent) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d || parede !== "menu") return; e.preventDefault(); lista.current?.querySelectorAll<HTMLElement>("[data-l] > [data-ir]")[Math.max(0, Math.min(linhas.length - 1, foco + d))]?.focus({ preventScroll: lista.current.dataset.rola !== "1" }); };
  const paredeProps = (p: Parede) => ({ "data-parede": p, "data-ativa": p === parede ? "" : undefined, inert: p !== parede });
  const volta = <button type="button" className="ml-volta" data-foco="" onClick={() => vira("menu")}><ChevronLeft aria-hidden />Menu</button>;
  const nome = (t: ReactNode, badge?: string) => <span className="ml-nome">{t}{badge && <sup>{badge}</sup>}</span>;
  const materias = summary.subjects.length, evol = ["desempenho", "revisoes"].flatMap((id) => acha(id) ?? []), sec = linhas[foco];

  return (
    <dialog ref={menuRef} aria-label="Menu" className="ml" data-testid="menu-lateral" onKeyDown={teclas} onCancel={(e) => { e.preventDefault(); if (parede !== "menu" && !isAula) vira("menu"); else fechar(); }}>
      {/* o vidro: miolo fosco, borda grossa que refrata a página e um reflexo que corre ao abrir. Ficam fora da sala porque o recorte dela esconderia a página do filtro */}
      <i className="ml-vidro" aria-hidden /><i className="ml-aro" aria-hidden /><i className="ml-reflexo" aria-hidden><i /></i>
      <div className="ml-sala">
        <div className="ml-topo cl">
          <button type="button" onClick={fechar} aria-label="Fechar menu" className="cl-btn ml-x"><i /><i /></button>
          <Link href={`${basePath}/painel`} onClick={fechar} aria-label="APROVUM, ir para o painel" className="cl-logo"><img className="logo-claro" src="/images/aprovum-logo-novo.png" alt="APROVUM Concursos" width={1000} height={542} /><img className="logo-escuro" src="/images/aprovum-logo-novo-claro.png" alt="" width={1000} height={542} /></Link>
          <span className="cl-esp" />
          <TemaToggle className="cl-tema" />
          <Link href={`${basePath}/revisoes`} onClick={fechar} aria-label={`Revisões pendentes: ${n}`} className="cl-btn"><Bell aria-hidden />{n > 0 && <span className="cl-selo" aria-hidden>{n > 99 ? "99+" : n}</span>}</Link>
          <Link href={`${basePath}/perfil`} onClick={fechar} aria-label="Meu perfil" className="cl-perfil">{inicial ? <span aria-hidden>{inicial}</span> : <UserRound aria-hidden />}</Link>
        </div>

        <div className="ml-paredes">
          <div className="ml-parede ml-principal" {...paredeProps("menu")}>
            <nav aria-label="Menu principal">
              {isAula && <button type="button" className="ml-aula" onClick={() => vira("aula")}><span>Aulas deste estudo</span><ChevronRight aria-hidden /></button>}
              <ul ref={lista} style={{ "--n": linhas.length + (isAula ? 1 : 0) } as CSSProperties} onPointerDown={baixo} onPointerMove={move} onPointerUp={solta} onPointerCancel={cancela} onPointerLeave={(e) => e.pointerType === "mouse" && !g.current.on && lente(daPagina)} onClickCapture={clique}>
                <b className="ml-lente" aria-hidden /><b className="ml-ponto" aria-hidden><i /></b>
                {linhas.map((l, i) => (
                  <li key={l.id} data-l={l.id} data-aqui={i === daPagina && activeId ? "" : undefined} style={{ "--i": i } as CSSProperties}>
                    {l.href
                      ? <Link href={l.href} data-ir="" draggable={false} aria-current={activeId === l.id ? "page" : undefined} onFocus={(e) => e.currentTarget.matches(":focus-visible") && lente(i)} onClick={fechar}>{nome(l.label, l.badge)}</Link>
                      : <button type="button" data-ir="" aria-current={i === daPagina && activeId ? "true" : undefined} onFocus={(e) => e.currentTarget.matches(":focus-visible") && lente(i)} onClick={() => vira("evolucao")}>{nome(l.label)}<ChevronRight aria-hidden /></button>}
                    {l.id === "trilhas" && materias > 0 && <button type="button" data-extra="" data-testid="estudos-toggle-movel" onClick={() => vira("estudos")} aria-label={`Mostrar matérias: ${materias}`}>{materias} {materias === 1 ? "matéria" : "matérias"}<ChevronRight aria-hidden /></button>}
                  </li>
                ))}
              </ul>
            </nav>
            <div className="ml-estante" aria-hidden onPointerDown={eBaixo} onPointerMove={eMove} onPointerUp={eSolta} onPointerCancel={() => { s.current.on = false; lente(focoRef.current); }}>
              <canvas ref={tela} />
              <p key={sec?.id}><span>{sec?.desc}</span><ChevronRight /></p>
            </div>
          </div>

          <div className="ml-parede ml-outra" {...paredeProps("estudos")}>
            {volta}<h2><span>Estudos</span></h2>
            <Link href={acha("trilhas")?.href ?? `${basePath}/trilhas`} onClick={fechar} className="ml-tudo">Abrir meus estudos<ChevronRight aria-hidden /></Link>
            <SubjectsSubmenu subjects={summary.subjects} base={basePath} path={path} variant="menu" onNavigate={fechar} />
          </div>
          <div className="ml-parede ml-outra" {...paredeProps("evolucao")}>
            {volta}<h2><span>Evolução</span></h2>
            <ul className="ml-duas">{evol.map((e) => <li key={e.id}><Link href={e.href} onClick={fechar} aria-current={activeId === e.id ? "page" : undefined}><b>{e.label}</b><span>{e.desc}</span><ChevronRight aria-hidden /></Link></li>)}</ul>
          </div>
          <div className="ml-parede ml-outra" {...paredeProps("aula")} onClick={(e) => { if ((e.target as HTMLElement).closest("a")) fechar(); }}>
            {isAula && <>{volta}<div id="aula-arvore-movel" className="ml-arvore" /></>}
          </div>
        </div>
      </div>
    </dialog>
  );
}
