"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import { BookOpen, Calendar, ChartColumn, ChevronDown, ChevronRight, CircleCheck, Landmark, Layers, LoaderCircle, Plus, Search, SlidersHorizontal, Target, Trophy, X } from "lucide-react";
import { callAction } from "@/components/safe-action";
import { isStudied } from "@/app/(app)/trilhas/folder-board";
import { createFolderAction, deleteFolderAction, renameFolderAction, restyleFolderAction, type FolderResult } from "@/app/(app)/trilhas/folder-actions";
import { COR, glifoDa, PastaIcone, plural, type EstudoFolder, type EstudoTrail } from "./base";
import { comTransicao, useEncaixe, useRevelar } from "./movimento";
import { FundoAprovum } from "@/components/ui/fundo-aprovum";
import "@/components/ui/borda-viva.css";
import { EstudoHero } from "./hero";
import { EstudoIndicadores } from "./indicadores";
import { Cores, Icones, Janela } from "./janela";
import { PastaCard, type AcaoPasta } from "./pasta-card";
import { PastaAberta } from "./pasta-aberta";
import { mergulhar, nascerPronta, pousar, pronta } from "./pasta-3d/palco";
import { papelDe, svgDe } from "./pasta-3d/cena-pasta";
import "./meu-estudo.css";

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
  continueLabel: string;
  archivedCount: number;
  tendencia?: EstudoTendencia;
  /** Pasta já aberta ao carregar (?pasta=…). */
  pastaInicial?: string | null;
}

type Ordem = "recentes" | "antigas" | "nome" | "progresso";
type Situacao = "todas" | "andamento" | "concluidas" | "novas";
const SITUACAO: Record<Situacao, string> = { todas: "Todas as aulas", andamento: "Em andamento", concluidas: "Concluídas", novas: "Não iniciadas" };
const ORDEM: Record<Ordem, string> = { recentes: "Mais recentes", antigas: "Mais antigas", nome: "Nome (A–Z)", progresso: "Maior progresso" };
const SOLTAS = "sem-pasta";
const CHAVE_FEITAS = "aprovum:meu-estudo:feitas";

