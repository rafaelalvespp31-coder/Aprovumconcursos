"use client";

import { useDeferredValue, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Bell, BellRing, ChevronDown, Landmark, RotateCcw, Search, SearchX, SlidersHorizontal, Star, TriangleAlert, X } from "lucide-react";
import { CONTEST_STATUS } from "@/domain/gamification/home";
import { UF_NAME } from "@/domain/concursos";
import { FILTROS_VAZIOS, dateBR, escolherDestaque, filtrosAtivos, matches, opcoesDe, orgOf, ordenar, separar, type Filtros, type Ordem } from "@/domain/concursos-busca";
import type { Contest } from "@/server/services/gamification";
import { usePastelToast } from "@/components/pastel/shell";
import { FeaturedCard, OpenCard, OutroItem, PrevistoCard } from "./contest-card";
import { ContestDetail } from "./contest-detail";
import { FilterFields, ModalDialog } from "./filters";
import { useConcursosMotion } from "./use-motion";
import "@fontsource-variable/archivo/wdth.css";
import "./concursos.css";
import "./lista.css";

type Toggle = (key: string, on: boolean) => Promise<{ ok: boolean }>;
const PASSO = 6;

/**
 * Página Concursos: editais abertos e previstos, busca inteligente e filtros combinados.
 * Tudo vem do catálogo (contest_catalog, cadastrado pela equipe em Admin › Concursos): nada é inventado.
 */
