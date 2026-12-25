"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import { ArrowDownUp, ArrowRight, BookOpen, ChevronDown, CircleCheck, Landmark, LoaderCircle, Plus, Search, SlidersHorizontal, Trophy, X } from "lucide-react";
import { callAction } from "@/components/safe-action";
import { isStudied } from "@/app/(app)/trilhas/folder-board";
import { createFolderAction, deleteFolderAction, renameFolderAction, restyleFolderAction, type FolderResult } from "@/app/(app)/trilhas/folder-actions";
import { COR, plural, type EstudoFolder, type EstudoTrail } from "./base";
import { comTransicao, useEncaixe } from "./movimento";
import { corDaPasta, Palco } from "./palco";
import { Cores, Icones, Janela } from "./janela";
import type { AcaoPasta } from "./pasta-card";
import { cenaDa, PastaVidroCard } from "./pasta-vidro-card";
import { PastaAberta } from "./pasta-aberta";
import { FundoArte } from "@/components/fundo/fundo-arte";
import { CenaVidro } from "./laminas/cena-vidro";
import { semMovimento } from "./laminas/motor";
import "@fontsource-variable/archivo/wdth.css";
import "./laminario.css";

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
const SOLTAS = "sem-pasta";
const CHAVE_FEITAS = "aprovum:meu-estudo:feitas";

