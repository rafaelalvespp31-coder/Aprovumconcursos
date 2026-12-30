"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import { ArrowDownUp, ArrowLeft, ChevronDown, ChevronRight, CircleCheck, FolderOpen, Landmark, LoaderCircle, Plus, Search, SlidersHorizontal, Trophy, X } from "lucide-react";
import { callAction } from "@/components/safe-action";
import { isStudied } from "@/app/(app)/trilhas/folder-board";
import { createFolderAction, deleteFolderAction, renameFolderAction, restyleFolderAction, type FolderResult } from "@/app/(app)/trilhas/folder-actions";
import type { DadosMeuEstudo } from "@/server/services/meu-estudo";
import { dataCurta, plural, type EstudoFolder, type EstudoTrail } from "./base";
import { useEncaixe } from "./movimento";
import { Cores, Icones, Janela } from "./janela";
import { maior, Pasta } from "./arquivo/gaveta";
import { corDaPasta, corDe, porcento, simboloDe, SOLTAS, somar, type NaGaveta } from "./arquivo/dados";
import { Palco, type ControlePalco } from "./acervo/palco";
import { Atalhos, Desempenho, Missao, Placa } from "./acervo/partes";
import { Dentro, type Modo } from "./acervo/dentro";
import { objetoDaPasta } from "./acervo/icone";
import type { PastaCena } from "./acervo/cena";
import "@fontsource-variable/mona-sans/wdth.css";
import "./arquivo/arquivo.css";
import "./acervo/acervo.css";

export type { EstudoTrail, EstudoFolder } from "./base";
export { PALETA } from "./base";

interface Props {
  folders: EstudoFolder[];
  trails: EstudoTrail[];
  /** aulas por assunto, painel de desempenho e missão do dia */
  dados: DadosMeuEstudo;
  continueHref: string | null;
  /** Estudo (assunto) em andamento: a pasta dele abre na frente. */
  atual?: string | null;
  archivedCount: number;
  /** Endereço inicial: ?pasta=…&assunto=… */
  pastaInicial?: string | null;
  assuntoInicial?: string | null;
  /** prefixo das rotas (galeria) */
  base?: string;
}

type Ordem = "recentes" | "antigas" | "nome" | "progresso";
type Situacao = "todas" | "andamento" | "concluidas" | "novas";
const SITUACAO: Record<Situacao, string> = { todas: "Todas", andamento: "Em andamento", concluidas: "Concluídas", novas: "Não iniciadas" };
const ORDEM: Record<Ordem, string> = { recentes: "Mais recentes", antigas: "Mais antigas", nome: "Nome (A–Z)", progresso: "Maior progresso" };
const PASSO = 8;
const CHAVE_FEITAS = "aprovum:meu-estudo:feitas";

