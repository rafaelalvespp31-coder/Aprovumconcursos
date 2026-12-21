"use client";

import { ArrowRight, BadgeCheck, CalendarDays, CircleDashed, ExternalLink, GraduationCap, Info, Landmark, MapPin, Star, Users, Wallet, type LucideIcon } from "lucide-react";
import { CONTEST_STATUS } from "@/domain/gamification/home";
import { UF_NAME } from "@/domain/concursos";
import { CARREIRA_LABEL, ORGAO_LABEL, carreiraOf, certezaOf, dateBR, editalUrl, etapasOf, orgOf, prazoOf, type Prazo } from "@/domain/concursos-busca";
import type { Contest } from "@/server/services/gamification";

export interface CardProps {
  c: Contest;
  today: string;
  fav: boolean;
  onFav: (id: string) => void;
  onOpen: (id: string) => void;
}

const NAO = "Não informado";

/** Arte do órgão (brasão) como fundo do card; sem arte, painel neutro com o nome do órgão. */
function Media({ c, className = "", vertical = false }: { c: Contest; className?: string; vertical?: boolean }) {
  const art = c.imageUrl;
  // Card grande lado a lado: a arte vertical do órgão (capa) preenche a coluna sem cortar o brasão.
  const capa = vertical ? orgOf(c)?.capa : undefined;
  return (
    <div className={`cx-media ${className}`} data-vazio={art ? undefined : ""}>
      {art ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={capa ? "cx-art-card" : undefined} src={art} alt="" width={800} height={512} loading="lazy" decoding="async" />
          {capa && (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="cx-art-capa" src={capa} alt="" width={540} height={960} loading="lazy" decoding="async" />
          )}
        </>
      ) : (
        <span className="cx-media-vazio" aria-hidden>
          <Landmark />
          <b>{ORGAO_LABEL(c)}</b>
        </span>
      )}
    </div>
  );
}

export function FavButton({ c, fav, onFav, className = "" }: Pick<CardProps, "c" | "fav" | "onFav"> & { className?: string }) {
  return (
    <button type="button" className={`cx-fav ${className}`} data-on={fav ? "" : undefined} onClick={() => onFav(c.id)} aria-pressed={fav} aria-label={fav ? `Remover ${c.name} dos favoritos` : `Favoritar ${c.name}`} data-testid="favoritar">
      <Star aria-hidden />
    </button>
  );
}

function Fact({ Icon, label, value }: { Icon: LucideIcon; label: string; value: string | null }) {
  return (
    <div className="cx-fact">
      <dt><Icon aria-hidden />{label}</dt>
      <dd data-vazio={value ? undefined : ""}>{value ?? NAO}</dd>
    </div>
  );
}

function prazoTexto(p: Prazo): string {
  if (p.nivel === "encerrado") return "Prazo encerrado";
  if (p.dias === 0) return "Último dia";
  if (p.dias === 1) return "Termina amanhã";
  return `Faltam ${p.dias} dias`;
}

/** Prazo de inscrição: vermelho só quando o fim está próximo; sem data cadastrada, diz isso em vez de inventar. */
export function PrazoLinha({ c, today }: { c: Contest; today: string }) {
  const p = prazoOf(c, today);
  const periodo = c.registrationStart && c.registrationEnd ? `${dateBR(c.registrationStart)} a ${dateBR(c.registrationEnd)}` : c.registrationEnd ? `até ${dateBR(c.registrationEnd)}` : null;
  return (
    <div className="cx-prazo" data-nivel={p?.nivel ?? "nenhum"}>
      <CalendarDays aria-hidden />
      <span className="cx-prazo-txt"><small>Inscrição</small><b>{periodo ?? "Prazo não informado"}</b></span>
      {p && <em className="cx-prazo-chip">{prazoTexto(p)}</em>}
    </div>
  );
}

function Edital({ c, primary = true }: { c: Contest; primary?: boolean }) {
  const url = editalUrl(c);
  return url ? (
    <a className={primary ? "cx-btn cx-btn-red" : "cx-btn cx-btn-line"} href={url} target="_blank" rel="noopener noreferrer" data-testid="ver-edital">
      Visualizar edital <ExternalLink aria-hidden />
    </a>
  ) : (
    <span className="cx-btn cx-btn-off" aria-disabled="true" title="O link do edital ainda não foi cadastrado">Edital indisponível</span>
  );
}

