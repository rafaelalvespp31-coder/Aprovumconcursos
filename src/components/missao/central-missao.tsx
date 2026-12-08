"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import type { ConcursoCard, MateriaCatalogo } from "@/domain/missao/materias";
import { useNavegarPorVoz } from "./navegar-por-voz";
import { PainelEscolha } from "./painel-escolha";
import { OfertaCurso } from "./oferta-curso";
import { FolhaAvisos } from "./folha-avisos";
import { usePush } from "@/components/push/use-push";
import { HomeClara } from "./home-clara";
import "./central-missao.css";
import "./catalogo-pagina.css";

/** Números reais do aluno mostrados no topo da home (null = não foi possível ler agora). */
export interface IndicadoresHome {
  horas: number;
  questoes: number;
  /** Acertos / respondidas, em %. null enquanto não respondeu nenhuma questão. */
  aproveitamento: number | null;
  /** Aulas concluídas / aulas das trilhas, em %. */
  concluido: number;
}

export interface CentralMissaoProps {
  primeiroNome: string | null;
  email: string | null;
  objetivo: string | null;
  /** Matérias catalogadas na plataforma (aulas publicadas). */
  materias: MateriaCatalogo[];
  /** Concursos com edital publicado pela equipe. */
  concursos: ConcursoCard[];
  /** Plano do aluno (mantido por compatibilidade; o menu da home é próprio). */
  plano?: "gratuito" | "pago" | "vitalicio";
  /** Concursos cujo curso o aluno já comprou. */
  cursos?: string[];
  /** Vindo de uma página travada: abre direto a oferta do curso deste concurso. */
  abrirCurso?: string | null;
  /** Abre direto uma das folhas (Concursos/Matérias), sem passar pelos cards da Central. */
  folhaInicial?: Folha | null;
  indicadores?: IndicadoresHome | null;
}

type Folha = "concursos" | "materias";

const FOLHAS: Record<Folha, { titulo: string; kicker: string; sub: string }> = {
  concursos: { titulo: "Concursos", kicker: "Escolha o seu concurso", sub: "Conquiste seu cargo público com a preparação certa." },
  materias: { titulo: "Matérias", kicker: "Escolha a matéria", sub: "Organize seus estudos e domine cada conteúdo da sua preparação." },
};

