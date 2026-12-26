"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import { ArrowDownUp, ArrowRight, ChevronDown, CircleCheck, EllipsisVertical, FolderOpen, Landmark, LoaderCircle, Plus, Search, SlidersHorizontal, Trophy, X } from "lucide-react";
import { callAction } from "@/components/safe-action";
import { isStudied } from "@/app/(app)/trilhas/folder-board";
import { createFolderAction, deleteFolderAction, renameFolderAction, restyleFolderAction, type FolderResult } from "@/app/(app)/trilhas/folder-actions";
import { dataCurta, plural, type EstudoFolder, type EstudoTrail } from "./base";
import { useEncaixe } from "./movimento";
import { Cores, Icones, Janela } from "./janela";
import type { AcaoPasta } from "./pasta-card";
import { PastaAberta } from "./pasta-aberta";
import { Casas, Gaveta, maior, Pasta, type ControleGaveta } from "./arquivo/gaveta";
import { Ritmo } from "./arquivo/ritmo";
import { corDaPasta, corDe, porcento, simboloDe, SOLTAS, somar, TOM, type NaGaveta } from "./arquivo/dados";
import { Viva } from "@/components/concursos-palco/viva";
import "@fontsource-variable/mona-sans/wdth.css";
import "./arquivo/arquivo.css";

export type { EstudoTrail, EstudoFolder } from "./base";
export { PALETA } from "./base";

export interface EstudoTendencia {
  aulasSerie: number[];
  aulasPct30: number | null;
  tempoSemanas: number[];
  tempoVariacao: number | null;
}
interface Props {
  folders: EstudoFolder[];
  trails: EstudoTrail[];
  studySeconds: number;
  continueHref: string | null;
  continueLabel?: string;
  /** Aula (estudo) em andamento: é a lâmina que abre escolhida. */
  atual?: string | null;
  archivedCount: number;
  tendencia?: EstudoTendencia;
  /** Pasta já aberta ao carregar (?pasta=…). */
  pastaInicial?: string | null;
}

type Ordem = "recentes" | "antigas" | "nome" | "progresso";
type Situacao = "todas" | "andamento" | "concluidas" | "novas";
const SITUACAO: Record<Situacao, string> = { todas: "Todas", andamento: "Em andamento", concluidas: "Concluídas", novas: "Não iniciadas" };
const ORDEM: Record<Ordem, string> = { recentes: "Mais recentes", antigas: "Mais antigas", nome: "Nome (A–Z)", progresso: "Maior progresso" };
const PASSO = 8;
const CHAVE_FEITAS = "aprovum:meu-estudo:feitas";

