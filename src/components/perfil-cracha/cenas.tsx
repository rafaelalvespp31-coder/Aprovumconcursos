"use client";
/* eslint-disable @next/next/no-img-element -- peças 3D próprias, já em WebP no tamanho de uso */

import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Check, Minus, Plus } from "lucide-react";
import { Rolo } from "@/components/concursos-palco/rolo";
import { Viva } from "@/components/concursos-palco/viva";
import { gsap } from "@/motion/gsap";
import { THEMES_PER_LEVEL, type Gamification } from "@/domain/progress/gamification";
import { plural } from "./tipos";

const semAviso = () => () => undefined;
const calmo = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Evolução ---------- */
export function Evolucao({ g, temas }: { g: Gamification; temas: number }) {
  const n = g.level.level, ini = Math.max(1, n - 1), niveis = Array.from({ length: 5 }, (_, i) => ini + i), pede = (x: number) => (x - 1) * THEMES_PER_LEVEL;
  const [aberto, setAberto] = useState(n + 1), falta = pede(aberto) - temas;
  const dia = useSyncExternalStore(semAviso, () => new Date().getDay(), () => null);
  const s = g.streak;
  return (
    <>
      <div className="pf-laca" data-bloco="" data-testid="perfil-nivel">
        <h3 aria-live="polite">{aberto > n ? <>{falta === 1 ? "Falta" : "Faltam"} <Rolo>{String(falta)}</Rolo> {falta === 1 ? "tema" : "temas"} para o nível <Rolo>{String(aberto)}</Rolo></> : aberto === n ? <>Você está no nível <Rolo>{String(n)}</Rolo></> : <>Nível <Rolo>{String(aberto)}</Rolo> conquistado</>}</h3>
        <ol className="pf-escada" aria-label="Níveis">
          {niveis.map((x, i) => (
            <li key={x}>
              <button type="button" aria-pressed={aberto === x} onClick={() => setAberto(x)} aria-label={`Nível ${x}, ${x < n ? "conquistado" : x === n ? "atual" : "a conquistar"}. Exige ${plural(pede(x), "tema vencido", "temas vencidos")}`} style={{ "--h": 0.36 + i * 0.16, "--p": x < n ? 1 : x === n ? Math.max(0.06, g.level.progress) : 0, "--i": i } as React.CSSProperties} data-feito={x < n ? "" : undefined} data-atual={x === n ? "" : undefined}>
                <span><i /></span><b>{x}</b>
              </button>
            </li>
          ))}
        </ol>
        <p>{plural(temas, "tema vencido", "temas vencidos")}. Cada nível pede mais {THEMES_PER_LEVEL}: todas as questões do tema, 75% de acerto e as essenciais corretas.</p>
      </div>

      <div className="pf-folha" id="sequencia" data-bloco="" data-testid="perfil-sequencia">
        <div className="pf-seq-t"><strong><Rolo>{String(s.current)}</Rolo></strong><h3>{s.current === 1 ? "dia seguido" : "dias seguidos"}<small>{s.studiedToday ? "Hoje já conta" : s.current > 0 ? "Estude hoje para manter" : "Estude hoje para começar"}</small></h3></div>
        <ol className="pf-semana" aria-label="Últimos 7 dias">
          {s.last7.map((ok, i) => <li key={i} data-ok={ok ? "" : undefined} data-hoje={i === 6 ? "" : undefined} style={{ "--i": i } as React.CSSProperties}><i>{ok && <Check aria-hidden />}</i><span aria-hidden>{dia === null ? "" : i === 6 ? "Hoje" : ["D", "S", "T", "Q", "Q", "S", "S"][(dia - (6 - i) + 14) % 7]}</span><span className="patio-sr">{ok ? "estudou" : "não estudou"}</span></li>)}
        </ol>
      </div>

      <div className="pf-folha" data-bloco="">
        <dl className="pf-dados">
          <div><dt>Taxa de acerto</dt><dd>{g.accuracy === null ? "Sem respostas ainda" : <><Rolo>{String(Math.round(g.accuracy * 100))}</Rolo>%</>}</dd></div>
          <div><dt>Melhor sequência</dt><dd>{plural(s.best, "dia", "dias")}</dd></div>
        </dl>
        <Link href="/desempenho" className="pf-bt pf-bt-c">Ver desempenho completo</Link>
      </div>
    </>
  );
}

/* ---------- Metas ---------- */
const TRACOS = 44, ABRE = 264;
function Mostrador({ feito, meta }: { feito: number; meta: number | null }) {
  const cheios = meta ? Math.round(Math.min(1, feito / meta) * TRACOS) : 0;
  return (
    <svg className="pf-mostrador" viewBox="0 0 200 172" aria-hidden="true">
      {Array.from({ length: TRACOS }, (_, i) => { const a = -ABRE / 2 + (ABRE * i) / (TRACOS - 1); return <line key={i} x1="100" y1="6" x2="100" y2={i < cheios ? 27 : 20} transform={`rotate(${a.toFixed(2)} 100 100)`} data-on={i < cheios ? "" : undefined} style={{ transitionDelay: `${i * 9}ms` }} />; })}
    </svg>
  );
}