/** Home pós-login (celular): saudação com os números reais, Mentor por voz, seis caminhos e menu técnico inferior. */
export function CentralMissao({ primeiroNome, email, materias, concursos, indicadores = null, plano = "gratuito", cursos = [], abrirCurso = null, folhaInicial = null }: CentralMissaoProps) {
  const [falando, setFalando] = useState(false);
  const [folha, setFolha] = useState<Folha | null>(folhaInicial);
  const [toque, setToque] = useState<string | null>(null);
  // Contas gratuitas e em degustação veem o card do curso da PM SP só ao tocar em "Estudar agora", com o curso do concurso escolhido.
  useEffect(() => {
    if (!abrirCurso) return;
    const c = concursos.find((x) => x.id === abrirCurso);
    if (c) setOferta({ contestId: c.id, imagem: c.imagem });
    // só na chegada
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abrirCurso]);
  const [oferta, setOferta] = useState<{ contestId: string; imagem: string | null; continuar?: () => void } | null>(null);
  const gratuito = plano === "gratuito";
  // Cursos pagos nesta sessão (liberam na hora, antes do servidor recarregar a lista).
  const [liberados, setLiberados] = useState<string[]>([]);
  const pagoAgora = useRef(false);
  const travado = (id: string) => gratuito && !cursos.includes(id) && !liberados.includes(id);
  // vitrine do card Concursos: catalogados com capa, os em destaque primeiro (até 8)
  const vitrine = concursos.filter((c): c is typeof c & { imagem: string } => !!c.imagem).sort((a, b) => Number(b.destaque) - Number(a.destaque)).slice(0, 8).map((c) => ({ id: c.id, nome: c.nome, uf: c.uf, vagas: c.vagas, imagem: c.imagem }));
  // resumo real em cada card (sem inventar números)
  const abertos = concursos.filter((c) => c.situacao === "inscricoes_abertas").length;
  const metas = {
    concursos: { chips: [`${concursos.length} catalogado${concursos.length === 1 ? "" : "s"}`, ...(abertos > 0 ? [`${abertos} com inscrição aberta`] : [])] },
    materias: { chips: [`${materias.length} matéria${materias.length === 1 ? "" : "s"}`] },
    estudo: { chips: [...(indicadores ? [`${indicadores.concluido}% concluído`] : []), ...(indicadores?.aproveitamento != null ? [`${indicadores.aproveitamento}% de acerto`] : [])], progresso: indicadores?.concluido },
  };
  const travados = new Set(concursos.filter((c) => travado(c.id)).map((c) => c.id));
  const gatilho = useRef<HTMLElement | null>(null);
  const fechar = useRef<HTMLButtonElement>(null);
  const temporizador = useRef<ReturnType<typeof setTimeout>>(undefined);

  const nome = primeiroNome ?? (email ? email.split("@")[0]! : null);
  const saudacaoNome = primeiroNome ? primeiroNome.charAt(0).toLocaleUpperCase("pt-BR") + primeiroNome.slice(1) : "Guerreiro";
  const [avisos, setAvisos] = useState(false);
  const push = usePush();

  const abrir = (qual: Folha, el: HTMLElement) => {
    gatilho.current = el;
    setToque(qual);
    clearTimeout(temporizador.current);
    // dá tempo da elevação do card antes da folha cobrir a tela
    temporizador.current = setTimeout(() => { setFolha(qual); setToque(null); }, 220);
  };
  useEffect(() => () => clearTimeout(temporizador.current), []);

  // o Mentor abre menus e páginas pelo que o aluno pede falando
  const abrirMenuPorVoz = useCallback((qual: Folha) => { clearTimeout(temporizador.current); setToque(null); setFolha(qual); }, []);
  const fecharMenuPorVoz = useCallback(() => setFolha(null), []);
  const [abrindo, setAbrindo] = useState<string | null>(null);
  const navegar = useNavegarPorVoz({ concursos, abrirMenu: abrirMenuPorVoz, fecharMenu: fecharMenuPorVoz, aoAbrir: setAbrindo });

  const voltar = useCallback(() => {
    setFolha(null);
    requestAnimationFrame(() => gatilho.current?.focus());
  }, []);

  useEffect(() => {
    if (!folha) return;
    fechar.current?.focus();
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") voltar(); };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [folha, voltar]);

  // Travado de verdade: fechar a oferta NÃO abre o concurso; só entra quem pagou (aoComprado liberou).
  const fecharOferta = useCallback(() => setOferta((o) => { if (pagoAgora.current) o?.continuar?.(); pagoAgora.current = false; return null; }), []);
  const aoComprado = useCallback((id: string) => { pagoAgora.current = true; setLiberados((l) => (l.includes(id) ? l : [...l, id])); }, []);

  return (
    <main className="hm" data-folha={folha ?? undefined}>
      <HomeClara
        concursos={vitrine}
        materias={materias.map((m) => m.slug)}
        metas={metas}
        saudacaoNome={saudacaoNome}
        inicial={(nome ?? "A").slice(0, 1).toUpperCase()}
        nomeLabel={nome}
        sinoLigado={push.estado === "ligado"}
        aoSino={() => setAvisos(true)}
        aoAbrirFolha={abrir}
        toque={toque}
        navegacao={navegar}
        falando={falando}
        aoFalando={setFalando}
      />

      {folha && (
        <div className="hm-folha" role="dialog" aria-modal="true" aria-label={FOLHAS[folha].titulo}>
          <div className="hm-folha-rolagem">
            <div className="hm-folha-conteudo">
              <header className="cat-cab" data-pagina={folha}>
                <button ref={fechar} type="button" className="cat-voltar" onClick={voltar} aria-label="Voltar para a tela inicial">
                  <ArrowLeft aria-hidden />
                </button>
                <div className="cat-titulos">
                  <p className="cat-kicker">{FOLHAS[folha].kicker}</p>
                  <h1 className="cat-titulo">{FOLHAS[folha].titulo}</h1>
                </div>
                <p className="cat-sub">{FOLHAS[folha].sub}</p>
                {folha === "concursos" && (
                  // eslint-disable-next-line @next/next/no-img-element -- arte do troféu (WebP em public/home/catalogo)
                  <img className="cat-cab-trofeu" src="/home/catalogo/trofeu.webp" alt="" width={404} height={336} decoding="async" />
                )}
              </header>
              <PainelEscolha concursos={concursos} materias={materias} somente={folha} travados={travados} interceptar={(c, continuar) => (travado(c.id) ? setOferta({ contestId: c.id, imagem: c.imagem, continuar }) : continuar())} />
            </div>
          </div>
        </div>
      )}
      {oferta && <OfertaCurso contestId={oferta.contestId} imagem={oferta.imagem} aoFechar={fecharOferta} aoComprado={() => aoComprado(oferta.contestId)} />}
      {avisos && <FolhaAvisos aoFechar={() => setAvisos(false)} push={push} />}
      {abrindo && (
        <div className="hm-abrindo" role="status" aria-live="polite"><Loader2 size={18} className="hm-gira" aria-hidden />{abrindo}</div>
      )}
    </main>
  );
}