export function ConcursosView({
  contests,
  today,
  favorites = [],
  alerts = [],
  toggleFavorite,
  toggleAlert,
  erro = false,
  carreira,
}: {
  /** carreira já filtrada ao chegar por um atalho */
  carreira?: string | undefined;
  contests: Contest[];
  today: string;
  favorites?: string[];
  alerts?: string[];
  toggleFavorite?: Toggle;
  toggleAlert?: Toggle;
  /** O catálogo não carregou (diferente de "não há concursos"). */
  erro?: boolean;
}) {
  const toast = usePastelToast();
  const router = useRouter();
  const root = useRef<HTMLDivElement>(null);
  const [f, setF] = useState<Filtros>(() => (carreira ? { ...FILTROS_VAZIOS, carreira } : FILTROS_VAZIOS));
  const [ordem, setOrdem] = useState<Ordem>("relevancia");
  const [favs, setFavs] = useState(() => new Set(favorites));
  const [alertSet, setAlertSet] = useState(() => new Set(alerts));
  const [detalhe, setDetalhe] = useState<string | null>(null);
  const [folha, setFolha] = useState(false);
  const [outros, setOutros] = useState(false);
  const [, start] = useTransition();
  const q = useDeferredValue(f.q);
  const ativos = useMemo<Filtros>(() => ({ ...f, q }), [f, q]);
  const set = <K extends keyof Filtros>(k: K, v: Filtros[K]) => setF((p) => ({ ...p, [k]: v }));

  const opcoes = useMemo(() => opcoesDe(contests, CONTEST_STATUS), [contests]);
  const abertosTotal = useMemo(() => contests.filter((c) => c.status === "inscricoes_abertas").length, [contests]);
  const previstosTotal = useMemo(() => contests.filter((c) => c.status === "previsto" || c.status === "autorizado").length, [contests]);
  const atualizado = useMemo(() => contests.reduce((m, c) => (c.infoUpdatedAt > m ? c.infoUpdatedAt : m), ""), [contests]);

  const filtrados = useMemo(() => contests.filter((c) => matches(c, ativos, favs)), [contests, ativos, favs]);
  const secoes = useMemo(() => separar(ordenar(filtrados, ordem, today)), [filtrados, ordem, today]);
  const destaque = useMemo(() => escolherDestaque(secoes.abertos, today), [secoes.abertos, today]);
  const gradeAbertos = destaque ? secoes.abertos.filter((c) => c.id !== destaque.contest.id) : secoes.abertos;

  // "Carregar mais": os limites voltam ao padrão sempre que a busca, os filtros ou a ordem mudam.
  const sig = JSON.stringify([ativos, ordem]);
  const [lim, setLim] = useState({ sig, a: PASSO, p: PASSO });
  const L = lim.sig === sig ? lim : { sig, a: PASSO, p: PASSO };

  useConcursosMotion(root, `${sig}|${L.a}|${L.p}|${outros}|${contests.length}`);

  const ativosN = filtrosAtivos(f);
  const temBusca = ativosN > 0 || f.q.trim() !== "";
  const limpar = () => setF(FILTROS_VAZIOS);

  const flip = (id: string, on: boolean, setter: React.Dispatch<React.SetStateAction<Set<string>>>, fn: Toggle | undefined, msgOn: string, msgOff: string) => {
    const mudar = (ligado: boolean) =>
      setter((s) => {
        const n = new Set(s);
        if (ligado) n.add(id);
        else n.delete(id);
        return n;
      });
    mudar(on);
    toast(on ? msgOn : msgOff);
    if (!fn) return;
    start(async () => {
      const r = await fn(id, on).catch(() => ({ ok: false }));
      if (!r.ok) {
        mudar(!on);
        toast("Não foi possível salvar agora. Tente de novo.");
      }
    });
  };
  const onFav = (id: string) => flip(id, !favs.has(id), setFavs, toggleFavorite, "Concurso salvo nos favoritos", "Removido dos favoritos");
  const escopoAlerta = f.uf || "*";
  const alertaOn = alertSet.has(escopoAlerta);
  const onAlerta = () => flip(escopoAlerta, !alertaOn, setAlertSet, toggleAlert, f.uf ? `Avisaremos de novos editais em ${UF_NAME[f.uf] ?? f.uf}` : "Avisaremos de novos editais", "Alerta desativado");

  const det = detalhe ? contests.find((c) => c.id === detalhe) ?? null : null;
  const relacionados = useMemo(() => {
    if (!det) return [];
    const slug = orgOf(det)?.slug;
    return contests.filter((c) => c.id !== det.id && ((slug && orgOf(c)?.slug === slug) || (!slug && det.uf && c.uf === det.uf))).slice(0, 3);
  }, [det, contests]);

  const previstosMostrados = secoes.previstos.slice(0, L.p);
  const abertosMostrados = gradeAbertos.slice(0, L.a);
  const leque = opcoes.orgs.slice(0, 3);

  return (
    <div className="cx" ref={root} data-testid="concursos">
      {/* ===== Apresentação ===== */}
      <section className="cx-hero" aria-labelledby="cx-titulo">
        <div className="cx-hero-txt">
          <p className="cx-eyebrow" data-hero><i aria-hidden />Aprovum Concursos</p>
          <h1 id="cx-titulo" className="cx-h1" data-hero>Concursos</h1>
          <p className="cx-sub" data-hero>Encontre oportunidades, acompanhe editais e descubra os próximos concursos da sua carreira.</p>

          <form className="cx-busca" role="search" data-hero onSubmit={(e) => e.preventDefault()}>
            <Search aria-hidden />
            <input type="search" value={f.q} onChange={(e) => set("q", e.target.value)} placeholder="Buscar concurso, órgão ou cargo…" aria-label="Buscar concurso, órgão, cargo, estado ou banca" autoComplete="off" enterKeyHint="search" data-testid="busca-concursos" />
            {f.q && <button type="button" className="cx-busca-x" onClick={() => set("q", "")} aria-label="Limpar busca"><X aria-hidden /></button>}
          </form>

          <Link href="/concursos" className="cx-3d" data-hero>Voltar aos editais em 3D <ArrowRight aria-hidden /></Link>

          <dl className="cx-numeros" data-hero>
            <div><dt>Editais abertos</dt><dd data-testid="total-abertos">{abertosTotal}</dd></div>
            <div><dt>Editais previstos</dt><dd data-testid="total-previstos">{previstosTotal}</dd></div>
            {atualizado && <div><dt>Atualizado em</dt><dd>{dateBR(atualizado)}</dd></div>}
          </dl>
        </div>

        {leque.length > 0 && (
          <div className="cx-leque-cena" aria-hidden>
            <div className="cx-leque" data-leque data-hero>
              {leque.map((o, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={o.slug} src={o.card} alt="" width={800} height={512} decoding="async" fetchPriority={i === 0 ? "high" : "low"} style={{ ["--i" as string]: i }} />
              ))}
            </div>
          </div>
        )}
      </section>

      {/* ===== Filtros ===== */}
      <section className="cx-filtros" aria-label="Filtros" data-hero>
        {opcoes.orgs.length > 0 && (
          <ul className="cx-orgs" aria-label="Atalhos por órgão">
            {opcoes.orgs.map((o) => (
              <li key={o.slug}>
                <button type="button" className="cx-org" aria-pressed={f.org === o.slug} onClick={() => set("org", f.org === o.slug ? "" : o.slug)} title={o.nome} data-testid={`org-${o.slug}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={o.logo} alt="" width={40} height={40} loading="lazy" decoding="async" />
                  <b>{o.slug.toUpperCase()}</b>
                  <i>{o.n}</i>
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="cx-barra">
          <button type="button" className="cx-btn cx-btn-line cx-so-celular" onClick={() => setFolha(true)} data-testid="abrir-filtros">
            <SlidersHorizontal aria-hidden />Filtros{ativosN > 0 && <i className="cx-n">{ativosN}</i>}
          </button>
          <div className="cx-so-desk cx-desk-campos"><FilterFields f={f} set={set} opcoes={opcoes} prefix="d" /></div>
        </div>

        <div className="cx-ferramentas">
          <p className="cx-contagem" aria-live="polite" data-testid="contagem">
            <b>{filtrados.length}</b> {filtrados.length === 1 ? "concurso encontrado" : "concursos encontrados"}
          </p>
          <div className="cx-ferr-dir">
            <button type="button" className="cx-toggle" aria-pressed={f.favoritos} onClick={() => set("favoritos", !f.favoritos)} data-testid="so-favoritos">
              <Star aria-hidden />Favoritos{favs.size > 0 && <i>{favs.size}</i>}
            </button>
            <label className="cx-ordem">
              <span>Ordenar</span>
              <select value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)} data-testid="ordenar">
                <option value="relevancia">Relevância</option>
                <option value="salario">Maior salário</option>
                <option value="prazo">Prazo mais próximo</option>
              </select>
            </label>
            {temBusca && <button type="button" className="cx-limpar" onClick={limpar} data-testid="limpar-filtros"><RotateCcw aria-hidden />Limpar</button>}
          </div>
        </div>
      </section>

      {/* ===== Conteúdo ===== */}
      {erro ? (
        <section className="cx-estado" role="alert" data-testid="concursos-erro">
          <TriangleAlert aria-hidden />
          <h2>Não conseguimos carregar os concursos</h2>
          <p>Houve um problema ao buscar o catálogo. Seus favoritos estão a salvo; tente de novo em instantes.</p>
          <button type="button" className="cx-btn cx-btn-red" onClick={() => router.refresh()}><RotateCcw aria-hidden />Tentar novamente</button>
        </section>
      ) : contests.length === 0 ? (
        <section className="cx-estado" data-testid="destaques-vazio">
          <Landmark aria-hidden />
          <h2>Nenhum concurso cadastrado ainda</h2>
          <p>Assim que a equipe publicar um edital, ele aparece aqui.</p>
        </section>
      ) : filtrados.length === 0 ? (
        <section className="cx-estado" data-testid="sem-resultados">
          <SearchX aria-hidden />
          <h2>Nenhum concurso encontrado</h2>
          <p>{f.favoritos && favs.size === 0 ? "Você ainda não favoritou nenhum concurso. Toque na estrela de um card para salvá-lo." : "Tente outro termo ou remova algum filtro."}</p>
          <button type="button" className="cx-btn cx-btn-line" onClick={limpar}><RotateCcw aria-hidden />Limpar filtros</button>
        </section>
      ) : (
        <div className="cx-layout">
          <section className="cx-sec cx-sec-abertos" aria-labelledby="cx-h-abertos" data-testid="secao-abertos">
            <header className="cx-sec-h">
              <div>
                <h2 id="cx-h-abertos"><i aria-hidden />Editais abertos</h2>
                <p>Inscrições abertas agora.</p>
              </div>
              <span className="cx-qtd" data-testid="qtd-abertos">{secoes.abertos.length} {secoes.abertos.length === 1 ? "concurso" : "concursos"}</span>
            </header>
            {secoes.abertos.length === 0 ? (
              <p className="cx-vazio-sec">Nenhum edital aberto com esses filtros.</p>
            ) : (
              <>
                {destaque && <FeaturedCard key={destaque.contest.id} c={destaque.contest} today={today} fav={favs.has(destaque.contest.id)} onFav={onFav} onOpen={setDetalhe} motivo={destaque.motivo} />}
                {abertosMostrados.length > 0 && (
                  <div className="cx-grade" data-testid="concursos-lista">
                    {abertosMostrados.map((c) => <OpenCard key={c.id} c={c} today={today} fav={favs.has(c.id)} onFav={onFav} onOpen={setDetalhe} />)}
                  </div>
                )}
                {gradeAbertos.length > L.a && (
                  <button type="button" className="cx-mais" onClick={() => setLim({ ...L, a: L.a + PASSO })} data-testid="mais-abertos">
                    Carregar mais ({gradeAbertos.length - L.a}) <ChevronDown aria-hidden />
                  </button>
                )}
              </>
            )}
          </section>

          <section className="cx-sec cx-sec-previstos" aria-labelledby="cx-h-previstos" data-testid="secao-previstos">
            <header className="cx-sec-h">
              <div>
                <h2 id="cx-h-previstos">Editais previstos</h2>
                <p>Ainda sem inscrições. Previsão não é edital publicado.</p>
              </div>
              <span className="cx-qtd" data-testid="qtd-previstos">{secoes.previstos.length}</span>
            </header>
            <button type="button" className="cx-alerta" data-on={alertaOn ? "" : undefined} aria-pressed={alertaOn} onClick={onAlerta} data-testid="alerta-novos">
              {alertaOn ? <BellRing aria-hidden /> : <Bell aria-hidden />}
              <span>{alertaOn ? "Alerta ativado" : f.uf ? `Avisar-me de novos editais em ${f.uf}` : "Avisar-me de novos editais"}</span>
            </button>
            {secoes.previstos.length === 0 ? (
              <p className="cx-vazio-sec">Nenhuma previsão cadastrada{temBusca ? " com esses filtros" : " por enquanto"}. Ative o alerta e avisamos quando houver novidade.</p>
            ) : (
              <>
                <div className="cx-grade-prev">
                  {previstosMostrados.map((c) => <PrevistoCard key={c.id} c={c} today={today} fav={favs.has(c.id)} onFav={onFav} onOpen={setDetalhe} />)}
                </div>
                {secoes.previstos.length > L.p && (
                  <button type="button" className="cx-mais" onClick={() => setLim({ ...L, p: L.p + PASSO })} data-testid="mais-previstos">
                    Carregar mais ({secoes.previstos.length - L.p}) <ChevronDown aria-hidden />
                  </button>
                )}
              </>
            )}
          </section>

          {secoes.outros.length > 0 && (
            <section className="cx-sec cx-sec-outros" aria-label="Editais em andamento e encerrados">
              <button type="button" className="cx-outros-bt" aria-expanded={outros} onClick={() => setOutros((v) => !v)} data-testid="ver-outros">
                <span><b>Em andamento e encerrados</b><small>Edital publicado, inscrições encerradas e provas realizadas</small></span>
                <em>{secoes.outros.length}</em>
                <ChevronDown aria-hidden />
              </button>
              {outros && (
                <ul className="cx-outros-lista">
                  {secoes.outros.map((c) => <OutroItem key={c.id} c={c} fav={favs.has(c.id)} onFav={onFav} onOpen={setDetalhe} />)}
                </ul>
              )}
            </section>
          )}
        </div>
      )}

      {/* ===== Visualização detalhada ===== */}
      <ModalDialog open={!!det} onClose={() => setDetalhe(null)} label={det ? `Detalhes: ${det.name}` : "Detalhes do concurso"} className="cx-dlg-det">
        {det && <ContestDetail c={det} today={today} fav={favs.has(det.id)} onFav={onFav} relacionados={relacionados} onOpen={setDetalhe} />}
      </ModalDialog>

      {/* ===== Filtros no celular (folha inferior) ===== */}
      <ModalDialog open={folha} onClose={() => setFolha(false)} label="Filtros" className="cx-dlg-folha">
        <div className="cx-folha">
          <h2>Filtros</h2>
          <FilterFields f={f} set={set} opcoes={opcoes} prefix="m" />
          <div className="cx-folha-acoes">
            <button type="button" className="cx-btn cx-btn-line" onClick={limpar}>Limpar</button>
            <button type="button" className="cx-btn cx-btn-red" onClick={() => setFolha(false)}>Ver {filtrados.length} {filtrados.length === 1 ? "concurso" : "concursos"} <ArrowRight aria-hidden /></button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
