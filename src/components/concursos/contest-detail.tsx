"use client";

import { ArrowRight, BadgeCheck, CalendarDays, ExternalLink, GraduationCap, Info, Landmark, MapPin, Users, Wallet, type LucideIcon } from "lucide-react";
import { CONTEST_STATUS, daysUntil } from "@/domain/gamification/home";
import { UF_NAME, formatDescription, inlineParts } from "@/domain/concursos";
import { CARREIRA_LABEL, ORGAO_LABEL, carreiraOf, certezaOf, dateBR, editalUrl, etapasOf, orgOf } from "@/domain/concursos-busca";
import type { Contest } from "@/server/services/gamification";
import { FavButton, PrazoLinha } from "./contest-card";

function Linha({ Icon, label, children }: { Icon: LucideIcon; label: string; children: React.ReactNode }) {
  return (
    <div className="cx-det-linha">
      <dt><Icon aria-hidden />{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

const ND = <span className="cx-nd">Não informado</span>;

/** Visualização detalhada do concurso: tudo que o catálogo traz, com fonte e grau de confirmação. */
export function ContestDetail({ c, today, fav, onFav, relacionados, onOpen }: { c: Contest; today: string; fav: boolean; onFav: (id: string) => void; relacionados: Contest[]; onOpen: (id: string) => void }) {
  const cert = certezaOf(c);
  const url = editalUrl(c);
  const dias = daysUntil(c.examDate, c.examDateConfirmed, today);
  const org = orgOf(c);
  const local = [c.city, c.uf ? UF_NAME[c.uf] : null].filter(Boolean).join(" / ");
  return (
    <div className="cx-det" data-testid="detalhe-concurso">
      <header className="cx-det-topo">
        {org ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="cx-selo cx-selo-lg" src={org.logo} alt="" width={256} height={256} decoding="async" />
        ) : (
          <span className="cx-selo cx-selo-lg cx-selo-vazio" aria-hidden><Landmark /></span>
        )}
        <div className="cx-det-tit">
          <p className="cx-orgao">{ORGAO_LABEL(c)}</p>
          <h2 id="cx-det-titulo" className="cx-nome cx-nome-lg">{c.name}</h2>
        </div>
        <FavButton c={c} fav={fav} onFav={onFav} />
      </header>

      <div className="cx-det-cargo cx-cargo" data-vazio={c.roleName ? undefined : ""}>
        <small>Cargo</small>
        <b>{c.roleName ?? "Confira no edital"}</b>
      </div>

      <ul className="cx-etapas" aria-label="Situação">
        <li className="cx-tag cx-tag-forte">{CONTEST_STATUS[c.status] ?? c.status}</li>
        {etapasOf(c).filter((e) => e !== CONTEST_STATUS[c.status]).map((e) => <li key={e} className="cx-tag">{e}</li>)}
        <li className="cx-tag">{CARREIRA_LABEL[carreiraOf(c)]}</li>
        <li className="cx-tag cx-tag-cert" data-tipo={cert.tipo}>{cert.tipo === "confirmada" ? <BadgeCheck aria-hidden /> : <Info aria-hidden />}{cert.label}</li>
      </ul>

      {c.status === "inscricoes_abertas" && <PrazoLinha c={c} today={today} />}

      <dl className="cx-det-lista">
        <Linha Icon={Users} label="Vagas">{c.vacancies != null ? c.vacancies.toLocaleString("pt-BR") : ND}</Linha>
        <Linha Icon={Wallet} label="Remuneração">{c.salary ?? ND}</Linha>
        <Linha Icon={GraduationCap} label="Escolaridade">{c.education ?? ND}</Linha>
        <Linha Icon={Landmark} label="Banca">{c.banca ?? ND}</Linha>
        <Linha Icon={MapPin} label="Local">{local ? `${local}${c.location ? ` — ${c.location}` : ""}` : ND}</Linha>
        {c.status !== "inscricoes_abertas" && (c.registrationStart || c.registrationEnd) && (
          <Linha Icon={CalendarDays} label="Inscrições">{[c.registrationStart && dateBR(c.registrationStart), c.registrationEnd && dateBR(c.registrationEnd)].filter(Boolean).join(" a ")}</Linha>
        )}
        <Linha Icon={CalendarDays} label="Prova">{c.examDate ? `${dateBR(c.examDate)}${c.examDateConfirmed ? "" : " (a confirmar)"}${dias != null ? ` · faltam ${dias} ${dias === 1 ? "dia" : "dias"}` : ""}` : "Data a definir"}</Linha>
      </dl>

      {c.description && <Descricao text={c.description} />}

      <p className="cx-fonte">
        Fonte: {c.sourceUrl ? <a href={c.sourceUrl} target="_blank" rel="noopener noreferrer">{c.sourceName}</a> : c.sourceName} · atualizado em {dateBR(c.infoUpdatedAt)}
      </p>

      <div className="cx-acoes cx-acoes-det">
        {url ? (
          <a className="cx-btn cx-btn-red" href={url} target="_blank" rel="noopener noreferrer">Acessar edital original <ExternalLink aria-hidden /></a>
        ) : (
          <span className="cx-btn cx-btn-off" aria-disabled="true">Edital indisponível</span>
        )}
      </div>

      {relacionados.length > 0 && (
        <section className="cx-rel" aria-label="Concursos relacionados">
          <h3>Mais deste órgão ou estado</h3>
          <ul>
            {relacionados.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => onOpen(r.id)}>
                  <span><b>{r.name}</b><small>{[r.roleName, CONTEST_STATUS[r.status] ?? r.status].filter(Boolean).join(" · ")}</small></span>
                  <ArrowRight aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** Texto com **negrito** em destaque (os asteriscos nunca aparecem). */
function Inline({ text }: { text: string }) {
  return <>{inlineParts(text).map((p, i) => (p.b ? <strong key={i}>{p.t}</strong> : <span key={i}>{p.t}</span>))}</>;
}

const NUM = /^[\d.,%R$\s*]+$/;

/** Descrição escrita pela equipe: parágrafos, cargos com requisito e salário, listas e tabelas. */
function Descricao({ text }: { text: string }) {
  const blocks = formatDescription(text);
  return (
    <div className="cx-desc" data-testid="descricao-concurso">
      {blocks.map((b, i) =>
        b.kind === "titulo" ? (
          <p key={i} className="cx-desc-titulo">{b.text}</p>
        ) : b.kind === "tabela" ? (
          <div key={i} className="cx-desc-tabela" role="region" aria-label="Tabela" tabIndex={0}>
            <table>
              <thead><tr>{b.head.map((h, j) => <th key={j} className={j > 0 && b.rows.every((r) => NUM.test(r[j] ?? "")) ? "num" : undefined}>{h}</th>)}</tr></thead>
              <tbody>
                {b.rows.map((r, j) => (
                  <tr key={j} className={/^\**\s*total/i.test(r[0] ?? "") ? "total" : undefined}>
                    {b.head.map((_, k) => <td key={k} className={k > 0 && NUM.test(r[k] ?? "") ? "num" : undefined}><Inline text={r[k] ?? ""} /></td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : b.kind === "text" ? (
          <p key={i}><Inline text={b.text} /></p>
        ) : b.kind === "list" ? (
          <ul key={i} className="cx-desc-lista">{b.items.map((t, j) => <li key={j}><Inline text={t} /></li>)}</ul>
        ) : (
          <ul key={i} className="cx-desc-cargos">
            {b.rows.map((r, j) => (
              <li key={j}>
                <span><b>{r.cargo}</b>{r.requisito && <small>{r.requisito}</small>}</span>
                {r.valor && <em>{r.valor}</em>}
              </li>
            ))}
          </ul>
        ),
      )}
    </div>
  );
}
