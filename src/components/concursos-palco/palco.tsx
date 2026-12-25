"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Bookmark, ExternalLink, ListFilter, Play, ScanSearch } from "lucide-react";
import "@fontsource-variable/archivo/wdth.css";
import "./palco.css";
import type { Contest } from "@/server/services/gamification";
import { ASSETS_3D, toItems, type Item3D } from "@/components/concursos-3d/items";
import { FundoArte } from "@/components/fundo/fundo-arte";
import { PayBox } from "@/app/(app)/plano/pay";
import { OFFERS, installmentOf } from "@/domain/plans/offers";
import { gsap } from "@/motion/gsap";
import { montarCarrossel, type Carrossel } from "./carrossel";
import { Rolo } from "./rolo";
import { Viva } from "./viva";

const PARC = installmentOf("vitalicio");
const PRECO_TXT = `${PARC ? `Em até ${PARC.count}x de ${PARC.value} ou ` : ""}${OFFERS.vitalicio.price} à vista · acesso para sempre`;
const VAZIO: string[] = [];
const FILTROS = [["todos", "Todos"], ["abertas", "Abertos"], ["previsto", "Previstos"]] as const;
const dias = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);
const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

type Toggle = (key: string, on: boolean) => Promise<{ ok: boolean }>;
type Abrir = (id: string) => Promise<{ ok: true; destino: string } | { ok: false; error: string }>;
interface Props { mp?: { publicKey: string; email: string | null; refCupom?: string | null } | null; semCatalogo?: string[]; travados?: string[]; contests: Contest[]; today: string; favorites?: string[]; toggleFavorite?: Toggle; abrirConcurso?: Abrir }

/** O salário em corpo de título: o valor inteiro domina, a moeda e os centavos acompanham no alto, como em etiqueta de preço. */
function Salario({ v }: { v: string }) {
  const m = /^R\$\s*([\d.]+)(,\d{2})?$/.exec(v);
  if (!m) return <p className="patio-sal" data-texto=""><Rolo>{v}</Rolo></p>;
  return <p className="patio-sal" style={{ "--n": m[1]!.length } as React.CSSProperties}><span className="patio-sr">{v}</span><span aria-hidden><sup>R$</sup><Rolo>{m[1]!}</Rolo><sup>{m[2] ?? ""}</sup></span></p>;
}

/** A régua do prazo: da abertura ao fim das inscrições, com hoje marcado. Nos previstos, as etapas que o cadastro confirma. */
function Prazo({ it, hoje }: { it: Item3D; hoje: string }) {
  if (it.st === "previsto") {
    const etapas = [["Autorizado", /autorizad/i.test(it.etapa)], ["Banca definida", it.banca !== "A definir"], ["Edital publicado", false]] as const;
    return (
      <div className="patio-prazo">
        <p className="patio-prazo-t"><b>Ainda não é edital</b><span>Etapas confirmadas até agora</span></p>
        <ol className="patio-etapas">{etapas.map(([nome, ok]) => <li key={nome} data-ok={ok ? "" : undefined}><i aria-hidden />{nome}<span className="patio-sr">{ok ? ": sim" : ": ainda não"}</span></li>)}</ol>
      </div>
    );
  }
  if (!it.fim) return <div className="patio-prazo"><p className="patio-prazo-t"><b>Prazo a definir</b><span>O cadastro ainda não traz a data final</span></p></div>;
  const falta = dias(hoje, it.fim), total = it.ini ? Math.max(1, dias(it.ini, it.fim)) : null, p = total ? Math.max(0, Math.min(1, 1 - falta / total)) : null;
  return (
    <div className="patio-prazo" data-urgente={falta >= 0 && falta <= 5 ? "" : undefined}>
      <p className="patio-prazo-t"><b>{falta < 0 ? "Inscrições encerradas" : falta === 0 ? "Termina hoje" : <><Rolo>{String(falta)}</Rolo> {falta === 1 ? "dia" : "dias"} para se inscrever</>}</b></p>
      {p !== null && it.ini ? (
        <>
          <div className="patio-regua" data-p={p} role="img" aria-label={`Inscrições de ${dm(it.ini)} a ${dm(it.fim)}, hoje marcado`}><i style={{ transform: `scaleX(${p})` }} /><b style={{ left: `${p * 100}%` }}><span>Hoje</span></b></div>
          <p className="patio-regua-d"><span>{dm(it.ini)}</span><span>{dm(it.fim)}</span></p>
        </>
      ) : <p className="patio-regua-d"><span>Até {dm(it.fim)}</span></p>}
    </div>
  );
}

