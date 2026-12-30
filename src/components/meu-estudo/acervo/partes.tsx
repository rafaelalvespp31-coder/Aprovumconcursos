"use client";
/* eslint-disable @next/next/no-img-element -- objetos 3D próprios, já no tamanho de uso */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowUp, Check, CircleCheck, Flame, LoaderCircle, Trophy } from "lucide-react";
import { callAction } from "@/components/safe-action";
import { marcarMissaoAction } from "@/app/(app)/trilhas/folder-actions";
import { abrirAtividadeAction } from "@/app/(app)/meu-plano-de-estudo/actions";
import type { ItemMissao, PainelEstudo } from "@/domain/studies/meu-estudo";
import { BASE } from "./palco";

const br = (x: number, c = 1) => x.toLocaleString("pt-BR", { minimumFractionDigits: Number.isInteger(x) ? 0 : c, maximumFractionDigits: c });

/** Placa de vidro do título, no recorte da referência. */
export function Placa() {
  return (
    <header className="ac-placa">
      <svg viewBox="0 0 424 372" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="ac-v" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".72" /><stop offset=".5" stopColor="#eeeef4" stopOpacity=".46" /><stop offset="1" stopColor="#fff" stopOpacity=".62" /></linearGradient><linearGradient id="ac-b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" /><stop offset=".45" stopColor="#fff" stopOpacity=".55" /><stop offset=".7" stopColor="#b9b9c6" stopOpacity=".7" /><stop offset="1" stopColor="#fff" /></linearGradient></defs>
        <path d="M34 4 338 61q42 8 54 46l26 80q5 16 2 32l-22 112q-5 26-32 24L36 326Q9 324 8 297L2 38Q1 0 34 4Z" fill="url(#ac-v)" /><path d="M34 4 338 61q42 8 54 46l26 80q5 16 2 32l-22 112q-5 26-32 24L36 326Q9 324 8 297L2 38Q1 0 34 4Z" fill="none" stroke="url(#ac-b)" strokeWidth="3" vectorEffect="non-scaling-stroke" /><path d="M38 14 334 70q35 7 46 40l27 80q4 13 1 27l-21 109q-4 19-24 18L40 317q-22-2-23-23L11 42Q10 9 38 14Z" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="1" vectorEffect="non-scaling-stroke" /></svg>
      <div><h1>Meu <span>Estudo</span></h1><p className="ac-marca" aria-hidden="true"><i />APROVUM<i /></p><p className="ac-lema">Seu conhecimento em evolução.</p></div>
    </header>
  );
}

/** Painel de desempenho: só números registrados. Sem dado, um traço. */
export function Desempenho({ p }: { p: PainelEstudo }) {
  const g = p.geral ?? 0, max = Math.max(1, ...p.serie), pts = p.serie.map((v, i) => `${((i / Math.max(1, p.serie.length - 1)) * 100).toFixed(1)},${(22 - (v / max) * 19).toFixed(1)}`), tem = p.serie.some((v) => v > 0);
  return (
    <section className="ac-vidro ac-painel" aria-label="Desempenho" data-testid="painel-desempenho">
      <div className="ac-anel" role="img" aria-label={p.geral === null ? "Desempenho geral: ainda sem aulas" : `Desempenho geral: ${br(g)}% das aulas concluídas`}><svg viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="ac-a" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e3120a" /><stop offset="1" stopColor="#b00600" /></linearGradient></defs><circle cx="60" cy="60" r="52" className="t" /><circle cx="60" cy="60" r="52" className="v" pathLength={100} strokeDasharray={`${g} 100`} data-zero={g ? undefined : ""} /></svg><b>{p.geral === null ? "–" : `${br(g)}%`}</b><small>Geral</small></div>
      <div className="ac-mes"><p data-sobe={p.mes > 0 ? "" : undefined}>{p.mes > 0 && <ArrowUp strokeWidth={3.4} aria-hidden />}<b>{p.mes > 0 ? "+" : ""}{br(p.mes)}%</b></p><small>este mês</small>{tem && <svg className="ac-linha" viewBox="0 0 100 24" preserveAspectRatio="none" role="img" aria-label="Questões por dia nas últimas duas semanas"><path d={`M${pts.join("L")}L100,24L0,24Z`} /><polyline points={pts.join(" ")} vectorEffect="non-scaling-stroke" /></svg>}</div>
      <dl><div><dt>Questões hoje</dt><dd><CircleCheck aria-hidden />{p.questoesHoje}</dd></div><div><dt>Precisão</dt><dd><Trophy aria-hidden />{p.precisao === null ? "–" : `${p.precisao}%`}</dd></div><div><dt>Dias seguidos</dt><dd><Flame aria-hidden />{p.dias}</dd></div></dl>
    </section>
  );
}

