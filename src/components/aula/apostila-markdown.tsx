import { CalculoVisual } from "@/components/aula/calculo-visual";
import { LINGUAGENS_CALCULO } from "@/domain/content/calc-visual";
import { converterCalculosEmTexto } from "@/domain/content/calculos-em-texto";
import ReactMarkdown from "react-markdown";
import { limparMatematica } from "@/domain/lesson/math-text";
import remarkGfm from "remark-gfm";
import type { ElementContent } from "hast";
import { Children, isValidElement, cloneElement, type ReactElement, type ReactNode } from "react";
import { isRevokedLegalLine } from "@/components/markdown";
import { CalloutIcon } from "@/components/aula/callout-icon";
import { BlocoEditorial } from "@/components/aula/editorial/blocos";
import { SINAIS, sinalDe } from "@/components/aula/editorial/icones";
import { blocosDe, legendaDosSinais } from "@/domain/content/blocos";
import { calloutKindOf, leadingLabelKind, type CalloutKind } from "@/domain/content/callout-kind";
import { PENA_MARK, highlightLegal, legalLevel, legalParagraphs, splitLegalLabel } from "@/domain/content/legal-format";

function textOf(n: ElementContent | undefined): string {
  if (!n) return "";
  if (n.type === "text") return n.value;
  if (n.type === "element") return n.children.map(textOf).join("");
  return "";
}

/**
 * Markdown da aula com o visual do PDF do APROVUM: negrito preto, listas com marcador
 * quadrado vermelho, listas numeradas em vermelho, tabelas com cabeçalho preto e filete
 * vermelho, citações como caixas cinza com barra vermelha. HTML bruto não é interpretado.
 */
/** Lei seca: o título do assunto ("Art. 2º — Abolitio criminis…") e todos os dispositivos dele (caput, §, incisos) formam UM card só. */
const HEAD_LINE = /^(?:#{1,6}\s+\S|\*\*\s*(?:Art\.?\s*\d|\d+\.)[^*]*\*\*\s*$)/;
function legalGroups(md: string): Array<{ head: string | null; body: string }> {
  const groups: Array<{ head: string | null; body: string[] }> = [{ head: null, body: [] }];
  for (const raw of md.split("\n")) {
    const l = raw.replace(/^>\s?/, "").trim();
    if (HEAD_LINE.test(l)) groups.push({ head: l, body: [] });
    else groups.at(-1)!.body.push(raw);
  }
  return groups.map((g) => ({ head: g.head, body: g.body.join("\n").trim() })).filter((g) => g.head || g.body);
}

/** Rótulos que merecem painel próprio na leitura; os demais viram apenas a abertura do parágrafo, para o texto respirar. */
const PAINEL: ReadonlySet<CalloutKind> = new Set<CalloutKind>(["pegadinha", "atencao", "excecao", "mnemonico", "conceito", "lembrar", "importante"]);
/** Tira o sinal (📘, ⚠️…) do começo do primeiro trecho: no lugar dele entra o ícone desenhado. */
function semSinal(c: ReactNode): ReactNode { const [a, ...resto] = Children.toArray(c); if (typeof a === "string") return [a.replace(/^\s*(📜|📘|🔎|✅|💡|❌|⚠️|⚖️|🚨|🧠|🎯|📅)\s*/u, ""), ...resto]; if (isValidElement(a)) { const e = a as ReactElement<{ children?: ReactNode }>; return [cloneElement(e, undefined, semSinal(e.props.children)), ...resto]; } return c; }
type No = { type: string; tagName?: string; value?: string; children?: No[] };
const uteis = (n: No | undefined) => (n?.children ?? []).filter((x) => !(x.type === "text" && !x.value?.trim()));
/** o parágrafo (ou item) abre com um trecho em negrito que funciona como título dele? */
const abreEmNegrito = (n: No | undefined): string | null => { const f = uteis(n), p = f[0]?.tagName === "p" ? uteis(f[0]) : f; if (p[0]?.tagName !== "strong" || p.length < 2) return null; const t = textOf(p[0] as unknown as ElementContent).trim(), depois = textOf(p[1] as unknown as ElementContent); return t.length <= 110 && (/[.:?!]$/.test(t) || /^\s*(\([^)]{1,60}\))?\s*[:—–]/.test(depois)) ? t : null; };

