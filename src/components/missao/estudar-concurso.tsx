"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowLeft, ChevronDown, ChevronRight, Loader2, Play, Search, Sparkles } from "lucide-react";
import { OfertaCurso } from "./oferta-curso";
import "./estudar-concurso.css";

type Aula = { titulo: string; catalogId: string };
type Topico = { codigo: string | null; titulo: string; aulas: Aula[] };
type Disciplina = { id: string; nome: string; topicos: Topico[] };
type Res = { ok: true; destino: string } | { ok: false; error: string };

interface Props {
  id: string;
  titulo: string;
  cargo: string | null;
  banca: string | null;
  contestId: string | null;
  disciplinas: Disciplina[];
  travado: boolean;
  abrirAula: (editalId: string, catalogId: string, titulo: string) => Promise<Res>;
  montar: (nome: string, editalId: string) => Promise<Res>;
}

const sem = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function EstudarConcurso({ id, titulo, cargo, banca, contestId, disciplinas, travado, abrirAula, montar }: Props) {
  const router = useRouter();
  const [busca, setBusca] = useState("");
  const [soAula, setSoAula] = useState(false);
  const [abertas, setAbertas] = useState<Set<string>>(() => new Set(disciplinas.slice(0, 1).map((d) => d.id)));
  const [abrindo, setAbrindo] = useState<string | null>(null);
  const [montando, setMontando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [oferta, setOferta] = useState(false);

  const total = useMemo(() => {
    const t = disciplinas.flatMap((d) => d.topicos);
    return { topicos: t.length, comAula: t.filter((x) => x.aulas.length > 0).length };
  }, [disciplinas]);

  const q = sem(busca.trim());
  const filtrando = !!q || soAula;
  const lista = useMemo(
    () =>
      disciplinas
        .map((d) => ({
          ...d,
          achados: d.topicos.filter((t) => (!soAula || t.aulas.length > 0) && (!q || sem(`${t.codigo ?? ""} ${t.titulo} ${d.nome}`).includes(q))),
        }))
        .filter((d) => !filtrando || d.achados.length > 0),
    [disciplinas, q, soAula, filtrando],
  );

  const alternar = (d: string) => setAbertas((a) => { const b = new Set(a); if (b.has(d)) b.delete(d); else b.add(d); return b; });

  const abrir = async (a: Aula) => {
    if (abrindo) return;
    if (travado) { setOferta(true); return; }
    setErro(null);
    setAbrindo(a.catalogId);
    const r = await abrirAula(id, a.catalogId, a.titulo).catch((): Res => ({ ok: false, error: "Sem conexão. Tente de novo." }));
    if (!r.ok) { setAbrindo(null); setErro(r.error); return; }
    router.push(r.destino);
  };
  const montarPlano = async () => {
    if (montando) return;
    if (travado) { setOferta(true); return; }
    setErro(null);
    setMontando(true);
    const r = await montar(titulo, id).catch((): Res => ({ ok: false, error: "Sem conexão. Tente de novo." }));
    if (!r.ok) { setMontando(false); setErro(r.error); return; }
    router.push(r.destino);
  };

  return (
    <main className="ec" data-testid="estudar-concurso">
      <div className="ec-in">
        <Link href="/painel" className="ec-voltar"><ArrowLeft aria-hidden size={18} />Voltar</Link>
        <header className="ec-cab">
          <p className="ec-k">Estudar agora</p>
          <h1>{titulo}</h1>
          <p className="ec-sub">{[cargo, banca].filter(Boolean).join(" · ")}</p>
          <p className="ec-res"><b>{total.comAula}</b> de {total.topicos} tópicos já têm aula</p>
        </header>

        <div className="ec-ferr">
          <label className="ec-busca"><Search aria-hidden size={17} /><input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar matéria ou tópico" aria-label="Buscar matéria ou tópico" /></label>
          <button type="button" className="ec-chip" aria-pressed={soAula} onClick={() => setSoAula((v) => !v)}>Só com aula</button>
        </div>

        {erro && <p className="ec-erro" role="alert">{erro}</p>}

        <div className="ec-lista">
          {lista.map((d, i) => {
            const aberta = filtrando || abertas.has(d.id);
            const com = d.topicos.filter((t) => t.aulas.length > 0).length;
            return (
              <section key={d.id} className="ec-mat" data-aberta={aberta || undefined}>
                <h2>
                  <button type="button" onClick={() => alternar(d.id)} aria-expanded={aberta} disabled={filtrando}>
                    <span className="ec-num" aria-hidden>{i + 1}</span>
                    <span className="ec-nome">{d.nome}</span>
                    <span className="ec-qtd">{com}/{d.topicos.length} com aula</span>
                    <ChevronDown aria-hidden size={18} className="ec-seta" />
                  </button>
                </h2>
                {aberta && (
                  <ul className="ec-tops">
                    {d.achados.map((t, k) => (
                      <li key={k} data-sem={t.aulas.length === 0 || undefined}>
                        <p className="ec-t">{t.codigo && <b>{t.codigo}</b>}{t.titulo}</p>
                        {t.aulas.length > 0 ? (
                          <div className="ec-aulas">
                            {t.aulas.map((a) => (
                              <button key={a.catalogId} type="button" className="ec-aula" disabled={!!abrindo} aria-busy={abrindo === a.catalogId} onClick={() => void abrir(a)} data-testid="estudar-abrir-aula">
                                <span className="ec-play" aria-hidden>{abrindo === a.catalogId ? <Loader2 size={15} className="ec-gira" /> : <Play size={14} fill="currentColor" />}</span>
                                <span className="ec-at">{a.titulo}</span>
                                <ChevronRight aria-hidden size={17} />
                              </button>
                            ))}
                          </div>
                        ) : <span className="ec-breve">Aula em breve</span>}
                      </li>
                    ))}
                    {d.achados.length === 0 && <li className="ec-vazio">Nenhum tópico encontrado.</li>}
                  </ul>
                )}
              </section>
            );
          })}
          {lista.length === 0 && <p className="ec-vazio">Nada encontrado para a sua busca.</p>}
        </div>
      </div>

      <div className="ec-barra">
        <button type="button" className="ec-plano" onClick={() => void montarPlano()} disabled={montando} aria-busy={montando} data-testid="estudar-montar-plano">
          {montando ? <><Loader2 size={18} className="ec-gira" aria-hidden />Montando…</> : <><Sparkles size={19} aria-hidden />Montar meu plano de estudo</>}
        </button>
      </div>
      {oferta && <OfertaCurso contestId={contestId} imagem={null} aoFechar={() => setOferta(false)} />}
    </main>
  );
}