/** Missão do dia. O círculo marca e desmarca (gravado no servidor); o nome leva até a tarefa. */
export function Missao({ origem, itens }: { origem: "plano" | "rotina"; itens: ItemMissao[] }) {
  const router = useRouter(), [local, setLocal] = useState<Record<string, boolean>>({}), [indo, start] = useTransition(), [vez, setVez] = useState<string | null>(null), [erro, setErro] = useState<string | null>(null);
  const feito = (x: ItemMissao) => local[x.id] ?? x.feito, ok = itens.filter(feito).length, n = itens.length;
  const marcar = (x: ItemMissao) => { const quer = !feito(x); setErro(null); setVez(x.id); setLocal((l) => ({ ...l, [x.id]: quer })); start(async () => { const r = await callAction(() => marcarMissaoAction(x.id, quer), setErro); if (!r || !r.ok) { setLocal((l) => ({ ...l, [x.id]: !quer })); if (r) setErro(r.error ?? "Não foi possível salvar agora."); return; } router.refresh(); }); };
  const abrir = (x: ItemMissao) => { setErro(null); setVez(x.id); start(async () => { const r = await callAction(() => abrirAtividadeAction(x.id, feito(x)), setErro); if (!r) return; if (!r.ok) return setErro(r.error); router.push(r.destino); }); };
  return (
    <section className="ac-vidro ac-missao" aria-labelledby="ac-m" data-testid="missao-hoje">
      <div className="ac-missao-t"><h2 id="ac-m">Sua missão de hoje</h2><p>{n && ok === n ? "Missão cumprida. Descanse ou adiante a de amanhã." : "Continue firme rumo à aprovação!"}</p><span className="ac-conta" aria-live="polite"><Check strokeWidth={3.6} aria-hidden />{ok} de {n}</span></div>
      <div className="ac-trilho" role="progressbar" aria-label="Missão concluída" aria-valuenow={n ? Math.round((ok / n) * 100) : 0} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${n ? (ok / n) * 100 : 0}%` }} /></div>
      <ul>{itens.map((x) => { const f = feito(x), gira = indo && vez === x.id; return (
        <li key={x.id} data-feito={f ? "" : undefined}>
          <button type="button" role="checkbox" aria-checked={f} aria-label={`Concluir: ${x.titulo}`} disabled={gira} onClick={() => marcar(x)}><i>{gira ? <LoaderCircle className="ac-gira" aria-hidden /> : f && <Check strokeWidth={3.8} aria-hidden />}</i></button>
          {x.href ? <Link href={x.href}><span>{x.titulo}</span><em>{x.medida}</em></Link> : <button type="button" className="ac-tarefa" onClick={() => abrir(x)}><span>{x.titulo}</span><em>{x.medida}</em></button>}
        </li>); })}</ul>
      {erro && <p className="ac-erro" role="alert">{erro}</p>}
      <Link className="ac-missao-l" href={origem === "plano" ? "/meu-plano-de-estudo/meu-dia" : "/meu-plano-de-estudo"}>{origem === "plano" ? "Ver o dia completo" : "Montar meu cronograma"}</Link>
    </section>
  );
}

export function Atalhos({ onAulas }: { onAulas: () => void }) {
  const dentro = (img: string, t: string) => <><img src={`${BASE}/at-${img}.webp`} alt="" width={280} height={280} draggable={false} /><span>{t}</span></>;
  return <nav className="ac-atalhos" aria-label="Atalhos do estudo"><button type="button" className="ac-vidro" onClick={onAulas}>{dentro("aulas", "Minhas aulas")}</button><Link className="ac-vidro" href="/revisoes">{dentro("revisoes", "Revisões inteligentes")}</Link><Link className="ac-vidro" href="/mentor">{dentro("mentor", "Mentor IA")}</Link><Link className="ac-vidro" href="/desempenho">{dentro("progresso", "Meu progresso")}</Link></nav>;
}