function Filtro({ nome, icone, rotulo, valor, onChange, opcoes, ativo }: { nome: string; icone: React.ReactNode; rotulo: string; valor: string; onChange: (v: string) => void; opcoes: Array<[string, string]>; ativo?: boolean }) {
  return (
    <label className="aq-filtro" data-ativo={ativo ? "" : undefined}>
      {icone}
      <span className="aq-filtro-txt">{rotulo}</span>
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

const pastaDaUrl = () => new URLSearchParams(window.location.search).get("pasta");

export function MeuEstudo({ folders, trails, studySeconds, continueHref, atual = null, archivedCount, tendencia, pastaInicial = null }: Props) {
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
  const [menu, setMenu] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [cor, setCor] = useState("vermelho");
  const [icone, setIcone] = useState<string | null>(null);
  const [aberta, setAberta] = useState<null | { id: string; organizar?: boolean }>(pastaInicial ? { id: pastaInicial } : null);
  const [voltouDe, setVoltouDe] = useState<string | null>(null);
  const [frente, setFrente] = useState<string | null>(null);
  const [quantas, setQuantas] = useState(PASSO);
  const gaveta = useRef<ControleGaveta>(null);
  const [ganhou, setGanhou] = useState<ReadonlySet<string>>(new Set());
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

  // Fecha o menu de três pontos ao tocar fora.
  useEffect(() => {
    if (!menu) return;
    const fecha = (e: Event) => {
      if (!(e.target as HTMLElement).closest?.("[data-me-menu]")) setMenu(null);
    };
    document.addEventListener("pointerdown", fecha);
    return () => document.removeEventListener("pointerdown", fecha);
  }, [menu]);

  // Aviso some sozinho.
  useEffect(() => {
    if (!aviso) return;
    const id = window.setTimeout(() => setAviso(null), 4200);
    return () => window.clearTimeout(id);
  }, [aviso]);

  const rolagem = useRef<number | null>(null);
  const idAberta = useRef<string | null>(pastaInicial);
  useEffect(() => { if (aberta) idAberta.current = aberta.id; }, [aberta]);
  const viajando = useRef(false);
  // Fechar: a página volta para a gaveta, com a mesma pasta na frente e a capa se fechando.
  const fecharPasta = useCallback(() => {
    viajando.current = false;
    flushSync(() => { setVoltouDe(idAberta.current); setFrente(idAberta.current); setAberta(null); });
    if (rolagem.current !== null) window.scrollTo({ top: rolagem.current, behavior: "instant" });
  }, []);

  // Botão "voltar" do aparelho fecha a pasta aberta (a pasta fica na URL: ?pasta=…).
  useEffect(() => {
    const aoVoltar = () => {
      const id = pastaDaUrl();
      if (id) setAberta({ id });
      else fecharPasta();
    };
    window.addEventListener("popstate", aoVoltar);
    return () => window.removeEventListener("popstate", aoVoltar);
  }, [fecharPasta]);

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
    const pastas = new Set<string>();
    for (const t of trails) {
      const d = t.progress.done - (antes[t.id] ?? t.progress.done);
      if (d > 0) {
        novas += d;
        pastas.add(t.folderId ?? SOLTAS);
      }
    }
    if (!novas) return;
    const raf = requestAnimationFrame(() => {
      setGanhou(pastas);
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

  // A gaveta: a pasta da aula em andamento primeiro, depois as mexidas há menos tempo; as aulas soltas ficam no fim.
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
  const iFrente = Math.max(0, naGaveta.findIndex((p) => p.id === frente)), naFrente = naGaveta[iFrente];

  const aulas = useMemo(() => {
    const lista = trails.filter((t) => { const f = t.folderId && pastaIds.has(t.folderId) ? t.folderId : SOLTAS; return (!materia || f === materia) && casa(t, nomeDe.get(f) ?? "Sem pasta"); });
    const p = (t: EstudoTrail) => (t.progress.total ? t.progress.done / t.progress.total : 0);
    const cmp: Record<Ordem, (a: EstudoTrail, b: EstudoTrail) => number> = {
      recentes: (a, b) => b.updatedAt.localeCompare(a.updatedAt), antigas: (a, b) => a.updatedAt.localeCompare(b.updatedAt), nome: (a, b) => a.title.localeCompare(b.title, "pt-BR"), progresso: (a, b) => p(b) - p(a),
    };
    return lista.sort(cmp[ordem]);
  }, [trails, materia, ordem, casa, pastaIds, nomeDe]);
  const visiveis = aulas.slice(0, quantas);
  const corDaAula = useMemo(() => new Map(folders.map((f) => [f.id, corDaPasta(f)])), [folders]);
  const vazio = folders.length === 0 && trails.length === 0;
  const total = trails.length;
  const concluidas = trails.filter(isStudied).length;
  const limpar = () => {
    setBusca("");
    setSituacao("todas");
    setMateria("");
    setBanca("");
  };

  const abrir = useCallback((id: string, organizar?: boolean) => {
    if (viajando.current) return;
    viajando.current = true;
    rolagem.current = window.scrollY;
    window.history.pushState(null, "", `?pasta=${encodeURIComponent(id)}`);
    const troca = () => { flushSync(() => setAberta({ id, organizar })); window.scrollTo({ top: 0, behavior: "instant" }); viajando.current = false; };
    if (organizar || !gaveta.current) troca(); else gaveta.current.abrir(id, troca);
  }, []);
  const voltar = useCallback(() => {
    if (pastaDaUrl() && window.history.length > 1) return window.history.back();
    fecharPasta();
  }, [fecharPasta]);

  const novaPasta = () => {
    setNome("");
    setCor("vermelho");
    setIcone(null);
    setJanela({ t: "nova" });
  };
  const aoAgir = useCallback(
    (acao: AcaoPasta, f: EstudoFolder) => {
      setMenu(null);
      if (acao === "abrir") return abrir(f.id);
      if (acao === "organizar") return abrir(f.id, true);
      setNome(f.name);
      setCor(f.color);
      setIcone(f.icon ?? null);
      setJanela({ t: acao, id: f.id });
    },
    [abrir],
  );

  const pastaJanela = janela && "id" in janela ? folders.find((f) => f.id === janela.id) : undefined;
  const fecha = useCallback(() => setJanela(null), []);
  const pastaAberta = aberta && aberta.id !== SOLTAS ? folders.find((f) => f.id === aberta.id) : undefined;
  const mostrandoPasta = !!aberta && (aberta.id === SOLTAS || !!pastaAberta);
  const grade = useRef<HTMLOListElement>(null);
  useEncaixe(grade, mostrandoPasta ? "" : visiveis.map((t) => t.id).join());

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

  if (mostrandoPasta && aberta)
    return (
      <div ref={raiz} className="aq" data-testid="meu-estudo">
        {avisos}
        <PastaAberta
          key={aberta.id}
          pasta={pastaAberta ?? null}
          aulas={pastaAberta ? trails.filter((t) => t.folderId === pastaAberta.id) : soltas}
          folders={folders}
          pending={pending}
          modoInicial={aberta.organizar ? "organizar" : "ver"}
          act={act}
          onVoltar={voltar}
          atual={atual}
          continueHref={continueHref}
        />
      </div>
    );

  const prox = naFrente?.proxima, hrefProx = prox ? (prox.id === atual && continueHref ? continueHref : `/trilhas/${prox.id}`) : null;
  return (
    <div ref={raiz} className="aq" data-testid="meu-estudo">
      <section className="aq-hero" aria-labelledby="aq-titulo">
        <div className="aq-topo">
          <h1 id="aq-titulo"><Viva texto="Meu Estudo" de={58} ponto={false} /></h1>
          <button type="button" className="aq-tecla aq-osso" onClick={novaPasta} aria-label="Nova pasta"><Plus aria-hidden /> Pasta</button>
        </div>
        <Gaveta ref={gaveta} pastas={naGaveta} inicial={iFrente} fechando={voltouDe} ganhou={ganhou} onEscolher={(k) => { setMenu(null); setFrente(naGaveta[k]?.id ?? null); }} onAbrir={abrir} />
        {naFrente && (
          <div className="aq-acoes">
            {hrefProx ? <Link href={hrefProx} className="aq-tecla aq-verm aq-larga" data-testid="palco-continuar" aria-label={`${prox!.progress.done > 0 ? "Continuar" : "Começar"}: ${prox!.title}`}><b>{prox!.progress.done > 0 ? "Continuar" : "Começar"}</b><span key={prox!.id}>{prox!.title}</span></Link>
              : naFrente.aulas.length ? <button type="button" className="aq-tecla aq-verm aq-larga" onClick={() => abrir(naFrente.id)}><b>Rever</b><span>Todas as aulas desta pasta estão concluídas</span></button>
              : <Link href="/nova-trilha" className="aq-tecla aq-verm aq-larga"><b>Novo estudo</b><span>Esta pasta ainda não tem aulas</span></Link>}
            <button type="button" className="aq-tecla aq-osso aq-quadra" onClick={() => abrir(naFrente.id)} aria-label={`Ver as aulas de ${naFrente.nome}`}><FolderOpen aria-hidden /></button>
            {naFrente.pasta && (
              <div className="aq-menu" data-me-menu>
                <button type="button" className="aq-tecla aq-osso aq-quadra" aria-label={`Ações da pasta ${naFrente.nome}`} aria-haspopup="menu" aria-expanded={menu === naFrente.id} onClick={() => setMenu(menu === naFrente.id ? null : naFrente.id)}><EllipsisVertical aria-hidden /></button>
                {menu === naFrente.id && (
                  <div className="aq-menu-lista" role="menu">
                    <button role="menuitem" type="button" onClick={() => aoAgir("renomear", naFrente.pasta!)}>Renomear pasta</button>
                    <button role="menuitem" type="button" onClick={() => aoAgir("aparencia", naFrente.pasta!)}>Alterar cor e ícone</button>
                    <button role="menuitem" type="button" onClick={() => aoAgir("organizar", naFrente.pasta!)}>Organizar aulas</button>
                    <button role="menuitem" type="button" className="aq-perigo" onClick={() => aoAgir("excluir", naFrente.pasta!)}>Excluir pasta</button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
        {vazio && <div className="aq-acoes"><button type="button" className="aq-tecla aq-verm aq-larga" onClick={novaPasta}><b>Criar pasta</b><span>Uma para cada matéria</span></button></div>}
      </section>
      {avisos}

      {vazio ? (
        <section className="aq-vazio" data-testid="estado-vazio">
          <h2>Crie sua primeira pasta</h2>
          <p>As pastas ficam nesta gaveta, e cada aula que você estuda enche a dela. Se preferir, comece por um estudo e organize depois.</p>
          <div><Link href="/nova-trilha" className="aq-tecla aq-osso">Começar um estudo</Link></div>
        </section>
      ) : (
        <>
          <Ritmo semanas={tendencia?.tempoSemanas ?? []} total={studySeconds} aulas={total} concluidas={concluidas} aulasPct30={tendencia?.aulasPct30} tempoVariacao={tendencia?.tempoVariacao} />
          <section className="aq-todas" aria-labelledby="aq-todas-t">
            <h2 id="aq-todas-t">Todas as aulas</h2>
            <div className="aq-busca">
              <label>
                {buscando ? <LoaderCircle className="aq-gira" aria-hidden /> : <Search aria-hidden />}
                <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar aula ou matéria" aria-label="Buscar pastas, matérias ou aulas" />
              </label>
              <button type="button" aria-label={`Mais filtros${nFiltros ? ` (${nFiltros} aplicados)` : ""}`} aria-expanded={painel} aria-controls="aq-filtros" onClick={() => setPainel(!painel)}><SlidersHorizontal aria-hidden /></button>
            </div>
            <div className="aq-situacao" role="radiogroup" aria-label="Situação">
              {(Object.keys(SITUACAO) as Situacao[]).map((k) => <button key={k} type="button" role="radio" aria-checked={situacao === k} onClick={() => setSituacao(k)}>{SITUACAO[k]}</button>)}
            </div>
            <div id="aq-filtros" className="aq-filtros" hidden={!painel}>
              <Filtro nome="Matéria" ativo={!!materia} icone={<FolderOpen aria-hidden />} rotulo={materia ? nomeDe.get(materia) ?? "Sem pasta" : "Todas as pastas"} valor={materia} onChange={setMateria} opcoes={[["", "Todas as pastas"], ...folders.map((f) => [f.id, f.name] as [string, string]), ...(soltas.length ? [[SOLTAS, "Sem pasta"] as [string, string]] : [])]} />
              <Filtro nome="Banca" ativo={!!banca} icone={<Landmark aria-hidden />} rotulo={banca ? bancas.find(([s]) => s === banca)?.[1] ?? "Banca" : "Todas as bancas"} valor={banca} onChange={setBanca} opcoes={[["", "Todas as bancas"], ...bancas]} />
              <Filtro nome="Ordenar por" icone={<ArrowDownUp aria-hidden />} rotulo={ORDEM[ordem]} valor={ordem} onChange={(v) => setOrdem(v as Ordem)} opcoes={Object.entries(ORDEM)} />
            </div>
            {filtrosAtivos && (
              <p className="aq-aplicados" data-testid="filtros-aplicados" role="status">
                {plural(aulas.length, "aula", "aulas")} {q ? `para “${busca.trim()}”` : "com os filtros"}
                <button type="button" onClick={limpar}>Limpar filtros</button>
              </p>
            )}
            {!aulas.length ? (
              <div className="aq-nada" data-testid="sem-resultados"><h3>{trails.length ? "Nada encontrado" : "Nenhuma aula ainda"}</h3><p>{trails.length ? "Nenhuma aula combina com a busca e os filtros." : "Comece um estudo e ele aparece aqui."}</p></div>
            ) : (
              <ol ref={grade} className="aq-lista" data-testid="todas-aulas" data-busca={buscando ? "" : undefined}>
                {visiveis.map((t) => {
                  const p = porcento(t.progress.done, t.progress.total), c = TOM[corDaAula.get(t.folderId ?? "") ?? "cinza"];
                  return (
                    <li key={t.id} data-flip={t.id} data-estudado={isStudied(t) ? "sim" : undefined} style={{ "--pc": c.c, "--pl": c.l } as React.CSSProperties}>
                      <Link href={t.id === atual && continueHref ? continueHref : `/trilhas/${t.id}`}>
                        <span className="aq-lista-pct"><b>{p}</b>%</span>
                        <span className="aq-lista-t"><b>{t.title}</b><small>{nomeDe.get(t.folderId ?? "") ?? "Sem pasta"}, {t.bancaLabel}{t.lastStudiedAt ? `, ${dataCurta(t.lastStudiedAt)}` : ""}</small><Casas feitas={t.progress.done} partes={t.progress.total} /></span>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            )}
            {aulas.length > quantas && <button type="button" className="aq-tecla aq-osso aq-mais" onClick={() => setQuantas(quantas + 16)}>Mostrar mais {Math.min(16, aulas.length - quantas)}</button>}
          </section>
        </>
      )}

      <nav className="aq-fim" aria-label="Mais do seu estudo">
        <Link href="/desempenho">Ver meu desempenho <ArrowRight aria-hidden /></Link>
        {archivedCount > 0 && <Link href="/trilhas?arquivadas=1">{plural(archivedCount, "estudo arquivado", "estudos arquivados")} <ArrowRight aria-hidden /></Link>}
      </nav>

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
                <button type="button" className="aq-tecla aq-verm" disabled={pending} onClick={() => act(() => deleteFolderAction(pastaJanela.id), fechar, "Pasta excluída. As aulas foram para “Sem pasta”.")}>{pending ? "Excluindo…" : "Excluir pasta"}</button>
              </div>
            </div>
          )}
        </Janela>
      )}
    </div>
  );
}