export function ApostilaMarkdown({ children, legal = false, subject = null, titulo = "", kind = "", chave = "" }: { children: string; legal?: boolean; subject?: string | null; titulo?: string; /** tipo da seção: decide quais formas o texto pode assumir */ kind?: string; /** id da seção, para guardar o que o aluno já fez */ chave?: string }) {
  // aulas antigas trazem as contas em texto: cada conta sozinha na linha vira o caderno passo a passo
  if (!legal) {
    const md = converterCalculosEmTexto(children), blocos = blocosDe(md, kind), legenda = legendaDosSinais(md), curto = (t: string) => <MdInner legal={false}>{t}</MdInner>;
    return <div className="ap-md">{blocos.map((b, i) => (b.t === "texto" ? <MdInner key={i} legal={false} subject={subject} titulo={titulo}>{b.md}</MdInner> : <BlocoEditorial key={i} b={b} chave={`${chave}:${i}`} legenda={legenda} texto={curto} />))}</div>;
  }
  const groups = legalGroups(children);
  return (
    <div className="ap-md ap-lei">
      {groups.map((g, i) =>
        g.head && g.body ? (
          <section key={i} className="ap-lei-card">
            <div className="ap-lei-cab"><MdInner legal>{g.head}</MdInner></div>
            <div className="ap-lei-corpo"><MdInner legal>{g.body}</MdInner></div>
          </section>
        ) : (
          <div key={i} className={g.head ? "ap-lei-faixa" : undefined}><MdInner legal>{g.head ?? g.body}</MdInner></div>
        ),
      )}
    </div>
  );
}