function Filtro({ nome, icone, rotulo, valor, onChange, opcoes, ativo }: { nome: string; icone: React.ReactNode; rotulo: string; valor: string; onChange: (v: string) => void; opcoes: Array<[string, string]>; ativo?: boolean }) {
  return (
    <label className="ac-filtro" data-ativo={ativo ? "" : undefined}>
      {icone}
      <span>{rotulo}</span>
      <ChevronDown aria-hidden />
      <select value={valor} onChange={(e) => onChange(e.target.value)} aria-label={nome}>
        {opcoes.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}

/** A pasta de verdade, com o nome, a cor e o símbolo escolhidos, antes de salvar. */
function Previa({ nome, cor, icone }: { nome: string; cor: string; icone: string | null }) {
  return <div className="aq-previa" data-testid="previa-pasta" role="img" aria-label="Pré-visualização da pasta"><Pasta nome={nome} cor={corDe(cor)} simbolo={simboloDe(nome, icone)}><strong data-longo={nome.length > 17 ? "" : undefined} style={maior(nome)}>{nome}</strong></Pasta></div>;
}

/** Onde o aluno está: nada (as pastas), dentro de uma pasta, num assunto dela ou na lista de tudo. Fica no endereço, então o "voltar" do aparelho funciona. */
interface Lugar { pasta: string | null; assunto: string | null; tudo: boolean }
const lugarDaUrl = (): Lugar => { const q = new URLSearchParams(window.location.search); return { pasta: q.get("pasta"), assunto: q.get("assunto"), tudo: q.get("ver") === "aulas" }; };
const FORA: Lugar = { pasta: null, assunto: null, tudo: false };

export function MeuEstudo({ folders, trails, dados, continueHref, atual = null, archivedCount, pastaInicial = null, assuntoInicial = null, base = "" }: Props) {
  const router = useRouter();
  const raiz = useRef<HTMLDivElement>(null);
  const [pending, start] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ txt: string; conquista?: boolean } | null>(null);
  const [busca, setBusca] = useState("");
  const [situacao, setSituacao] = useState<Situacao>("todas");
  const [materia, setMateria] = useState("");
  const [banca, setBanca] = useState("");
  const [ordem, setOrdem] = useState<Ordem>("recentes");
  const [painel, setPainel] = useState(false);
  const [janela, setJanela] = useState<null | { t: "nova" } | { t: "renomear" | "aparencia" | "excluir"; id: string }>(null);
  const [nome, setNome] = useState("");
  const [cor, setCor] = useState("vermelho");
  const [icone, setIcone] = useState<string | null>(null);
  const [lugar, setLugar] = useState<Lugar>({ pasta: pastaInicial, assunto: assuntoInicial, tudo: false });
  const [modo, setModo] = useState<Modo>("ver");
  const [saindo, setSaindo] = useState(false);
  const [quantas, setQuantas] = useState(PASSO);
  const palco = useRef<ControlePalco>(null);
  const q = useDeferredValue(busca.trim().toLowerCase());
  const buscando = q !== busca.trim().toLowerCase();

  const act = useCallback(
    (fn: () => Promise<FolderResult>, after?: () => void, ok?: string) =>
      start(async () => {
        const r = await callAction(fn, setErro);
        if (!r) return;
        if (!r.ok) return setErro(r.error ?? "Erro.");
        setErro(null);
        after?.();
        if (ok) setAviso({ txt: ok });
        router.refresh();
      }),
    [router],
  );

  // Aviso some sozinho.
  useEffect(() => {
    if (!aviso) return;
    const id = window.setTimeout(() => setAviso(null), 4200);
    return () => window.clearTimeout(id);
  }, [aviso]);

  const rolagem = useRef(0), vivo = useRef(lugar);
  useEffect(() => { vivo.current = lugar; });
  /** Vai para um lugar: a pasta 3D abre ou fecha e só então o conteúdo troca. */
  const mostrar = useCallback((l: Lugar) => {
    const de = vivo.current, topo = (y: number) => window.scrollTo({ top: y, behavior: "instant" }), troca = () => { setModo("ver"); setSaindo(false); setLugar(l); };
    if (l.pasta === de.pasta && l.tudo === de.tudo) { flushSync(troca); return topo(0); }
    if (l.pasta) { if (!de.pasta && !de.tudo) rolagem.current = window.scrollY; if (de.pasta) palco.current?.abrir(de.pasta, false); topo(0); flushSync(troca); return palco.current?.abrir(l.pasta, true); }
    if (de.pasta) { topo(0); setSaindo(true); palco.current?.abrir(de.pasta, false); return window.setTimeout(() => { flushSync(troca); topo(rolagem.current); }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 330); }
    if (l.tudo) rolagem.current = window.scrollY; flushSync(troca); topo(l.tudo ? 0 : rolagem.current);
  }, []);
  const ir = useCallback((l: Lugar) => { const q = new URLSearchParams(); if (l.pasta) q.set("pasta", l.pasta); if (l.assunto) q.set("assunto", l.assunto); if (l.tudo) q.set("ver", "aulas"); const u = q.toString(); window.history.pushState(null, "", u ? `?${u}` : window.location.pathname); mostrar(l); }, [mostrar]);
  useEffect(() => { const f = () => mostrar(lugarDaUrl()); window.addEventListener("popstate", f); return () => window.removeEventListener("popstate", f); }, [mostrar]);

  // Conquista: aulas concluídas desde a última visita a esta página (comparação local, por aparelho).
  useEffect(() => {
    let antes: Record<string, number> | null = null;
    try {
      antes = JSON.parse(window.localStorage.getItem(CHAVE_FEITAS) ?? "null") as Record<string, number> | null;
    } catch {
      antes = null;
    }
    const agora = Object.fromEntries(trails.map((t) => [t.id, t.progress.done]));
    try {
      window.localStorage.setItem(CHAVE_FEITAS, JSON.stringify(agora));
    } catch {
      /* armazenamento indisponível: só não há o efeito de conquista */
    }
    if (!antes) return;
    let novas = 0;
    for (const t of trails) {
      const d = t.progress.done - (antes[t.id] ?? t.progress.done);
      if (d > 0) {
        novas += d;
      }
    }
    if (!novas) return;
    const raf = requestAnimationFrame(() => {
      setAviso({ txt: `${plural(novas, "aula concluída", "aulas concluídas")} desde a sua última visita. Progresso atualizado!`, conquista: true });
    });
    return () => cancelAnimationFrame(raf);
  }, [trails]);

  const pastaIds = useMemo(() => new Set(folders.map((f) => f.id)), [folders]);
  const nomeDe = useMemo(() => new Map(folders.map((f) => [f.id, f.name])), [folders]);
  const soltas = useMemo(() => trails.filter((t) => !t.folderId || !pastaIds.has(t.folderId)), [trails, pastaIds]);

  const bancas = useMemo(() => {
    const m = new Map<string, string>();
    trails.forEach((t) => m.set(t.banca, t.bancaLabel));
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
  }, [trails]);

  const nFiltros = (situacao !== "todas" ? 1 : 0) + (materia ? 1 : 0) + (banca ? 1 : 0);
  const filtrosAtivos = !!q || nFiltros > 0;
  const casa = useCallback(
    (t: EstudoTrail, pastaNome: string) => {
      if (banca && t.banca !== banca) return false;
      const feito = isStudied(t);
      const iniciado = t.progress.done > 0;
      if (situacao === "concluidas" && !feito) return false;
      if (situacao === "andamento" && (feito || !iniciado)) return false;
      if (situacao === "novas" && (feito || iniciado)) return false;
      if (q && !`${t.title} ${t.bancaLabel} ${pastaNome}`.toLowerCase().includes(q)) return false;
      return true;
    },
    [banca, situacao, q],
  );

  // As pastas: a da aula em andamento primeiro, depois as mexidas há menos tempo; as aulas soltas ficam no fim.
  const naGaveta = useMemo<NaGaveta[]>(() => {
    const daAtual = trails.find((t) => t.id === atual)?.folderId ?? null;
    const lista = folders.map((f) => {
      const aulas = trails.filter((t) => t.folderId === f.id), { feitas, partes } = somar(aulas), emCurso = aulas.find((t) => t.id === atual && !isStudied(t));
      return { recente: f.id === daAtual ? "9999" : aulas.reduce((m, t) => (t.updatedAt > m ? t.updatedAt : m), ""), id: f.id, nome: f.name, cor: corDaPasta(f), simbolo: simboloDe(f.name, f.icon), pasta: f as EstudoFolder | null, aulas, feitas, partes, pct: porcento(feitas, partes), proxima: emCurso ?? aulas.find((t) => !isStudied(t)) ?? null };
    }).sort((a, b) => b.recente.localeCompare(a.recente));
    if (!soltas.length) return lista;
    const { feitas, partes } = somar(soltas);
    return [...lista, { id: SOLTAS, nome: "Sem pasta", cor: "cinza" as const, simbolo: "livro", pasta: null, aulas: soltas, feitas, partes, pct: porcento(feitas, partes), proxima: soltas.find((t) => !isStudied(t)) ?? null }];
  }, [folders, trails, soltas, atual]);
  const naCena = useMemo<PastaCena[]>(() => naGaveta.map((p) => ({ id: p.id, nome: p.nome, info: `${plural(p.aulas.length, "assunto", "assuntos")}\n${plural(p.partes, "aula", "aulas")}`, cor: p.cor, icone: objetoDaPasta(p.nome, p.pasta?.icon), pct: p.partes ? p.pct : null })), [naGaveta]);

  const aulas = useMemo(() => {
    const lista = trails.filter((t) => { const f = t.folderId && pastaIds.has(t.folderId) ? t.folderId : SOLTAS; return (!materia || f === materia) && casa(t, nomeDe.get(f) ?? "Sem pasta"); });
    const p = (t: EstudoTrail) => (t.progress.total ? t.progress.done / t.progress.total : 0);
    const cmp: Record<Ordem, (a: EstudoTrail, b: EstudoTrail) => number> = {
      recentes: (a, b) => b.updatedAt.localeCompare(a.updatedAt), antigas: (a, b) => a.updatedAt.localeCompare(b.updatedAt), nome: (a, b) => a.title.localeCompare(b.title, "pt-BR"), progresso: (a, b) => p(b) - p(a),
    };
    return lista.sort(cmp[ordem]);
  }, [trails, materia, ordem, casa, pastaIds, nomeDe]);
  const visiveis = aulas.slice(0, quantas);
  const vazio = folders.length === 0 && trails.length === 0;
  const limpar = () => {
    setBusca("");
    setSituacao("todas");
    setMateria("");
    setBanca("");
  };

  const novaPasta = () => {
    setNome("");
    setCor("vermelho");
    setIcone(null);
    setJanela({ t: "nova" });
  };
  const aoAgir = (acao: "renomear" | "aparencia" | "excluir", f: EstudoFolder) => { setNome(f.name); setCor(f.color); setIcone(f.icon ?? null); setJanela({ t: acao, id: f.id }); };

  const pastaJanela = janela && "id" in janela ? folders.find((f) => f.id === janela.id) : undefined;
  const fecha = useCallback(() => setJanela(null), []);
  const dentro = lugar.pasta ? naGaveta.find((p) => p.id === lugar.pasta) ?? null : null, assunto = dentro && lugar.assunto ? dentro.aulas.find((t) => t.id === lugar.assunto) ?? null : null;
  const inicio = !dentro && !lugar.tudo;
  // a pasta aberta deixou de existir (excluída): volta para as outras
  useEffect(() => { if (lugar.pasta && !dentro) window.history.replaceState(null, "", window.location.pathname); }, [lugar.pasta, dentro]);
  const grade = useRef<HTMLOListElement>(null);
  useEncaixe(grade, lugar.tudo ? visiveis.map((t) => t.id).join() : "");
  const inicial = Math.max(0, naGaveta.findIndex((p) => p.id === pastaInicial));

  const avisos = (
    <>
      {erro && (
        <p role="alert" className="aq-erro" data-testid="erro-pastas">
          {erro} <button type="button" onClick={() => setErro(null)}>Fechar</button>
        </p>
      )}
      {aviso && (
        <p role="status" className="aq-toast" data-testid="aviso-pastas">
          {aviso.conquista ? <Trophy size={18} aria-hidden /> : <CircleCheck size={18} aria-hidden />} <span>{aviso.txt}</span>
          <button type="button" onClick={() => setAviso(null)} aria-label="Fechar aviso"><X size={16} aria-hidden /></button>
        </p>
      )}
    </>
  );

  return (
    <div ref={raiz} className="aq ac" data-testid="meu-estudo" data-lugar={dentro ? "dentro" : lugar.tudo ? "tudo" : "inicio"} data-saindo={saindo ? "" : undefined}>
      <Palco ref={palco} pastas={naCena} inicial={inicial} aberta={dentro?.id ?? null} onEscolher={() => {}} onAbrir={(id) => ir({ ...FORA, pasta: id })} />
      <img className="ac-logo" src="/estudo/acervo/logo.webp" alt="" width={260} height={138} />
      {inicio && <><div className="ac-alto"><Placa /><Desempenho p={dados.painel} /></div>
        <div className="ac-baixo">
          <button type="button" className="ac-nova" onClick={novaPasta}><Plus strokeWidth={2.8} aria-hidden />Nova pasta</button>
          {vazio && <section className="ac-vidro ac-vazio" data-testid="estado-vazio"><h2>Crie sua primeira pasta</h2><p>Uma pasta para cada matéria. Dentro dela ficam os assuntos e, em cada assunto, as aulas.</p><button type="button" className="ac-ir" onClick={novaPasta}>Criar pasta</button><Link href={`${base}/nova-trilha`}>Começar um estudo</Link></section>}
          <Missao origem={dados.missao.origem} itens={dados.missao.itens} />
          <Atalhos onAulas={() => ir({ ...FORA, tudo: true })} />
          {archivedCount > 0 && <Link className="ac-arquivados" href="/trilhas?arquivadas=1">{plural(archivedCount, "estudo arquivado", "estudos arquivados")}<ChevronRight aria-hidden /></Link>}
        </div></>}
      {avisos}
      {dentro && <Dentro m={dentro} assunto={assunto} aulas={dados.aulas} folders={folders} pending={pending} act={act} modo={modo} setModo={setModo} atual={atual} continueHref={continueHref} base={base}
        menu={dentro.pasta ? { renomear: () => aoAgir("renomear", dentro.pasta!), aparencia: () => aoAgir("aparencia", dentro.pasta!), excluir: () => aoAgir("excluir", dentro.pasta!) } : null}
        onVoltar={() => ir(assunto ? { ...FORA, pasta: dentro.id } : FORA)} onAssunto={(id) => ir({ ...FORA, pasta: dentro.id, assunto: id })} />}
      {lugar.tudo && (
        <section className="ac-vidro ac-dentro ac-tudo" aria-labelledby="ac-todas-t">
          <button type="button" className="ac-volta" onClick={() => ir(FORA)}><ArrowLeft aria-hidden />Meu Estudo</button>
          <h2 id="ac-todas-t">Minhas aulas</h2>
          <div className="ac-busca"><label>{buscando ? <LoaderCircle className="ac-gira" aria-hidden /> : <Search aria-hidden />}<input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Assunto ou matéria" aria-label="Buscar pastas, matérias ou aulas" /></label><button type="button" aria-label={`Mais filtros${nFiltros ? ` (${nFiltros} aplicados)` : ""}`} aria-expanded={painel} aria-controls="ac-filtros" onClick={() => setPainel(!painel)}><SlidersHorizontal aria-hidden /></button></div>
          <div className="ac-situacao" role="radiogroup" aria-label="Situação">{(Object.keys(SITUACAO) as Situacao[]).map((k) => <button key={k} type="button" role="radio" aria-checked={situacao === k} onClick={() => setSituacao(k)}>{SITUACAO[k]}</button>)}</div>
          <div id="ac-filtros" className="ac-filtros" hidden={!painel}>
            <Filtro nome="Matéria" ativo={!!materia} icone={<FolderOpen aria-hidden />} rotulo={materia ? nomeDe.get(materia) ?? "Sem pasta" : "Todas as pastas"} valor={materia} onChange={setMateria} opcoes={[["", "Todas as pastas"], ...folders.map((f) => [f.id, f.name] as [string, string]), ...(soltas.length ? [[SOLTAS, "Sem pasta"] as [string, string]] : [])]} />
            <Filtro nome="Banca" ativo={!!banca} icone={<Landmark aria-hidden />} rotulo={banca ? bancas.find(([x]) => x === banca)?.[1] ?? "Banca" : "Todas as bancas"} valor={banca} onChange={setBanca} opcoes={[["", "Todas as bancas"], ...bancas]} />
            <Filtro nome="Ordenar por" icone={<ArrowDownUp aria-hidden />} rotulo={ORDEM[ordem]} valor={ordem} onChange={(v) => setOrdem(v as Ordem)} opcoes={Object.entries(ORDEM)} />
          </div>
          {filtrosAtivos && <p className="ac-aplicados" data-testid="filtros-aplicados" role="status">{plural(aulas.length, "assunto", "assuntos")} {q ? `para “${busca.trim()}”` : "com os filtros"}<button type="button" onClick={limpar}>Limpar</button></p>}
          {!aulas.length ? <div className="ac-nada" data-testid="sem-resultados"><p>{trails.length ? "Nada combina com a busca e os filtros." : "Comece um estudo e ele aparece aqui."}</p></div> : (
            <ol ref={grade} className="ac-assuntos" data-testid="todas-aulas" data-busca={buscando ? "" : undefined}>{visiveis.map((t) => {
              const p = porcento(t.progress.done, t.progress.total), pasta = t.folderId && pastaIds.has(t.folderId) ? t.folderId : SOLTAS;
              return <li key={t.id} data-flip={t.id} data-feita={isStudied(t) ? "" : undefined}><button type="button" onClick={() => ir({ ...FORA, pasta, assunto: t.id })}><span><b>{t.title}</b><small>{nomeDe.get(t.folderId ?? "") ?? "Sem pasta"}, {t.bancaLabel}{t.lastStudiedAt ? `, ${dataCurta(t.lastStudiedAt)}` : ""}</small><span className="ac-barra"><i style={{ width: `${p}%` }} /></span></span><em>{p}%</em><ChevronRight aria-hidden /></button></li>;
            })}</ol>)}
          {aulas.length > quantas && <button type="button" className="ac-mais" onClick={() => setQuantas(quantas + 16)}>Mostrar mais {Math.min(16, aulas.length - quantas)}</button>}
        </section>
      )}

      {janela?.t === "nova" && (
        <Janela titulo="Nova pasta" onClose={fecha}>
          {(fechar) => (
            <form onSubmit={(e) => { e.preventDefault(); act(() => createFolderAction(nome, cor, icone), fechar, `Pasta “${nome.trim()}” criada.`); }} className="aq-form">
              <Previa nome={nome.trim() || "Nome da pasta"} cor={cor} icone={icone} />
              <label htmlFor="aq-nome">Nome da pasta (ex.: a matéria)</label>
              <input id="aq-nome" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} placeholder="Direito Penal" autoComplete="off" required />
              <span className="aq-rotulo">Cor</span>
              <Cores valor={cor} onChange={setCor} />
              <span className="aq-rotulo">Ícone</span>
              <Icones valor={icone} onChange={setIcone} />
              <div className="aq-form-acoes">
                <button type="button" className="aq-tecla aq-osso" onClick={fechar}>Cancelar</button>
                <button type="submit" className="aq-tecla aq-verm" disabled={pending || !nome.trim()}>{pending ? "Criando…" : "Criar pasta"}</button>
              </div>
            </form>
          )}
        </Janela>
      )}
      {janela?.t === "renomear" && pastaJanela && (
        <Janela titulo="Renomear pasta" onClose={fecha}>
          {(fechar) => (
            <form onSubmit={(e) => { e.preventDefault(); act(() => renameFolderAction(pastaJanela.id, nome), fechar, "Pasta renomeada."); }} className="aq-form">
              <label htmlFor="aq-nome">Novo nome</label>
              <input id="aq-nome" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} autoComplete="off" />
              <div className="aq-form-acoes">
                <button type="button" className="aq-tecla aq-osso" onClick={fechar}>Cancelar</button>
                <button type="submit" className="aq-tecla aq-verm" disabled={pending || !nome.trim() || nome.trim() === pastaJanela.name}>{pending ? "Salvando…" : "Salvar"}</button>
              </div>
            </form>
          )}
        </Janela>
      )}
      {janela?.t === "aparencia" && pastaJanela && (
        <Janela titulo={`Cor e ícone — ${pastaJanela.name}`} onClose={fecha}>
          {(fechar) => (
            <div className="aq-form">
              <Previa nome={pastaJanela.name} cor={cor} icone={icone} />
              <span className="aq-rotulo">Cor</span>
              <Cores valor={cor} onChange={setCor} />
              <span className="aq-rotulo">Ícone</span>
              <Icones valor={icone} onChange={setIcone} />
              <div className="aq-form-acoes">
                <button type="button" className="aq-tecla aq-osso" onClick={fechar}>Cancelar</button>
                <button type="button" className="aq-tecla aq-verm" disabled={pending || (cor === pastaJanela.color && icone === (pastaJanela.icon ?? null))} onClick={() => act(() => restyleFolderAction(pastaJanela.id, cor, icone), fechar, "Aparência da pasta atualizada.")}>{pending ? "Salvando…" : "Salvar"}</button>
              </div>
            </div>
          )}
        </Janela>
      )}
      {janela?.t === "excluir" && pastaJanela && (
        <Janela titulo="Excluir pasta" onClose={fecha}>
          {(fechar) => (
            <div className="aq-form">
              <p className="aq-aviso">Excluir a pasta “{pastaJanela.name}”? As aulas não são apagadas: voltam para “Sem pasta”.</p>
              <div className="aq-form-acoes">
                <button type="button" className="aq-tecla aq-osso" onClick={fechar}>Cancelar</button>
                <button type="button" className="aq-tecla aq-verm" disabled={pending} onClick={() => act(() => deleteFolderAction(pastaJanela.id), () => { fechar(); ir(FORA); }, "Pasta excluída. As aulas foram para “Sem pasta”.")}>{pending ? "Excluindo…" : "Excluir pasta"}</button>
              </div>
            </div>
          )}
        </Janela>
      )}
    </div>
  );
}