function Cargo({ c, rotulo = "Cargo" }: { c: Contest; rotulo?: string }) {
  return (
    <div className="cx-cargo" data-vazio={c.roleName ? undefined : ""}>
      <small>{rotulo}</small>
      <b>{c.roleName ?? "Confira no edital"}</b>
    </div>
  );
}

function Rodape({ c }: { c: Contest }) {
  const cert = certezaOf(c);
  return (
    <p className="cx-cert" data-tipo={cert.tipo}>
      {cert.tipo === "confirmada" ? <BadgeCheck aria-hidden /> : <Info aria-hidden />}
      <span>{cert.label}</span>
      <i aria-hidden>·</i>
      <span>Atualizado em {dateBR(c.infoUpdatedAt)}</span>
    </p>
  );
}

/** Card de edital com inscrições abertas: o cargo tem o mesmo peso visual do nome do concurso. */
export function OpenCard({ c, today, fav, onFav, onOpen }: CardProps) {
  return (
    <article className="cx-card" data-tilt data-reveal data-testid="concurso" aria-labelledby={`cx-t-${c.id}`}>
      <div className="cx-card-media">
        <Media c={c} />
        <span className="cx-chip cx-chip-red"><i aria-hidden />Inscrições abertas</span>
        <FavButton c={c} fav={fav} onFav={onFav} />
      </div>
      <div className="cx-card-corpo">
        <p className="cx-orgao">{ORGAO_LABEL(c)}{c.uf ? <span> · {c.uf}</span> : null}</p>
        <h3 id={`cx-t-${c.id}`} className="cx-nome">{c.name}</h3>
        <Cargo c={c} />
        <dl className="cx-facts">
          <Fact Icon={Users} label="Vagas" value={c.vacancies != null ? c.vacancies.toLocaleString("pt-BR") : null} />
          <Fact Icon={Wallet} label="Remuneração" value={c.salary} />
          <Fact Icon={GraduationCap} label="Escolaridade" value={c.education ?? null} />
          <Fact Icon={Landmark} label="Banca" value={c.banca ?? null} />
        </dl>
        <PrazoLinha c={c} today={today} />
        <div className="cx-acoes">
          <Edital c={c} />
          <button type="button" className="cx-btn cx-btn-ghost" onClick={() => onOpen(c.id)} data-testid="detalhes">Detalhes</button>
        </div>
        <Rodape c={c} />
      </div>
    </article>
  );
}

/** Oportunidade prioritária: card maior, mesmas informações essenciais, sem excesso de texto. */
export function FeaturedCard({ c, today, fav, onFav, onOpen, motivo }: CardProps & { motivo: "destaque" | "prazo" }) {
  return (
    <article className="cx-dest" data-reveal data-testid="concurso-destaque" aria-labelledby={`cx-t-${c.id}`}>
      <div className="cx-dest-media">
        <Media c={c} vertical />
        <span className="cx-chip cx-chip-dark"><Star aria-hidden />{motivo === "destaque" ? "Em destaque" : "Prazo mais próximo"}</span>
      </div>
      <div className="cx-dest-corpo">
        <div className="cx-dest-topo">
          <span className="cx-chip cx-chip-red"><i aria-hidden />Inscrições abertas</span>
          <FavButton c={c} fav={fav} onFav={onFav} className="cx-fav-claro" />
        </div>
        <p className="cx-orgao">{ORGAO_LABEL(c)}{c.uf ? <span> · {UF_NAME[c.uf] ?? c.uf}</span> : null}</p>
        <h3 id={`cx-t-${c.id}`} className="cx-nome cx-nome-lg">{c.name}</h3>
        <Cargo c={c} />
        <dl className="cx-facts cx-facts-4">
          <Fact Icon={Users} label="Vagas" value={c.vacancies != null ? c.vacancies.toLocaleString("pt-BR") : null} />
          <Fact Icon={Wallet} label="Remuneração" value={c.salary} />
          <Fact Icon={GraduationCap} label="Escolaridade" value={c.education ?? null} />
          <Fact Icon={Landmark} label="Banca" value={c.banca ?? null} />
        </dl>
        <PrazoLinha c={c} today={today} />
        <div className="cx-acoes">
          <Edital c={c} />
          <button type="button" className="cx-btn cx-btn-ghost" onClick={() => onOpen(c.id)} data-testid="detalhes">Ver detalhes <ArrowRight aria-hidden /></button>
        </div>
        <Rodape c={c} />
      </div>
    </article>
  );
}

