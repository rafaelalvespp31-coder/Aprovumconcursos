"use client";

import { useCallback, useEffect, useMemo, useState, useTransition, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import "@fontsource-variable/archivo/wdth.css";
import "./perfil.css";
import { FundoArte } from "@/components/fundo/fundo-arte";
import { Viva } from "@/components/concursos-palco/viva";
import { PayBox } from "@/app/(app)/plano/pay";
import { OFFERS } from "@/domain/plans/offers";
import { updateProfileAction } from "@/app/(app)/perfil/actions";
import { Cracha } from "./cracha";
import { Evolucao, Medalhas, Metas } from "./cenas";
import { Conta } from "./conta";
import { Camera } from "lucide-react";
import { removerFotoAction, salvarFotoAction } from "@/app/(app)/perfil/foto-actions";
import { EditorFoto, SeletorFoto, type AcoesFoto } from "./foto";
import { Mundo } from "./mundo";
import { ANCORAS, CENAS, plural, type Campos, type DadosPerfil, type Foto, type Salvar } from "./tipos";

const BUSTO: Record<"m" | "f", Foto> = {
  m: { src: "/perfil/busto-m.webp", aspecto: 1156 / 1140, eixo: 0.4671, parte: 0.36, corte: 0.195 },
  f: { src: "/perfil/busto-f.webp", aspecto: 816 / 1140, eixo: 0.47, parte: 0.36, corte: 0.195 },
};
const CHAVES: Array<[keyof Campos, string]> = [["nome", "display_name"], ["whatsapp", "whatsapp"], ["nascimento", "birth_date"], ["frase", "motto"], ["genero", "avatar_gender"], ["questoes", "daily_questions_goal"], ["aulas", "weekly_lessons_goal"]];

function tempoDeEstudo(desde: string | null, agora?: string) {
  if (!desde) return null;
  const d = Math.floor(((agora ? Date.parse(agora) : Date.now()) - Date.parse(desde)) / 86_400_000);
  return d < 1 ? "Começou hoje" : d < 31 ? `Estudando há ${plural(d, "dia", "dias")}` : `Estudando há ${plural(Math.floor(d / 30), "mês", "meses")}`;
}

const ACOES_FOTO: AcoesFoto = { salvar: salvarFotoAction, remover: removerFotoAction };
interface Props { d: DadosPerfil; sair: ReactNode; mp?: { publicKey: string; email: string | null; refCupom?: string | null } | null; salvar?: Salvar; acoesFoto?: AcoesFoto }

/**
 * Perfil: o crachá do aluno pendurado no cordão e quatro cenas (evolução, metas, medalhas e conta) num mesmo espaço, percorridas por uma única
 * câmera. Os campos de todas as cenas pertencem a um só formulário; nada muda no servidor até salvar.
 */
export function Perfil({ d, sair, mp = null, salvar = updateProfileAction, acoesFoto = ACOES_FOTO }: Props) {
  const router = useRouter(), g = d.g;
  const [cena, setCena] = useState(0), [aberta, setAberta] = useState<string | null>("dados"), [pagar, setPagar] = useState(false);
  const [foto, setFoto] = useState(d.fotoAluno), [editar, setEditar] = useState<{ arquivo: File | null } | null>(null), escolher = (arquivo: File) => setEditar({ arquivo });
  // com foto, o botão abre a foto atual (trocar ou voltar ao avatar); sem foto, vai direto às fotos do aparelho
  const botaoFoto = (classe: string, texto: string, testid: string) => foto ? <button type="button" className={classe} data-testid={testid} onClick={() => setEditar({ arquivo: null })}><Camera aria-hidden />{texto}</button> : <SeletorFoto className={classe} escolher={escolher} testid={testid}><Camera aria-hidden />{texto}</SeletorFoto>;
  const [base, setBase] = useState(d.campos), [c, setC] = useState(d.campos), [aviso, setAviso] = useState<{ ok: boolean; t: string } | null>(null), [salvando, vai] = useTransition();
  const muda = useCallback((p: Partial<Campos>) => { setAviso(null); setC((x) => ({ ...x, ...p })); }, []);
  const mudou = CHAVES.some(([k]) => c[k] !== base[k]);

  // âncoras (/perfil#plano, #metas) abrem a cena certa
  useEffect(() => {
    const abre = () => { const h = location.hash.slice(1); if (!(h in ANCORAS)) return; setCena(ANCORAS[h]!); if (h === "plano") setAberta("plano"); if (ANCORAS[h]) requestAnimationFrame(() => document.querySelector(".pf-marco")?.scrollIntoView({ block: "start" })); };
    abre(); window.addEventListener("hashchange", abre); return () => window.removeEventListener("hashchange", abre);
  }, []);
  useEffect(() => { if (!aviso?.ok) return; const t = setTimeout(() => setAviso(null), 2600); return () => clearTimeout(t); }, [aviso]);

  const enviar = (e: FormEvent) => {
    e.preventDefault(); const f = new FormData(); for (const [k, n] of CHAVES) f.set(n, c[k]); const foi = c;
    vai(async () => { try { const r = await salvar({}, f); if (r.error) return setAviso({ ok: false, t: r.error }); setBase(foi); setAviso({ ok: true, t: "Alterações salvas" }); } catch { setAviso({ ok: false, t: "Sem conexão. Tente salvar de novo." }); } });
  };
  const tecla = (e: KeyboardEvent) => { const p = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!p) return; e.preventDefault(); const n = (cena + p + 4) % 4; setCena(n); document.getElementById(`pf-aba-${n}`)?.focus({ preventScroll: true }); };

  const metaQ = c.questoes === "" ? null : Number(c.questoes), falta = metaQ ? Math.max(0, metaQ - d.hoje) : 0, tempo = tempoDeEstudo(d.desde, d.agora), nome = c.nome.trim() || "Seu perfil";
  const legenda = [nome, metaQ === null ? "Defina seu ritmo" : falta ? `${falta === 1 ? "Falta" : "Faltam"} ${plural(falta, "questão", "questões")}` : "Meta batida", `${g.unlockedCount} de ${g.achievements.length} medalhas`, "Sua conta"][cena]!;
  const apoio = [[tempo, c.frase.trim() && `“${c.frase.trim()}”`].filter(Boolean).join(". "), metaQ === null ? "Uma meta por dia mostra se você está no caminho." : falta ? "para fechar a meta de hoje." : "O que vier agora é vantagem.", g.unlockedCount === g.achievements.length ? "Coleção completa." : "Toque em uma medalha para ver como conquistar.", d.email ?? ""][cena]!;
  const destaque = [{ rotulo: "Nível", valor: String(g.level.level) }, { rotulo: "Hoje", valor: String(d.hoje), de: metaQ ? String(metaQ) : undefined }, { rotulo: "Medalhas", valor: String(g.unlockedCount), de: String(g.achievements.length) }, { rotulo: "Plano", valor: d.plano.nome }][cena]!;
  const verso = useMemo<Array<[string, string]>>(() => [["Taxa de acerto", g.accuracy === null ? "Sem dados" : `${Math.round(g.accuracy * 100)}%`], ["Temas vencidos", String(d.temas)], ["Melhor sequência", plural(g.streak.best, "dia", "dias")]], [g, d.temas]);

  return (
    <div className="pf">
      <form id="pf-form" onSubmit={enviar} noValidate />
      <FundoArte arte="perfil" centro=".pf-nicho" />
      <h1 className="patio-sr">Perfil</h1>
      <div className="pf-palco" data-testid="perfil-topo">
        {d.equipe && <Link href={d.equipe.admin ? "/admin" : "/banco"} className="pf-painel">Painel{d.equipe.notas.length > 0 && <b>{d.equipe.notas.length}</b>}</Link>}
        {botaoFoto("pf-painel pf-camera", "Foto", "trocar-foto")}
        <Cracha cena={cena} foto={foto ?? d.fotoPropria ?? BUSTO[c.genero]} nome={nome} plano={d.plano.nome} destaque={destaque} verso={verso} desde={tempo} />
        <div className="pf-legenda"><h2 aria-live="polite"><Viva texto={legenda} de={-84} /></h2><p key={cena}>{apoio}</p></div>
      </div>
      <div className="pf-lado">
        <i className="pf-marco" aria-hidden />
        <div className="pf-abas" role="tablist" aria-label="Seções do perfil" onKeyDown={tecla} style={{ "--c": cena } as React.CSSProperties}>
          <i aria-hidden />{CENAS.map((t, i) => <button key={t} type="button" role="tab" id={`pf-aba-${i}`} aria-controls={`pf-cena-${i}`} aria-selected={cena === i} tabIndex={cena === i ? 0 : -1} onClick={() => setCena(i)}>{t}</button>)}
        </div>
        <Mundo cena={cena}>
          {[
            <Evolucao key="e" g={g} temas={d.temas} />,
            <Metas key="m" hoje={d.hoje} aulas={d.aulasSemana} questoes={c.questoes} setQuestoes={(v) => muda({ questoes: v })} semanais={c.aulas} setSemanais={(v) => muda({ aulas: v })} />,
            <Medalhas key="d" g={g} />,
            <Conta key="c" d={d} c={c} muda={muda} aberta={aberta} setAberta={setAberta} assinar={() => setPagar(true)} sair={sair} foto={botaoFoto("pf-bt pf-bt-c", foto ? "Trocar foto" : "Enviar foto", "trocar-foto-conta")} />,
          ]}
        </Mundo>
      </div>
      <div className="pf-salvar" data-on={mudou || aviso ? "" : undefined} data-ok={aviso?.ok && !mudou ? "" : undefined} inert={!mudou && !aviso}>
        <p role="status">{aviso?.t ?? (mudou ? "Alterações não salvas" : "")}</p>
        {mudou && <><button type="button" onClick={() => { setC(base); setAviso(null); }}>Desfazer</button><button type="submit" form="pf-form" className="pf-bt" disabled={salvando}>{salvando ? "Salvando…" : "Salvar"}</button></>}
      </div>
      {/* fora da página, para ficar por cima do cabeçalho e do menu */}
      {editar && createPortal(<div className="pf pf-portal"><EditorFoto arquivo={editar.arquivo} atual={foto} acoes={acoesFoto} escolher={escolher} fechar={() => setEditar(null)} pronto={(u) => { setFoto(u); setEditar(null); window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }} /></div>, document.body)}
      {pagar && createPortal(
        <div className="plano-fundo" role="dialog" aria-modal="true" aria-label={`Assinar ${OFFERS.vitalicio.label}`} onClick={(e) => e.target === e.currentTarget && setPagar(false)}>
          <div className={`plano-caixa plano-caixa-pg${mp ? " ck-caixa" : ""}`}>
            {mp ? <PayBox offer="vitalicio" publicKey={mp.publicKey} email={mp.email} refCupom={mp.refCupom ?? null} onClose={() => setPagar(false)} onPaid={() => { setPagar(false); router.refresh(); }} />
              : <><p className="plano-k">ASSINAR AGORA</p><p className="plano-s">{OFFERS.vitalicio.price} à vista</p><button type="button" className="plano-b" onClick={() => router.push("/plano")}>Ver plano</button><button type="button" className="plano-c" onClick={() => setPagar(false)}>Voltar</button></>}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