function Meta({ id, titulo, unidade, feito, valor, mudar, max, atalhos, laca, dica }: { id: string; titulo: string; unidade: [string, string]; feito: number; valor: string; mudar: (v: string) => void; max: number; atalhos: number[]; laca?: boolean; dica: string }) {
  const n = valor === "" ? null : Number(valor), por = (v: number) => mudar(String(Math.max(1, Math.min(max, v)))), falta = n ? Math.max(0, n - feito) : 0;
  return (
    <div className={laca ? "pf-laca pf-meta" : "pf-folha pf-meta"} data-bloco="">
      <h3>{titulo}</h3>
      <div className="pf-disco">
        <Mostrador feito={feito} meta={n} />
        <p><strong><Rolo>{String(feito)}</Rolo></strong><span>{n ? `de ${n}` : "sem meta"}</span></p>
      </div>
      <p className="pf-meta-f" aria-live="polite">{n === null ? dica : falta === 0 ? "Meta batida." : `${falta === 1 ? "Falta" : "Faltam"} ${plural(falta, unidade[0], unidade[1])}.`}</p>
      <div className="pf-passo">
        <button type="button" onClick={() => por((n ?? 2) - 1)} disabled={n === null || n <= 1} aria-label={`Diminuir ${titulo.toLowerCase()}`}><Minus aria-hidden /></button>
        <label htmlFor={id}><span className="patio-sr">{titulo}: meta</span><input form="pf-form" id={id} name={id} type="number" inputMode="numeric" min={1} max={max} value={valor} placeholder="0" onChange={(e) => mudar(e.target.value.replace(/\D/g, "").slice(0, 3))} onBlur={() => n !== null && por(n)} /></label>
        <button type="button" onClick={() => por((n ?? 0) + 1)} disabled={n !== null && n >= max} aria-label={`Aumentar ${titulo.toLowerCase()}`}><Plus aria-hidden /></button>
      </div>
      <div className="pf-atalhos" role="group" aria-label={`Atalhos: ${titulo.toLowerCase()}`}>
        {atalhos.map((a) => <button key={a} type="button" aria-pressed={n === a} onClick={() => por(a)}>{a}</button>)}
        <button type="button" aria-pressed={n === null} onClick={() => mudar("")}>Sem meta</button>
      </div>
    </div>
  );
}

export function Metas({ hoje, aulas, questoes, setQuestoes, semanais, setSemanais }: { hoje: number; aulas: number; questoes: string; setQuestoes: (v: string) => void; semanais: string; setSemanais: (v: string) => void }) {
  return (
    <>
      <Meta id="daily_questions_goal" titulo="Questões hoje" unidade={["questão", "questões"]} feito={hoje} valor={questoes} mudar={setQuestoes} max={500} atalhos={[10, 20, 30, 50]} laca dica="Escolha quantas questões quer fazer por dia." />
      <Meta id="weekly_lessons_goal" titulo="Aulas na semana" unidade={["aula", "aulas"]} feito={aulas} valor={semanais} mudar={setSemanais} max={100} atalhos={[2, 3, 5, 7]} dica="Contam as aulas com a leitura concluída." />
      {questoes !== "" && <p className="pf-nota" data-bloco="" aria-live="polite">No ritmo de {questoes} por dia, são <b><Rolo>{String(Number(questoes) * 7)}</Rolo></b> questões por semana.</p>}
    </>
  );
}

/* ---------- Medalhas ---------- */
export function Medalhas({ g }: { g: Gamification }) {
  const L = g.achievements, perto = [...L].filter((a) => !a.unlocked).sort((a, b) => b.progress - a.progress)[0] ?? L[0]!;
  const [id, setId] = useState(perto.id), a = L.find((x) => x.id === id) ?? L[0]!;
  const heroi = useRef<HTMLImageElement>(null), origem = useRef<DOMRect | null>(null);
  // a medalha escolhida sai do lugar dela na coleção, gira no caminho e pousa no destaque
  useLayoutEffect(() => {
    const h = heroi.current, o = origem.current; origem.current = null; if (!h || !o || calmo()) return;
    const r = h.getBoundingClientRect(), z = r.width / (h.offsetWidth || 1) || 1;
    const tw = gsap.fromTo(h, { x: (o.left + o.width / 2 - r.left - r.width / 2) / z, y: (o.top + o.height / 2 - r.top - r.height / 2) / z, scale: o.width / r.width, rotationY: -58, rotationZ: -14, transformPerspective: 700 }, { x: 0, y: 0, scale: 1, rotationY: 0, rotationZ: 0, duration: 0.85, ease: "power3.inOut", clearProps: "transform" });
    return () => { tw.kill(); gsap.set(h, { clearProps: "transform" }); };
  }, [id]);
  const img = (x: (typeof L)[number]) => `/perfil/medalha-${x.id}-${x.unlocked ? 1 : 0}.webp`;
  return (
    <>
      <div className="pf-laca pf-heroi" data-bloco="" data-testid="perfil-conquistas">
        <img ref={heroi} src={img(a)} alt="" width={540} height={540} draggable={false} />
        <h3 aria-live="polite"><Viva texto={a.title} de={-40} ponto={false} /></h3>
        <p>{a.rule}</p>
        <div className="pf-barra" role="img" aria-label={a.unlocked ? "Conquistada" : a.status}><i style={{ transform: `scaleX(${a.unlocked ? 1 : a.progress})` }} /></div>
        <p className="pf-heroi-s">{a.unlocked ? "Conquistada" : a.status}</p>
      </div>
      <ul className="pf-colecao" data-bloco="">
        {L.map((x) => (
          <li key={x.id}>
            <button type="button" aria-pressed={x.id === id} aria-label={`${x.title}: ${x.unlocked ? "conquistada" : x.status}`} onClick={(e) => { if (x.id === id) return; origem.current = e.currentTarget.querySelector("img")!.getBoundingClientRect(); setId(x.id); }}>
              <span><img src={img(x)} alt="" width={540} height={540} loading="lazy" draggable={false} /></span><b>{x.title}</b>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