function Filtro({ nome, icone, rotulo, valor, onChange, opcoes, ativo }: { nome: string; icone: React.ReactNode; rotulo: string; valor: string; onChange: (v: string) => void; opcoes: Array<[string, string]>; ativo?: boolean }) {
  return (
    <label className="lm-filtro" data-ativo={ativo ? "" : undefined}>
      {icone}
      <span className="lm-filtro-txt">{rotulo}</span>
      <ChevronDown size={15} aria-hidden />
      <select value={valor} onChange={(e) => onChange(e.target.value)} aria-label={nome}>
        {opcoes.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}

/** A pasta de verdade, com a cor e o ícone escolhidos, antes de salvar. */
function Previa({ nome, cor, icone }: { nome: string; cor: string; icone: string | null }) {
  const main = corDaPasta({ id: "", name: nome, color: cor });
  return (
    <div className="lm-previa" style={{ "--c": COR(cor).main } as React.CSSProperties} data-testid="previa-pasta" aria-label="Pré-visualização da pasta">
      <CenaVidro cena={cenaDa(nome, icone)} cor={main} luz={0.8} />
      <b>{nome}</b>
    </div>
  );
}

/** Mosaico: a pasta mais recente abre a grade em tamanho maior e a última completa a linha, para nunca sobrar buraco. */
const larguras = (n: number, i: number) => ({
  m: i === 0 || (i === n - 1 && n % 2 === 0),
  d: n === 1 ? 3 : i === 0 && n % 3 !== 0 ? 2 : i === n - 1 && n % 3 === 1 ? 2 : 1,
});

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
  const [vt, setVt] = useState<string | null>(null);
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
  const [abrindo, setAbrindo] = useState<string | null>(null);
  // Fechar: o palco da pasta encolhe e volta a ser a pasta, no mesmo lugar da grade de onde saiu.
  const fecharPasta = useCallback(() => {
    const id = idAberta.current;
    comTransicao(() => {
      flushSync(() => { setVt(id); setAberta(null); });
      if (rolagem.current !== null) window.scrollTo({ top: rolagem.current, behavior: "instant" });
    }, () => setVt(null));
  }, []);

  // Botão "voltar" do aparelho fecha a pasta aberta (a pasta fica na URL: ?pasta=…).
  useEffect(() => {
    const aoVoltar = () => {
      const id = pastaDaUrl();
      if (id) comTransicao(() => flushSync(() => { setVt(id); setAberta({ id }); }));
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

  const cartoes = useMemo(() => {
    const lista = folders
      .filter((f) => !materia || f.id === materia)
      .map((f) => {
        const todas = trails.filter((t) => t.folderId === f.id);
        const nomeCasa = !!q && f.name.toLowerCase().includes(q) && !banca && situacao === "todas";
        const usadas = nomeCasa ? todas : todas.filter((t) => casa(t, f.name));
        const feitas = usadas.reduce((s, t) => s + t.progress.done, 0);
        const total = usadas.reduce((s, t) => s + t.progress.total, 0);
        const recente = usadas.reduce((m, t) => (t.updatedAt > m ? t.updatedAt : m), "");
        const proxima = usadas.find((t) => !isStudied(t))?.title ?? null;
        return { f, proxima, aulas: usadas.length, feitas, partes: total, pct: total ? Math.round((feitas / total) * 100) : 0, recente, mostrar: usadas.length > 0 || !filtrosAtivos || nomeCasa };
      })
      .filter((c) => c.mostrar);
    const cmp: Record<Ordem, (a: (typeof lista)[number], b: (typeof lista)[number]) => number> = {
      recentes: (a, b) => b.recente.localeCompare(a.recente),
      antigas: (a, b) => (a.recente || "~").localeCompare(b.recente || "~"),
      nome: (a, b) => a.f.name.localeCompare(b.f.name, "pt-BR"),
      progresso: (a, b) => b.pct - a.pct,
    };
    return lista.sort(cmp[ordem]);
  }, [folders, trails, q, situacao, materia, banca, ordem, casa, filtrosAtivos]);

  const soltasFiltradas = soltas.filter((t) => casa(t, "Sem pasta"));
  const mostrarSoltas = !materia && (!filtrosAtivos || soltasFiltradas.length > 0);
  const vazio = folders.length === 0 && trails.length === 0;
  // No fichário: a aula em andamento primeiro, depois as outras, com as da mesma pasta juntas.
  const naOrdem = useMemo(() => {
    const pos = new Map(folders.map((f, i) => [f.id, i]));
    const da = trails.find((t) => t.id === atual)?.folderId ?? null;
    const peso = (t: EstudoTrail) => (atual && t.folderId === da ? -1 : (pos.get(t.folderId ?? "") ?? 999));
    return [...trails].sort((a, b) => peso(a) - peso(b));
  }, [trails, folders, atual]);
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
    // o bolso tomba e as lâminas sobem; no auge, a pasta cresce e vira o palco
    flushSync(() => { setAbrindo(id); setVt(id); });
    window.setTimeout(() => {
      comTransicao(() => {
        flushSync(() => { setAberta({ id, organizar }); setAbrindo(null); });
        const topo = raiz.current;
        if (topo) window.scrollTo({ top: Math.max(0, topo.getBoundingClientRect().top + window.scrollY - 90), behavior: "instant" });
      }, () => { viajando.current = false; setVt(null); });
    }, semMovimento() ? 0 : 300);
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
  const grade = useRef<HTMLDivElement>(null);
  useEncaixe(grade, mostrandoPasta ? "" : cartoes.map((c) => c.f.id).join());

  const avisos = (
    <>
      {erro && (
        <p role="alert" className="lm-erro" data-testid="erro-pastas">
          {erro} <button type="button" onClick={() => setErro(null)}>Fechar</button>
        </p>
      )}
      {aviso && (
        <p role="status" className="lm-toast" data-testid="aviso-pastas">
          {aviso.conquista ? <Trophy size={18} aria-hidden /> : <CircleCheck size={18} aria-hidden />} <span>{aviso.txt}</span>
          <button type="button" onClick={() => setAviso(null)} aria-label="Fechar aviso"><X size={16} aria-hidden /></button>
        </p>
      )}
    </>
  );

  if (mostrandoPasta && aberta)
    return (
      <div ref={raiz} className="lm" data-testid="meu-estudo">
        {/* dentro da pasta, o lugar é o da matéria, na cor dela */}
        <FundoArte arte={pastaAberta ? cenaDa(pastaAberta.name, pastaAberta.icon) : "estudo"} cor={pastaAberta ? corDaPasta(pastaAberta) : undefined} />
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
          vt={vt === aberta.id}
        />
      </div>
    );

  return (
    <div ref={raiz} className="lm" data-testid="meu-estudo">
        <FundoArte arte="estudo" />
      <Palco id="lm-titulo" titulo={<h1 id="lm-titulo">Meu <b>Estudo</b></h1>} trails={naOrdem} folders={folders} atual={atual} continueHref={continueHref}
        leituras={{ total, concluidas, segundos: studySeconds, aulasPct30: tendencia?.aulasPct30, tempoVariacao: tendencia?.tempoVariacao }} />

      {vazio ? (
        <section className="lm-vazio" data-testid="estado-vazio">
          <div className="lm-vazio-cena"><CenaVidro cena="livro" cor="#e10600" luz={0.8} larga /></div>
          <h2>Crie sua primeira pasta</h2>
          <p>Uma para cada matéria. Cada parte de aula vira uma lâmina, e ela acende quando você estuda.</p>
          <div className="lm-acoes">
            <button type="button" className="lm-pilula lm-forte" onClick={novaPasta}><Plus size={19} strokeWidth={2.4} aria-hidden /> Criar pasta</button>
            <Link href="/nova-trilha" className="lm-pilula">Começar um estudo</Link>
          </div>
        </section>
      ) : (
        <>
          <header className="lm-cab">
            <h2>Suas pastas</h2>
            <button type="button" className="lm-pilula lm-forte" onClick={novaPasta}><Plus size={19} strokeWidth={2.4} aria-hidden /> Nova pasta</button>
          </header>

          <div className="lm-ferramentas">
            <div className="lm-barra">
              <label className="lm-busca">
                {buscando ? <LoaderCircle size={20} className="lm-gira" aria-hidden /> : <Search size={20} aria-hidden />}
                <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar pasta ou aula" aria-label="Buscar pastas, matérias ou aulas" />
              </label>
              <button type="button" className="lm-ajustes" aria-label={`Mais filtros${nFiltros ? ` (${nFiltros} aplicados)` : ""}`} aria-expanded={painel} aria-controls="lm-filtros" onClick={() => setPainel(!painel)}><SlidersHorizontal size={20} aria-hidden /></button>
            </div>
            <div className="lm-situacao" role="radiogroup" aria-label="Situação">
              {(Object.keys(SITUACAO) as Situacao[]).map((k) => <button key={k} type="button" role="radio" aria-checked={situacao === k} onClick={() => setSituacao(k)}>{SITUACAO[k]}</button>)}
            </div>
            <div id="lm-filtros" className="lm-filtros" hidden={!painel}>
              <Filtro nome="Matéria" ativo={!!materia} icone={<BookOpen size={18} aria-hidden />} rotulo={materia ? nomeDe.get(materia) ?? "Matéria" : "Todas as pastas"} valor={materia} onChange={setMateria} opcoes={[["", "Todas as pastas"], ...folders.map((f) => [f.id, f.name] as [string, string])]} />
              <Filtro nome="Banca" ativo={!!banca} icone={<Landmark size={18} aria-hidden />} rotulo={banca ? bancas.find(([s]) => s === banca)?.[1] ?? "Banca" : "Todas as bancas"} valor={banca} onChange={setBanca} opcoes={[["", "Todas as bancas"], ...bancas]} />
              <Filtro nome="Ordenar por" icone={<ArrowDownUp size={18} aria-hidden />} rotulo={ORDEM[ordem]} valor={ordem} onChange={(v) => setOrdem(v as Ordem)} opcoes={Object.entries(ORDEM)} />
            </div>
            {filtrosAtivos && (
              <p className="lm-aplicados" data-testid="filtros-aplicados" role="status">
                {plural(cartoes.length, "pasta", "pastas")} {q ? `para “${busca.trim()}”` : "com os filtros"}
                <button type="button" onClick={limpar}>Limpar filtros</button>
              </p>
            )}
          </div>

          {avisos}

          {cartoes.length === 0 && (!mostrarSoltas || soltas.length === 0) ? (
            <div className="lm-nada" data-testid="sem-resultados">
              <h2>Nada encontrado</h2>
              <p>Nenhuma pasta ou aula combina com a busca e os filtros.</p>
              <button type="button" onClick={limpar} className="lm-pilula">Limpar filtros</button>
            </div>
          ) : (
            <div ref={grade} className="lm-grade" data-busca={buscando ? "" : undefined}>
              {cartoes.map(({ f, aulas, feitas, partes, proxima }, i) => (
                <PastaVidroCard key={f.id} pasta={f} aulas={aulas} feitas={feitas} partes={partes} proxima={proxima} indice={i} largaM={larguras(cartoes.length, i).m} largaD={larguras(cartoes.length, i).d} menuAberto={menu === f.id} abrindo={abrindo === f.id} vt={vt === f.id} ganhou={ganhou.has(f.id)} onMenu={setMenu} onAcao={aoAgir} />
              ))}
            </div>
          )}

          {mostrarSoltas && soltas.length > 0 && (
            <section className="lm-soltas" aria-label="Aulas sem pasta" data-testid="sem-pasta" style={{ viewTransitionName: vt === SOLTAS ? "lm-pasta-vt" : undefined } as React.CSSProperties}>
              <span className="lm-maco" aria-hidden>{soltas.slice(0, 5).map((t) => <i key={t.id} data-ok={isStudied(t) ? "" : undefined} />)}</span>
              <div><h3>Sem pasta</h3><p>{plural(soltas.length, "aula espera", "aulas esperam")} um lugar</p></div>
              <span className="lm-seta" aria-hidden><ArrowRight size={20} strokeWidth={2.4} /></span>
              <button type="button" className="lm-area" onClick={() => abrir(SOLTAS)} aria-label={`Ver ${plural(soltas.length, "aula", "aulas")} sem pasta`} />
            </section>
          )}
        </>
      )}

      {vazio && avisos}
      <nav className="lm-fim" aria-label="Mais do seu estudo">
        <Link href="/desempenho">Ver meu desempenho <ArrowRight size={18} strokeWidth={2.4} aria-hidden /></Link>
        {archivedCount > 0 && <Link href="/trilhas?arquivadas=1">{plural(archivedCount, "estudo arquivado", "estudos arquivados")} <ArrowRight size={18} strokeWidth={2.4} aria-hidden /></Link>}
      </nav>

      {janela?.t === "nova" && (
        <Janela titulo="Nova pasta" onClose={fecha}>
          {(fechar) => (
            <form onSubmit={(e) => { e.preventDefault(); act(() => createFolderAction(nome, cor, icone), fechar, `Pasta “${nome.trim()}” criada.`); }} className="lm-form">
              <Previa nome={nome.trim() || "Nome da pasta"} cor={cor} icone={icone} />
              <label htmlFor="lm-nome">Nome da pasta (ex.: a matéria)</label>
              <input id="lm-nome" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} placeholder="Direito Penal" autoComplete="off" required />
              <span className="lm-rotulo">Cor</span>
              <Cores valor={cor} onChange={setCor} />
              <span className="lm-rotulo">Ícone</span>
              <Icones valor={icone} onChange={setIcone} />
              <div className="lm-form-acoes">
                <button type="button" className="lm-pilula" onClick={fechar}>Cancelar</button>
                <button type="submit" className="lm-pilula lm-forte" disabled={pending || !nome.trim()}>{pending ? "Criando…" : "Criar pasta"}</button>
              </div>
            </form>
          )}
        </Janela>
      )}
      {janela?.t === "renomear" && pastaJanela && (
        <Janela titulo="Renomear pasta" onClose={fecha}>
          {(fechar) => (
            <form onSubmit={(e) => { e.preventDefault(); act(() => renameFolderAction(pastaJanela.id, nome), fechar, "Pasta renomeada."); }} className="lm-form">
              <label htmlFor="lm-nome">Novo nome</label>
              <input id="lm-nome" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} autoComplete="off" />
              <div className="lm-form-acoes">
                <button type="button" className="lm-pilula" onClick={fechar}>Cancelar</button>
                <button type="submit" className="lm-pilula lm-forte" disabled={pending || !nome.trim() || nome.trim() === pastaJanela.name}>{pending ? "Salvando…" : "Salvar"}</button>
              </div>
            </form>
          )}
        </Janela>
      )}
      {janela?.t === "aparencia" && pastaJanela && (
        <Janela titulo={`Cor e ícone — ${pastaJanela.name}`} onClose={fecha}>
          {(fechar) => (
            <div className="lm-form">
              <Previa nome={pastaJanela.name} cor={cor} icone={icone} />
              <span className="lm-rotulo">Cor</span>
              <Cores valor={cor} onChange={setCor} />
              <span className="lm-rotulo">Ícone</span>
              <Icones valor={icone} onChange={setIcone} />
              <div className="lm-form-acoes">
                <button type="button" className="lm-pilula" onClick={fechar}>Cancelar</button>
                <button type="button" className="lm-pilula lm-forte" disabled={pending || (cor === pastaJanela.color && icone === (pastaJanela.icon ?? null))} onClick={() => act(() => restyleFolderAction(pastaJanela.id, cor, icone), fechar, "Aparência da pasta atualizada.")}>{pending ? "Salvando…" : "Salvar"}</button>
              </div>
            </div>
          )}
        </Janela>
      )}
      {janela?.t === "excluir" && pastaJanela && (
        <Janela titulo="Excluir pasta" onClose={fecha}>
          {(fechar) => (
            <div className="lm-form">
              <p className="lm-aviso">Excluir a pasta “{pastaJanela.name}”? As aulas não são apagadas: voltam para “Sem pasta”.</p>
              <div className="lm-form-acoes">
                <button type="button" className="lm-pilula" onClick={fechar}>Cancelar</button>
                <button type="button" className="lm-pilula lm-excluir" disabled={pending} onClick={() => act(() => deleteFolderAction(pastaJanela.id), fechar, "Pasta excluída. As aulas foram para “Sem pasta”.")}>{pending ? "Excluindo…" : "Excluir pasta"}</button>
              </div>
            </div>
          )}
        </Janela>
      )}
    </div>
  );
}