function MdInner({ children, legal = false, subject = null, titulo = "" }: { children: string; legal?: boolean; subject?: string | null; titulo?: string }) {
  let ctxTitulo = titulo;
  // Quem está no bloco de exemplo/caso (parágrafos em itálico) até o próximo título.
  let mode: "ex" | null = null;
  let juizo: "erro" | "ok" | null = null; // "Exemplo incorreto:" / "Forma adequada:" dão o tom da lista seguinte
  let exemploAntes = false; // acabou de passar o rótulo "EXEMPLO:": a lista seguinte vira lousa desenhada
  return (
    <>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        components={{
          a: ({ href, children: c }) => {
            const safe = href && /^(https?:|\/)/.test(href) ? href : undefined;
            return (
              <a href={safe} rel="noopener noreferrer nofollow" target={safe?.startsWith("http") ? "_blank" : undefined}>
                {c}
              </a>
            );
          },
          img: () => null,
          h1: ({ node, children: c }) => { mode = null; juizo = null; ctxTitulo = textOf(node as unknown as ElementContent).trim() || ctxTitulo; exemploAntes = /^\W*(exemplo|caso)\b/i.test(textOf(node as unknown as ElementContent)); return <h4 className="ap-md-h">{c}</h4>; },
          h2: ({ node, children: c }) => { mode = null; ctxTitulo = textOf(node as unknown as ElementContent).trim() || ctxTitulo; exemploAntes = /^\W*(exemplo|caso)\b/i.test(textOf(node as unknown as ElementContent)); return <h4 className="ap-md-h">{c}</h4>; },
          h3: ({ node, children: c }) => { mode = null; juizo = null; ctxTitulo = textOf(node as unknown as ElementContent).trim() || ctxTitulo; exemploAntes = /^\W*(exemplo|caso)\b/i.test(textOf(node as unknown as ElementContent)); return <h4 className="ap-md-h">{c}</h4>; },
          h4: ({ node, children: c }) => { exemploAntes = /^\W*(exemplo|caso)\b/i.test(textOf(node as unknown as ElementContent)); mode = /exemplo|caso/i.test(textOf(node as unknown as ElementContent)) ? "ex" : null; return <h4 className="ap-md-h">{c}</h4>; },
          ul: ({ node, children: c }) => { const j = juizo, itens = uteis(node as unknown as No); return <ul className={itens.length > 1 && itens.every((x) => abreEmNegrito(x)) ? "ap-defs" : undefined} data-juizo={j ?? undefined}>{c}</ul>; },
          ol: ({ start, children: c }) => (
            <ol start={start ?? undefined} style={start && start > 1 ? { counterReset: `ap-ol ${start - 1}` } : undefined}>{c}</ol>
          ),
          li: ({ node, children: c }) => {
            const t = textOf(node as unknown as ElementContent).trim();
            if (!legal && isHeadingItem(t)) { mode = /exemplo|caso/i.test(t) ? "ex" : null; return <li className="ap-li-titulo">{c}</li>; }
            return <li>{c}</li>;
          },
          pre: ({ node, children: c }) => {
            // bloco de cálculo (```conta, ```fracao…): vira o passo a passo visual; qualquer outro bloco continua como código
            const cod = (node as unknown as { children?: Array<{ properties?: { className?: string[] } }> } | undefined)?.children?.[0];
            const lang = cod?.properties?.className?.find((x) => x.startsWith("language-"))?.slice(9);
            if (lang && (LINGUAGENS_CALCULO as readonly string[]).includes(lang)) return <CalculoVisual linguagem={lang} corpo={textOf(cod as unknown as ElementContent).replace(/\n$/, "")} />;
            return <pre>{c}</pre>;
          },
          p: ({ node, children: c }) => {
            if (!legal) {
              const t = textOf(node as unknown as ElementContent).trim();
              const lk = leadingLabelKind(t);
              if (isLabelLine(t) && lk === "exemplo") exemploAntes = true;
              else if (t.length <= 70 && /^\W*(exemplo|caso)\b/i.test(t)) exemploAntes = true;
              juizo = null; if (t.length <= 60 && /:$/.test(t)) juizo = /incorret|errad|inadequad/i.test(t) ? "erro" : /\b(corret|adequad|certo|certa)/i.test(t) ? "ok" : null;
              // "**1. Título**" sozinho na linha é o título do trecho
              const f = uteis(node as unknown as No);
              if (f.length === 1 && f[0]!.tagName === "strong" && t.length <= 160) { const n = /^(\d{1,2})[.)]\s+(.*)$/.exec(t); return <h4 className="ap-md-h" data-juizo={juizo ?? undefined}>{n && <span className="ap-md-n">{n[1]}</span>}{n ? n[2] : t}</h4>; }
              if (isLabelLine(t)) return <p className="ap-rotulo" data-juizo={juizo ?? undefined}>{c}</p>;
              const s = sinalDe(t); if (s) { const { I, fam } = SINAIS[s.emoji]!; return <p className="ap-nota" data-fam={fam}><I size={20} strokeWidth={1.9} aria-hidden /><span className="ap-nota-txt">{semSinal(c)}</span></p>; }
              if (lk && PAINEL.has(lk)) return <p className="ap-nota" data-fam={FAM[lk] ?? "texto"}><CalloutIcon kind={lk} size={20} /><span className="ap-nota-txt">{c}</span></p>;
              if (abreEmNegrito(node as unknown as No)) return <p className="ap-abre">{c}</p>;
              return <p className={mode === "ex" ? "ap-ex" : undefined}>{c}</p>;
            }
            const revoked = !!node && isRevokedLegalLine(textOf(node as unknown as ElementContent));
            return <LegalPara revoked={revoked}>{c}</LegalPara>;
          },
          blockquote: ({ node, children: c }) => {
            if (legal) return <div className="ap-lei-bloco">{c}</div>;
            const cru = textOf(node as unknown as ElementContent).trim(), sinal = sinalDe(cru);
if (sinal) return <div className="ap-bq">{c}</div>; // o parágrafo de dentro já vira o painel do sinal
            const k = calloutKindOf(cru);
            if (!k) return <aside className="ap-callout">{c}</aside>;
            return (
              <aside className="ap-callout ap-callout-ico" data-fam={FAM[k] ?? "texto"}>
                <CalloutIcon kind={k} size={20} />
                <div className="ap-callout-corpo">{c}</div>
              </aside>
            );
          },
          table: ({ node, children: c }) => (
            <div className="ap-tabela" data-cols={uteis(uteis(uteis(node as unknown as No)[0])[0]).length || undefined} role="region" aria-label="Tabela" tabIndex={0}>
              <table>{c}</table>
            </div>
          ),
        }}
      >
        {legal ? legalParagraphs(children) : limparMatematica(children)}
      </ReactMarkdown>
    </>
  );
}