/** Edital previsto: selo da etapa, rótulos honestos ("estimada", "prevista") e distinção entre confirmado e expectativa. */
export function PrevistoCard({ c, fav, onFav, onOpen }: CardProps) {
  const cert = certezaOf(c);
  const confirmado = cert.tipo === "confirmada";
  const org = orgOf(c);
  const etapas = etapasOf(c);
  return (
    <article className="cx-prev" data-reveal data-testid="concurso" data-tipo={cert.tipo} aria-labelledby={`cx-t-${c.id}`}>
      <header className="cx-prev-topo">
        {org ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="cx-selo" src={org.logo} alt="" width={256} height={256} loading="lazy" decoding="async" />
        ) : (
          <span className="cx-selo cx-selo-vazio" aria-hidden><Landmark /></span>
        )}
        <div className="cx-prev-tit">
          <p className="cx-orgao">{ORGAO_LABEL(c)}{c.uf ? <span> · {c.uf}</span> : null}</p>
          <h3 id={`cx-t-${c.id}`} className="cx-nome cx-nome-sm">{c.name}</h3>
        </div>
        <FavButton c={c} fav={fav} onFav={onFav} />
      </header>
      <ul className="cx-etapas" aria-label="Etapa do concurso">
        {etapas.map((e) => <li key={e} className="cx-tag">{e}</li>)}
        <li className="cx-tag cx-tag-cert" data-tipo={cert.tipo}>{confirmado ? <BadgeCheck aria-hidden /> : <CircleDashed aria-hidden />}{confirmado ? "Confirmado" : "Expectativa"}</li>
      </ul>
      <Cargo c={c} rotulo={c.roleName && confirmado ? "Cargo" : "Cargo previsto"} />
      <dl className="cx-facts cx-facts-3">
        <Fact Icon={Wallet} label={confirmado ? "Remuneração" : "Remuneração estimada"} value={c.salary} />
        <Fact Icon={Users} label={confirmado ? "Vagas" : "Vagas previstas"} value={c.vacancies != null ? c.vacancies.toLocaleString("pt-BR") : null} />
        <Fact Icon={GraduationCap} label="Escolaridade" value={c.education ?? null} />
        <Fact Icon={MapPin} label="Etapa atual" value={CONTEST_STATUS[c.status] ?? c.status} />
      </dl>
      {!confirmado && <p className="cx-aviso"><Info aria-hidden />Informação não confirmada: pode mudar até a publicação do edital.</p>}
      <footer className="cx-prev-rodape">
        <Rodape c={c} />
        <button type="button" className="cx-btn cx-btn-line cx-btn-sm" onClick={() => onOpen(c.id)} data-testid="detalhes">Detalhes</button>
      </footer>
    </article>
  );
}

/** Linha compacta para editais em andamento ou encerrados (fora das duas seções principais). */
export function OutroItem({ c, fav, onFav, onOpen }: Omit<CardProps, "today">) {
  return (
    <li className="cx-outro" data-testid="concurso-outro">
      <div className="cx-outro-txt">
        <p className="cx-orgao">{ORGAO_LABEL(c)}{c.uf ? <span> · {c.uf}</span> : null}</p>
        <h3 className="cx-nome cx-nome-sm">{c.name}</h3>
        <p className="cx-outro-meta"><b>{c.roleName ?? "Cargo não informado"}</b><i aria-hidden>·</i>{CONTEST_STATUS[c.status] ?? c.status}<i aria-hidden>·</i>{CARREIRA_LABEL[carreiraOf(c)]}</p>
      </div>
      <button type="button" className="cx-btn cx-btn-line cx-btn-sm" onClick={() => onOpen(c.id)}>Detalhes</button>
      <FavButton c={c} fav={fav} onFav={onFav} />
    </li>
  );
}