function Filtro({ nome, icone, rotulo, valor, onChange, opcoes, ativo }: { nome: string; icone: React.ReactNode; rotulo: string; valor: string; onChange: (v: string) => void; opcoes: Array<[string, string]>; ativo?: boolean }) {
  return (
    <label className={`me-filtro${ativo ? " me-filtro-ativo" : ""}`}>
      {icone}
      <span className="me-filtro-txt">{rotulo}</span>
      <ChevronDown size={15} aria-hidden />
      <select value={valor} onChange={(e) => onChange(e.target.value)} aria-label={nome}>
        {opcoes.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}

const pastaDaUrl = () => new URLSearchParams(window.location.search).get("pasta");

export function MeuEstudo({ folders, trails, studySeconds, continueHref, continueLabel, archivedCount, tendencia, pastaInicial = null }: Props) {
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
  // Fechar: o cabeçalho volta a ser a capa, no mesmo lugar da grade de onde saiu.
  const viajando = useRef(false);
  const fecharPasta = useCallback(() => {
    const id = idAberta.current;
    const troca = () => {
      nascerPronta([...document.querySelectorAll("[data-ids]")].flatMap((e) => (e as HTMLElement).dataset.ids!.split(",")));
      flushSync(() => { setVt(id === SOLTAS ? id : null); setAberta(null); });
      if (rolagem.current !== null) window.scrollTo({ top: rolagem.current, behavior: "instant" });
    };
    const molde = document.querySelector<HTMLElement>(".fa-topo [data-palco] [hidden] svg");
    const p = folders.find((f) => f.id === id);
    if (id && p && molde && !viajando.current && document.querySelector('.fa-topo[data-3d="sim"]')) {
      const aulas = trails.filter((t) => t.folderId === id);
      viajando.current = true;
      void pousar(id, papelDe(p.color, svgDe(molde), aulas.find((t) => !isStudied(t))?.title ?? null, Math.min(3, Math.max(1, aulas.length)), "cartao"), troca).finally(() => { viajando.current = false; });
      return;
    }
    comTransicao(troca, () => setVt(null));
  }, [folders, trails]);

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
        return { f, proxima, aulas: usadas.length, pct: total ? Math.round((feitas / total) * 100) : 0, recente, mostrar: usadas.length > 0 || !filtrosAtivos || nomeCasa };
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
    rolagem.current = window.scrollY;
    const troca = () => {
      flushSync(() => setAberta({ id, organizar }));
      const topo = raiz.current;
      if (topo) window.scrollTo({ top: Math.max(0, topo.getBoundingClientRect().top + window.scrollY - 90), behavior: "instant" });
    };
    window.history.pushState(null, "", `?pasta=${encodeURIComponent(id)}`);
    // com cena 3D, a câmera mergulha na folha; sem ela (ou nas aulas soltas), a transição simples
    if (pronta(id)) {
      viajando.current = true;
      void mergulhar(id, troca).finally(() => { viajando.current = false; });
      return;
    }
    flushSync(() => setVt(id));
    comTransicao(troca);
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
  useRevelar(raiz, `${mostrandoPasta}|${cartoes.length}`);
  useEncaixe(grade, mostrandoPasta ? "" : cartoes.map((c) => c.f.id).join());

  const avisos = (
    <>
      {erro && (
        <p role="alert" className="me-erro" data-testid="erro-pastas">
          {erro} <button type="button" onClick={() => setErro(null)}>Fechar</button>
        </p>
      )}
      {aviso && (
        <p role="status" className={`me-toast${aviso.conquista ? " me-toast-conquista" : ""}`} data-testid="aviso-pastas">
          {aviso.conquista ? <Trophy size={18} aria-hidden /> : <CircleCheck size={18} aria-hidden />} <span>{aviso.txt}</span>
          <button type="button" onClick={() => setAviso(null)} aria-label="Fechar aviso"><X size={16} aria-hidden /></button>
        </p>
      )}
    </>
  );

  if (mostrandoPasta && aberta)
    return (
      <div ref={raiz} className="me me-v2" data-testid="meu-estudo" data-ids={folders.map((f) => f.id).join()}>
        <FundoAprovum />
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
        />
      </div>
    );

  return (
    <div ref={raiz} className="me me-v2" data-testid="meu-estudo" data-ids={folders.map((f) => f.id).join()}>
        <FundoAprovum />
      <EstudoHero continueHref={continueHref} continueLabel={continueLabel} />

      <h2 className="fd-titulo">Seu progresso</h2>
      <EstudoIndicadores total={total} concluidas={concluidas} studySeconds={studySeconds} aulasSerie={tendencia?.aulasSerie} aulasPct30={tendencia?.aulasPct30} tempoSemanas={tendencia?.tempoSemanas} tempoVariacao={tendencia?.tempoVariacao} />

      <header className="fd-topo">
        <h2 className="fd-titulo">Suas pastas</h2>
        <button type="button" className="fd-nova" onClick={novaPasta}><Plus size={18} strokeWidth={2.6} aria-hidden /> Nova pasta</button>
      </header>
      <div className="me-ferramentas">
        <label className="me-busca">
          {buscando ? <LoaderCircle size={18} className="me-gira" aria-hidden /> : <Search size={18} aria-hidden />}
          <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar pastas, matérias ou aulas…" aria-label="Buscar pastas, matérias ou aulas" />
        </label>
        <button type="button" className="me-ajustes" aria-label={`Filtros${nFiltros ? ` (${nFiltros} aplicados)` : ""}`} aria-expanded={painel} aria-controls="me-filtros" onClick={() => setPainel(!painel)}>
          <SlidersHorizontal size={20} aria-hidden />
          {nFiltros > 0 && <b>{nFiltros}</b>}
        </button>
        <div id="me-filtros" className="me-filtros" hidden={!painel}>
          <Filtro nome="Situação" ativo={situacao !== "todas"} icone={<Layers size={16} aria-hidden />} rotulo={SITUACAO[situacao]} valor={situacao} onChange={(v) => setSituacao(v as Situacao)} opcoes={Object.entries(SITUACAO)} />
          <Filtro nome="Matéria" ativo={!!materia} icone={<BookOpen size={16} aria-hidden />} rotulo={materia ? nomeDe.get(materia) ?? "Matéria" : "Todas as pastas"} valor={materia} onChange={setMateria} opcoes={[["", "Todas as pastas"], ...folders.map((f) => [f.id, f.name] as [string, string])]} />
          <Filtro nome="Banca" ativo={!!banca} icone={<Landmark size={16} aria-hidden />} rotulo={banca ? bancas.find(([s]) => s === banca)?.[1] ?? "Banca" : "Todas as bancas"} valor={banca} onChange={setBanca} opcoes={[["", "Todas as bancas"], ...bancas]} />
          <Filtro nome="Ordenar por" icone={<Calendar size={16} aria-hidden />} rotulo={ORDEM[ordem]} valor={ordem} onChange={(v) => setOrdem(v as Ordem)} opcoes={Object.entries(ORDEM)} />
        </div>
        {filtrosAtivos && (
          <p className="me-aplicados" data-testid="filtros-aplicados">
            {plural(cartoes.length, "pasta", "pastas")} {q ? `para “${busca.trim()}”` : "com os filtros"}
            <button type="button" onClick={limpar} className="me-limpar">Limpar filtros</button>
          </p>
        )}
      </div>

      {avisos}

      {folders.length === 0 && trails.length === 0 ? (
        <div className="me-vazio" data-testid="estado-vazio">
          <PastaIcone cor="cinza" Glifo={BookOpen} className="me-vazio-pasta" />
          <h2>Você ainda não tem pastas nem estudos</h2>
          <p>Crie uma pasta para cada matéria e comece seu primeiro estudo.</p>
          <div className="me-vazio-acoes">
            <button type="button" className="me-nova me-nova-sm bv" onClick={novaPasta}>Criar a primeira pasta</button>
            <Link href="/nova-trilha" className="me-ghost">Começar um estudo</Link>
          </div>
        </div>
      ) : (
        <>
          {cartoes.length === 0 && (!mostrarSoltas || soltas.length === 0) ? (
            <div className="me-vazio" data-testid="sem-resultados">
              <Search size={30} aria-hidden />
              <h2>Nada encontrado</h2>
              <p>Nenhuma pasta ou aula combina com a busca e os filtros atuais.</p>
              <button type="button" onClick={limpar} className="me-ghost">Limpar filtros</button>
            </div>
          ) : (
            <div ref={grade} className={`fd-grade${buscando ? " me-grade-buscando" : ""}`} style={{ "--col": folders.length === 2 || folders.length === 4 ? 2 : 3 } as React.CSSProperties}>
              {cartoes.map(({ f, aulas, pct, proxima }, i) => (
                <PastaCard key={f.id} pasta={f} aulas={aulas} pct={pct} proxima={proxima} indice={i} menuAberto={menu === f.id} ganhou={ganhou.has(f.id)} onMenu={setMenu} onAcao={aoAgir} />
              ))}
            </div>
          )}

          {mostrarSoltas && (
            <section className={`fd-soltas${soltas.length === 0 ? " fd-soltas-vazia" : ""}${ganhou.has(SOLTAS) ? " fd-ganhou" : ""}`} aria-label="Aulas sem pasta" data-testid="sem-pasta" data-rev style={{ viewTransitionName: vt === SOLTAS ? "me-pasta-vt" : undefined } as React.CSSProperties}>
              <span className="fd-soltas-pilha" aria-hidden><i /><i /><i>{soltas.length || <CircleCheck size={18} />}</i></span>
              <div>
                <h3>Sem pasta</h3>
                <p>{soltas.length === 0 ? "Tudo organizado: nenhuma aula fora de uma pasta." : `${plural(soltas.length, "aula espera", "aulas esperam")} um lugar.`}</p>
              </div>
              {soltas.length > 0 && <><span className="fd-soltas-seta" aria-hidden><ChevronRight size={20} /></span><button type="button" className="fd-area" onClick={() => abrir(SOLTAS)} aria-label={`Ver ${plural(soltas.length, "aula", "aulas")} sem pasta`} /></>}
            </section>
          )}
        </>
      )}

      {archivedCount > 0 && <Link href="/trilhas?arquivadas=1" className="me-arquivados">Ver {archivedCount} estudo(s) arquivado(s)</Link>}

      <section className="me-rodape" aria-label="APROVUM" data-rev>
        <span className="me-rodape-alvo" aria-hidden><Target size={38} strokeWidth={1.7} /></span>
        <div className="me-rodape-txt">
          <h2>Estudo inteligente, resultados reais.</h2>
          <p>Organize suas pastas e foque no que realmente importa: a sua aprovação.</p>
        </div>
        <Link href="/desempenho" className="me-rodape-btn bv"><ChartColumn size={18} aria-hidden /> Ver meu desempenho <ChevronRight size={16} aria-hidden /></Link>
        <Image className="me-rodape-caveira" src="/icons/caveira-bicolor.png" alt="" width={120} height={120} loading="lazy" aria-hidden />
      </section>

      {janela?.t === "nova" && (
        <Janela titulo="Nova pasta" onClose={fecha}>
          {(fechar) => (
            <form onSubmit={(e) => { e.preventDefault(); act(() => createFolderAction(nome, cor, icone), fechar, `Pasta “${nome.trim()}” criada.`); }} className="me-form">
              <div className="me-previa" style={{ "--c": COR(cor).main, "--cd": COR(cor).dark, "--tint": COR(cor).tint } as React.CSSProperties} aria-label="Pré-visualização da pasta" data-testid="previa-pasta">
                <PastaIcone key={`${cor}${icone}`} cor={cor} Glifo={glifoDa(nome, icone)} className="me-previa-pasta" />
                <div>
                  <b>{nome.trim() || "Nome da pasta"}</b>
                  <small>0 aulas • 0% concluído</small>
                  <span className="me-barra" aria-hidden><i style={{ width: "0%" }} /></span>
                </div>
              </div>
              <label htmlFor="me-nome">Nome da pasta (ex.: a matéria)</label>
              <input id="me-nome" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} placeholder="Direito Penal" autoComplete="off" required />
              <span className="me-rotulo">Cor</span>
              <Cores valor={cor} onChange={setCor} />
              <span className="me-rotulo">Ícone</span>
              <Icones valor={icone} onChange={setIcone} />
              <div className="me-form-acoes">
                <button type="button" className="me-ghost" onClick={fechar}>Cancelar</button>
                <button type="submit" className="me-nova me-nova-sm" disabled={pending || !nome.trim()}>{pending ? "Criando…" : "Criar Pasta"}</button>
              </div>
            </form>
          )}
        </Janela>
      )}
      {janela?.t === "renomear" && pastaJanela && (
        <Janela titulo="Renomear pasta" onClose={fecha}>
          {(fechar) => (
            <form onSubmit={(e) => { e.preventDefault(); act(() => renameFolderAction(pastaJanela.id, nome), fechar, "Pasta renomeada."); }} className="me-form">
              <label htmlFor="me-nome">Novo nome</label>
              <input id="me-nome" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} autoComplete="off" />
              <div className="me-form-acoes">
                <button type="button" className="me-ghost" onClick={fechar}>Cancelar</button>
                <button type="submit" className="me-nova me-nova-sm" disabled={pending || !nome.trim() || nome.trim() === pastaJanela.name}>{pending ? "Salvando…" : "Salvar"}</button>
              </div>
            </form>
          )}
        </Janela>
      )}
      {janela?.t === "aparencia" && pastaJanela && (
        <Janela titulo={`Cor e ícone — ${pastaJanela.name}`} onClose={fecha}>
          {(fechar) => (
            <div className="me-form">
              <div className="me-previa" style={{ "--c": COR(cor).main, "--cd": COR(cor).dark, "--tint": COR(cor).tint } as React.CSSProperties} data-testid="previa-pasta">
                <PastaIcone key={`${cor}${icone}`} cor={cor} Glifo={glifoDa(pastaJanela.name, icone)} className="me-previa-pasta" />
                <div><b>{pastaJanela.name}</b><small>Pré-visualização</small></div>
              </div>
              <span className="me-rotulo">Cor</span>
              <Cores valor={cor} onChange={setCor} />
              <span className="me-rotulo">Ícone</span>
              <Icones valor={icone} onChange={setIcone} />
              <div className="me-form-acoes">
                <button type="button" className="me-ghost" onClick={fechar}>Cancelar</button>
                <button type="button" className="me-nova me-nova-sm" disabled={pending || (cor === pastaJanela.color && icone === (pastaJanela.icon ?? null))} onClick={() => act(() => restyleFolderAction(pastaJanela.id, cor, icone), fechar, "Aparência da pasta atualizada.")}>{pending ? "Salvando…" : "Salvar"}</button>
              </div>
            </div>
          )}
        </Janela>
      )}
      {janela?.t === "excluir" && pastaJanela && (
        <Janela titulo="Excluir pasta" onClose={fecha}>
          {(fechar) => (
            <div className="me-form">
              <p className="me-aviso">Excluir a pasta “{pastaJanela.name}”? As aulas não são apagadas: voltam para “Sem pasta”.</p>
              <div className="me-form-acoes">
                <button type="button" className="me-ghost" onClick={fechar}>Cancelar</button>
                <button type="button" className="me-excluir" disabled={pending} onClick={() => act(() => deleteFolderAction(pastaJanela.id), fechar, "Pasta excluída. As aulas foram para “Sem pasta”.")}>{pending ? "Excluindo…" : "Excluir pasta"}</button>
              </div>
            </div>
          )}
        </Janela>
      )}
    </div>
  );
}