/**
 * Concursos: as placas das corporações giram sobre uma plataforma de laca (arrasto com inércia, inclinação ao ponteiro) e o dossiê do edital
 * escolhido fica logo abaixo. Todos os dados vêm do catálogo; o que falta aparece como "Não informado".
 */
export function ConcursosPalco({ contests, today, favorites = VAZIO, toggleFavorite, abrirConcurso, travados = VAZIO, semCatalogo = VAZIO, mp = null }: Props) {
  const router = useRouter();
  const itens = useMemo(() => toItems(contests), [contests]);
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number][0]>("todos");
  const lista = useMemo(() => itens.filter((i) => filtro === "todos" || i.st === filtro), [itens, filtro]);
  const [idx, setIdx] = useState(0);
  const [salvos, setSalvos] = useState(() => new Set(favorites));
  const [abrindo, setAbrindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [pagar, setPagar] = useState(false);
  const palco = useRef<HTMLDivElement>(null), giro = useRef<Carrossel | null>(null), dossie = useRef<HTMLElement>(null), raiz = useRef<HTMLDivElement>(null), tira = useRef<HTMLDivElement>(null);
  const nAb = itens.filter((i) => i.st === "abertas").length, nPr = itens.length - nAb;
  const chave = lista.map((i) => i.id).join("|");
  const it = lista[Math.min(idx, lista.length - 1)];

  useEffect(() => {
    const el = palco.current; if (!el || !chave) return;
    const c = montarCarrossel(el, { inicial: 0, aoMudar: (i) => { setIdx(i); setErro(null); }, aoAbrir: () => dossie.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }) });
    giro.current = c; return () => { c.off(); giro.current = null; };
  }, [chave]);

  // o distintivo escolhido fica sempre à vista na tira (sem mexer na rolagem da página)
  useEffect(() => { const t = tira.current, b = t?.querySelector<HTMLElement>('[aria-pressed="true"]'); if (t && b) t.scrollTo({ left: b.offsetLeft - t.clientWidth / 2 + b.offsetWidth / 2, behavior: "smooth" }); }, [idx, chave]);

  // ao descer, o palco recua e o dossiê assume
  useEffect(() => {
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      if (!palco.current || !dossie.current) return;
      gsap.fromTo(".patio-cena", { scale: 1, opacity: 1 }, { scale: 0.88, opacity: 0.3, ease: "none", immediateRender: false, scrollTrigger: { trigger: dossie.current, start: "top 62%", end: "top 8%", scrub: 0.3 } });
      gsap.from(dossie.current.querySelectorAll("[data-sobe]"), { y: 30, opacity: 0, duration: 0.7, stagger: 0.09, ease: "power3.out", clearProps: "transform,opacity", scrollTrigger: { trigger: dossie.current, start: "top 84%", once: true } });
    }, raiz);
    return () => mm.revert();
  }, []);

  // o ponto vermelho do cargo desce com a rolagem pela margem, entra na régua e corre até hoje, pintando o prazo atrás dele
  const viajante = useRef<HTMLElement>(null), idAtual = it?.id;
  useEffect(() => {
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const r = raiz.current, v = viajante.current, regua = r?.querySelector<HTMLElement>(".patio-regua"), ini = r?.querySelector<HTMLElement>(".patio-legenda .patio-ponto"); if (!r || !v || !regua || !ini) return;
      const tinta = regua.querySelector("i"), hoje = regua.querySelector("b"), p = Number(regua.dataset.p);
      const em = (el: HTMLElement, fx = 0.5) => { const o = v.offsetParent as HTMLElement, a = el.getBoundingClientRect(), b = o.getBoundingClientRect(), z = b.width / o.offsetWidth || 1; return { x: (a.left + a.width * fx - b.left) / z, y: (a.top + a.height / 2 - b.top) / z }; };
      const A = () => em(ini), B = () => em(regua, 0), C = () => em(regua, p), beira = () => em(r, 0).x - 7;
      gsap.set(hoje, { scale: 0 });
      const tl = gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: ini, start: "top 58%", endTrigger: regua, end: "center 62%", scrub: 0.35, invalidateOnRefresh: true, onToggle: (t) => { ini.style.opacity = t.progress > 0 ? "0" : ""; }, onUpdate: (t) => { ini.style.opacity = t.progress > 0.002 ? "0" : ""; } } });
      tl.set(v, { opacity: 1 }, 0.001)
        .fromTo(v, { x: () => A().x, y: () => A().y }, { x: beira, y: () => A().y + 26, duration: 0.2, ease: "power1.in" }, 0)
        .to(v, { y: () => B().y - 40, scaleY: 2.6, scaleX: 0.7, duration: 0.42 }, 0.2)
        .to(v, { x: () => B().x, y: () => B().y, scaleY: 1, scaleX: 1, duration: 0.08, ease: "power1.out" }, 0.62)
        .fromTo(tinta, { scaleX: 0 }, { scaleX: p, duration: 0.26, ease: "power1.out" }, 0.7).to(v, { x: () => C().x, duration: 0.26, ease: "power1.out" }, 0.7)
        .to(hoje, { scale: 1, duration: 0.04 }, 0.96).set(v, { opacity: 0 }, 1);
      return () => { ini.style.opacity = ""; };
    });
    return () => mm.revert();
  }, [idAtual]);

  if (!it) {
    return (
      <div className="patio"><header className="patio-topo"><h1>Concursos</h1></header>
        <div className="patio-nada"><p>Nenhum edital aberto ou previsto agora.</p><Link href="/concursos/lista" className="patio-bt patio-bt-c">Ver todos os concursos</Link></div>
      </div>
    );
  }
  const travado = travados.includes(it.id), sem = semCatalogo.includes(it.id), aberto = it.st === "abertas", salvo = salvos.has(it.id);
  const cert = it.cert === "Expectativa" ? "Estimativa" : it.cert;
  const estudar = async () => {
    if (travado) return setPagar(true);
    setAbrindo(true); setErro(null);
    const r = await abrirConcurso?.(it.id).catch(() => null);
    if (r?.ok) { router.push(r.destino); setTimeout(() => setAbrindo(false), 4000); return; }
    setAbrindo(false); setErro(r && !r.ok ? r.error : "Indisponível agora. Tente de novo em instantes.");
  };
  const raio = () => (travado ? setPagar(true) : router.push(`/analise-concurso/${it.id}?voltar=%2Fconcursos`));
  const salvar = () => { const on = !salvo; setSalvos((s) => { const n = new Set(s); if (on) n.add(it.id); else n.delete(it.id); return n; }); void toggleFavorite?.(it.id, on); };
  const dados: [string, string][] = [["Órgão", it.sigla], ...(it.cargos.length > 1 ? [["Cargos", it.cargos.join(" · ")] as [string, string]] : []), ["Estado", it.uf], ["Inscrições", it.insc], ["Situação", aberto ? "Inscrições abertas" : it.etapa]];

  return (
    <div ref={raiz} className="patio" data-testid="concursos-palco">
      <FundoArte arte="patio" centro=".patio-chao" />
      <i ref={viajante} className="patio-viajante" aria-hidden />
      <header className="patio-topo">
        <h1><Viva texto="Concursos" de={-34} /></h1>
        <Link href="/concursos/lista" aria-label="Lista e filtros"><ListFilter aria-hidden /> <b>Lista<span> e filtros</span></b></Link>
      </header>
      {nAb > 0 && nPr > 0 && (
        <div className="patio-filtro" role="group" aria-label="Situação dos editais">
          {FILTROS.map(([v, nome]) => <button key={v} type="button" aria-pressed={filtro === v} onClick={() => { setIdx(0); setFiltro(v); }}>{nome} <span>{v === "todos" ? itens.length : v === "abertas" ? nAb : nPr}</span></button>)}
        </div>
      )}

      <section className="patio-cena" aria-roledescription="carrossel" aria-label="Editais" onKeyDown={(e) => { if (e.key === "ArrowRight") { e.preventDefault(); giro.current?.passo(1); } if (e.key === "ArrowLeft") { e.preventDefault(); giro.current?.passo(-1); } }}>
        <div ref={palco} className="patio-palco" key={chave}>
          <span className="patio-chao" aria-hidden />
          {/* eslint-disable-next-line @next/next/no-img-element -- o trilho em que as placas correm, na mesma câmera e no mesmo raio do giro */}
          <img className="patio-trilho" src="/fundos/trilho.webp" alt="" width={2550} height={840} decoding="async" draggable={false} fetchPriority="high" />
          {lista.map((x, i) => (
            <button key={x.id} type="button" data-placa="" className="patio-placa" tabIndex={i === idx ? 0 : -1} aria-hidden={i === idx ? undefined : true} aria-label={`${x.sigla}, ${x.cargo}. Ver o dossiê do edital`}>
              {ASSETS_3D.card[x.org] ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element -- arte oficial da corporação, já em WebP no tamanho de uso */}
                  <img src={ASSETS_3D.card[x.org]} alt="" width={1000} height={630} decoding="async" draggable={false} loading={i < 3 || i > lista.length - 3 ? "eager" : "lazy"} />
                  {/* eslint-disable-next-line @next/next/no-img-element -- reflexo da placa na plataforma */}
                  <img className="patio-reflexo" src={ASSETS_3D.card[x.org]} alt="" width={1000} height={630} decoding="async" draggable={false} loading="lazy" />
                </>
              ) : <span className="patio-placa-s">{x.sigla}</span>}
              <i className="patio-brilho" /><i className="patio-sombra" />
            </button>
          ))}
        </div>
      </section>

      <div className="patio-legenda">
        <h2 aria-live="polite"><Viva texto={it.cargos[0] ?? it.cargo} /></h2>
        <p key={it.id}>{it.orgNome}, {it.uf}. <b data-aberto={aberto ? "" : undefined}>{aberto ? "Inscrições abertas" : /^previst/i.test(it.etapa) ? "Previsto" : `Previsto, ${it.etapa.toLowerCase()}`}</b></p>
      </div>

      <div className="patio-troca">
        <button type="button" onClick={() => giro.current?.passo(-1)} aria-label="Edital anterior"><ArrowLeft aria-hidden /></button>
        <div ref={tira} className="patio-tira" role="group" aria-label="Escolher corporação">
          {lista.map((x, i) => (
            <button key={x.id} type="button" aria-pressed={i === idx} onClick={() => giro.current?.ir(i)} aria-label={`${x.sigla}, ${x.cargoCurto}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- brasão oficial */}
              {ASSETS_3D.logo[x.org] ? <img src={ASSETS_3D.logo[x.org]} alt="" width={256} height={256} decoding="async" draggable={false} /> : <b>{x.sigla.slice(0, 3)}</b>}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => giro.current?.passo(1)} aria-label="Próximo edital"><ArrowRight aria-hidden /></button>
      </div>

      <div className="patio-acoes">
        <button type="button" className="patio-bt" disabled={sem || abrindo} onClick={() => void estudar()} data-testid="concurso-estudar"><Play aria-hidden /> {abrindo ? "Abrindo…" : travado && !sem ? "Assinar agora" : "Estudar agora"}</button>
        <button type="button" className="patio-bt patio-bt-c" disabled={sem} onClick={raio} data-testid="concurso-raiox"><ScanSearch aria-hidden /> Raio-X</button>
      </div>
      {(sem || travado || erro) && <p className="patio-obs" role={erro ? "alert" : undefined}>{erro ?? (sem ? "Este concurso ainda não está catalogado. Estudo e Raio-X chegam em breve." : PRECO_TXT)}</p>}

      <section ref={dossie} className="patio-dossie" aria-label="Dossiê do edital">
        <div className="patio-laca" data-sobe="">
          <p>{aberto ? "Remuneração" : "Remuneração estimada"}{it.sal !== "Não informado" && <small>{cert}</small>}</p>
          <Salario v={it.sal} />
          <dl>
            <div><dt>{aberto ? "Vagas" : "Vagas previstas"}</dt><dd><Rolo>{it.vagas}</Rolo></dd></div>
            <div><dt>Escolaridade</dt><dd>{it.edu}</dd></div>
            <div><dt>Banca</dt><dd>{it.banca}</dd></div>
          </dl>
        </div>

        <div><Prazo it={it} hoje={today} /></div>

        <div className="patio-papel" data-sobe="">
          <h3>O edital</h3>
          <dl key={it.id}>{dados.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          <div className="patio-papel-pe">
            <button type="button" className="patio-bt patio-bt-c" aria-pressed={salvo} onClick={salvar} data-testid="concurso-salvar"><Bookmark aria-hidden fill={salvo ? "currentColor" : "none"} /> {salvo ? "Edital salvo" : "Salvar edital"}</button>
            {it.url ? <a className="patio-bt patio-bt-c" href={it.url} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden /> Edital oficial</a> : <span className="patio-sem">Edital oficial indisponível</span>}
          </div>
          <p className="patio-nota">Dados do catálogo Aprovum. Confira sempre no edital oficial.</p>
        </div>
      </section>

      {pagar && createPortal(
        <div className="plano-fundo" role="dialog" aria-modal="true" aria-label={`Assinar ${OFFERS.vitalicio.label}`} onClick={(e) => e.target === e.currentTarget && setPagar(false)}>
          <div className={`plano-caixa plano-caixa-pg${mp ? " ck-caixa" : ""}`}>
            {mp ? (
              <PayBox offer="vitalicio" publicKey={mp.publicKey} email={mp.email} refCupom={mp.refCupom ?? null} onClose={() => setPagar(false)} onPaid={() => { setPagar(false); router.refresh(); }} />
            ) : (
              <>
                <p className="plano-k">ASSINAR AGORA</p>
                <p className="plano-s">{PRECO_TXT}</p>
                <button type="button" className="plano-b" onClick={() => router.push("/plano")}>Ver plano</button>
                <button type="button" className="plano-c" onClick={() => setPagar(false)}>Voltar</button>
              </>
            )}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