/** Família de cor de cada rótulo reconhecido. */
const FAM: Partial<Record<CalloutKind, string>> = { pegadinha: "prova", atencao: "prova", excecao: "prova", importante: "prova", mnemonico: "memoria", lembrar: "memoria", dica: "memoria", resumo: "memoria", jurisprudencia: "juris", doutrina: "doutrina", fundamento: "lei", pena: "lei", prazo: "lei" };
/** Item de lista em CAIXA ALTA e curto ("4. EXEMPLO PRÁTICO"): é título de bloco, não item comum. */
function isHeadingItem(t: string): boolean {
  return t.length > 3 && t.length <= 60 && !/[a-zà-ú]/.test(t) && /[A-ZÀ-Ú]{3}/.test(t);
}
/** Linha curta que só rotula o que vem depois ("Enunciado:", "Resolução:", "ATENÇÃO:"). */
function isLabelLine(t: string): boolean {
  return t.length <= 40 && /^[^.!?]+:$/.test(t);
}

/** Um dispositivo da lei: rótulo (Art./§/inciso) à esquerda e texto com as partes-chave coloridas. */
function LegalPara({ children, revoked }: { children: ReactNode; revoked: boolean }) {
  const parts = Children.toArray(children);
  const first = typeof parts[0] === "string" ? (parts[0] as string) : "";
  const plain = parts.every((x) => typeof x === "string") ? parts.join("") : null;
  if (plain !== null && /^Art\.?\s*\d+[^.:]{0,8}:\s*$/i.test(plain.trim())) return <p className="ap-lei-titulo">{plain.trim().replace(/:$/, "")}</p>;
  const sp = first ? splitLegalLabel(first) : null;
  const level = sp ? legalLevel(sp.label) : "texto";
  const all: ReactNode[] = sp ? [sp.rest, ...parts.slice(1)] : parts;
  // A pena do dispositivo vem depois da marca: vira um bloco dentro do mesmo card.
  const cut = all.findIndex((x) => typeof x === "string" && x.includes(PENA_MARK));
  let body = all;
  let pena: ReactNode[] = [];
  if (cut >= 0) {
    const [before, after] = (all[cut] as string).split(PENA_MARK);
    body = [...all.slice(0, cut), before!.trimEnd()];
    pena = [after!.trimStart(), ...all.slice(cut + 1)];
  }
  const paint = (nodes: ReactNode[], key: string) =>
    nodes.map((x, i) =>
      typeof x === "string" && !revoked
        ? highlightLegal(x).map((p, j) => (p.k ? <span key={`${key}${i}-${j}`} className={p.k === "r" ? "ap-hl-r" : "ap-hl-a"}>{p.t}</span> : p.t))
        : x,
    );
  const rendered = paint(body, "b");
  const penaRendered = pena.length ? paint(pena, "p") : null;
  return (
    <p className={`ap-disp ap-disp-${level}${revoked ? " ap-revogado" : ""}`}>
      {sp && <span className="ap-disp-rot">{sp.label}</span>}
      <span className="ap-disp-txt">{rendered}{penaRendered && <span className="ap-pena">{penaRendered}</span>}</span>
    </p>
  );
}
