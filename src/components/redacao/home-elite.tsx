import Link from "next/link";
import { ArrowRight, PenLine } from "lucide-react";
import type { CompetenciaView, HistoryItem } from "@/server/services/redacao";
import { FundoArte } from "@/components/fundo/fundo-arte";
import { Aviso, MODALIDADE_LABEL } from "@/components/redacao/ui";
import { Tinta } from "./tinta";

const DESTINOS = [
  { href: "/redacao/temas", t: "Desafio de redação", d: "Sorteie um tema ou escolha o assunto", cena: "dado" },
  { href: "/redacao/evolucao", t: "Evolução", d: "O que melhorou a cada texto", cena: "degraus" },
  { href: "/redacao/exercicios", t: "Exercícios", d: "Criados a partir dos seus erros", cena: "lapis" },
  { href: "/redacao/professor", t: "Professor", d: "Tire dúvidas sobre a sua correção", cena: "carimbo" },
];

const selo = (pct: number) => (pct >= 80 ? "Excelente" : pct >= 75 ? "Muito bom" : pct >= 60 ? "Bom" : "Em evolução");

function quando(iso: string) {
  const fmt = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);
  const dias = Math.round((Date.parse(fmt(new Date())) - Date.parse(fmt(new Date(iso)))) / 86_400_000);
  if (dias <= 0) return "Hoje";
  if (dias === 1) return "Ontem";
  return `Há ${dias} dias`;
}

const statusTxt = (h: HistoryItem) => (h.status === "rascunho" ? "Rascunho" : h.status === "processando" ? "Corrigindo" : h.status === "falhou" ? "Falhou" : "—");

/**
 * Página inicial da Redação Elite: a mesa (a caneta sobre o papel), a última nota escrita à tinta e as redações como linhas de uma folha
 * de prova, com a nota na margem. `hist` vem do mais recente para o mais antigo; `competencias` são as da última redação corrigida.
 */
export function RedacaoHomeElite({ hist, competencias, iaAtiva }: { hist: HistoryItem[]; competencias: CompetenciaView[]; iaAtiva: boolean }) {
  const corrigidas = hist.filter((h) => h.score !== null && h.max);
  const ultima = corrigidas[0] ?? null;
  const anterior = corrigidas[1] ?? null;
  const pct = ultima ? Math.round((ultima.score! / ultima.max!) * 100) : null;
  const delta = ultima && anterior && ultima.max === anterior.max ? Math.round(ultima.score! - anterior.score!) : null;
  const serie = corrigidas.slice(0, 6).reverse().map((h) => (h.score! / h.max!) * 100);
  const recentes = hist.slice(0, 5);
  const rascunho = hist.find((h) => h.status === "rascunho");

  return (
    <div className="rd-casa" data-testid="redacao-home">
      <FundoArte arte="caneta" />
      <header className="rd-abre">
        <div>
          <h1>Redação <b>Elite</b></h1>
          <p>Escreva, veja o motivo de cada ponto perdido e reescreva melhor.</p>
        </div>
        <div className="rd-abre-pe">
          <p>ENEM, concursos, vestibulares e textos oficiais</p>
          {rascunho ? (
            <>
              <Link href={`/redacao/escrever?id=${rascunho.id}`} className="rd-bt"><PenLine aria-hidden /> Continuar rascunho</Link>
              <Link href="/redacao/escrever" className="rd-bt rd-bt-v">Começar outra</Link>
            </>
          ) : (
            <>
              <Link href="/redacao/escrever" className="rd-bt"><PenLine aria-hidden /> Escrever redação</Link>
              <Link href="/redacao/temas" className="rd-bt rd-bt-v">Quero um tema</Link>
            </>
          )}
        </div>
      </header>

      {!iaAtiva && <Aviso tom="alerta">O professor de IA ainda não foi ativado neste ambiente (a equipe precisa configurar o provedor de IA). Você já pode escrever e salvar rascunhos; a correção fica disponível assim que a IA for ativada.</Aviso>}

      <div className="rd-mesa">
        {/* a última nota, na laca */}
        <section className="rd-nota rd-laca" aria-labelledby="rd-nota-t" data-testid="redacao-desempenho">
          <h2 id="rd-nota-t">Sua última nota</h2>
          {ultima ? (
            <>
              <Link href={`/redacao/${ultima.id}`} className="rd-nota-n" aria-label={`Nota ${ultima.score} de ${ultima.max}, ${selo(pct!)}. Abrir a correção`}><b className="rd-numero">{ultima.score}</b><span>de {ultima.max}</span></Link>
              <p className="rd-nota-s"><b>{selo(pct!)}.</b> {delta !== null ? `${delta >= 0 ? "+" : ""}${delta} pontos em relação à anterior` : "Corrija outra para comparar"}</p>
              {serie.length > 1 && <Tinta pontos={serie} />}
              {competencias.length > 0 && (
                <ul className="rd-comp">
                  {competencias.map((c) => (
                    <li key={c.key} title={c.label}><span>{c.label.split(" — ")[0]}</span><i aria-hidden><i style={{ width: `${c.max ? (c.score / c.max) * 100 : 0}%` }} /></i><b>{c.score}<small>/{c.max}</small></b></li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <><p className="rd-nota-v">Ela aparece aqui depois da primeira correção, com os pontos de cada competência.</p><Link href="/redacao/escrever" className="rd-bt">Escrever a primeira</Link></>
          )}
        </section>

        {/* a folha de prova: cada redação é uma linha, com a nota na margem */}
        <section className="rd-prova" aria-labelledby="rd-prova-t">
          <div className="rd-prova-t"><h2 id="rd-prova-t">Suas redações</h2>{hist.length > 0 && <Link href="/redacao/historico">Histórico <ArrowRight aria-hidden /></Link>}</div>
          {recentes.length === 0 ? (
            <p className="rd-prova-v">A folha está em branco. Cada redação que você escrever vira uma linha aqui, com a nota na margem.</p>
          ) : (
            <ul>
              {recentes.map((h) => (
                <li key={h.id}>
                  <Link href={h.status === "rascunho" || h.status === "falhou" ? `/redacao/escrever?id=${h.id}` : `/redacao/${h.id}`}>
                    <b data-nota={h.score !== null ? "" : undefined}>{h.score !== null ? h.score : statusTxt(h)}</b>
                    <span><strong>{h.themeTitle || h.title}</strong><small>{quando(h.createdAt)} · {MODALIDADE_LABEL[h.modality] ?? h.modality}</small></span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <nav className="rd-destinos" aria-label="Treino de redação">
        {DESTINOS.map((x) => (
          <Link key={x.href} href={x.href}>
            {/* eslint-disable-next-line @next/next/no-img-element -- arte decorativa, já em WebP no tamanho de uso */}
            <img src={`/redacao/cena-${x.cena}.webp`} alt="" width={800} height={600} loading="lazy" decoding="async" draggable={false} />
            <span><b>{x.t}</b><small>{x.d}</small></span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
