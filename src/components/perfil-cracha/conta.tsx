"use client";

import { useId, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, Bell, ChevronDown, Download, LogOut } from "lucide-react";
import { usePush } from "@/components/push/use-push";
import { GuiaInstalar } from "@/components/push/guia-instalar";
import { TemaSeletor, useTema } from "@/components/tema/tema-toggle";
import { deleteMyAccountAction, exportMyDataAction } from "@/app/(app)/perfil/dados-actions";
import type { Campos, DadosPerfil } from "./tipos";

function Linha({ id, titulo, valor, aberta, alternar, children, testid }: { id: string; titulo: string; valor?: string; aberta: boolean; alternar: (id: string) => void; children: ReactNode; testid?: string }) {
  const u = useId();
  return (
    <div className="pf-linha" id={id === "plano" ? "plano" : undefined} data-aberta={aberta ? "" : undefined} data-testid={testid}>
      <h3><button type="button" aria-expanded={aberta} aria-controls={u} onClick={() => alternar(id)}><span>{titulo}</span>{valor && <em>{valor}</em>}<ChevronDown aria-hidden /></button></h3>
      <div className="pf-dobra" id={u} inert={!aberta}><div><div className="pf-dentro">{children}</div></div></div>
    </div>
  );
}

export function Equipe({ equipe }: { equipe: NonNullable<DadosPerfil["equipe"]> }) {
  const { admin, itens, notas } = equipe, atalhos = admin ? itens.filter((i) => !i.badge).slice(0, 3) : itens;
  return (
    <div className="pf-laca pf-equipe" data-bloco="" data-testid="area-equipe">
      {admin ? <Link href="/admin" data-testid="painel-admin-btn" className="pf-equipe-t"><h3>Painel do Admin</h3><i><ArrowUpRight aria-hidden /></i></Link> : <h3>Área da equipe</h3>}
      {notas.length > 0 && <p>{notas.length === 1 ? "1 pedido de Raio-X esperando" : `${notas.length} pedidos de Raio-X esperando`}</p>}
      {notas.length > 0 && <ul className="pf-pedidos" data-testid="painel-admin-notas">{notas.slice(0, 3).map((n) => <li key={n.id}><Link href={n.href}><b>{n.title}</b><small>{n.detail}, {n.when}</small></Link></li>)}</ul>}
      <ul className="pf-atalhos-e" data-testid="painel-admin-lista">{atalhos.map((i) => <li key={i.href}><Link href={i.href}>{i.label}{!!i.badge && <b>{i.badge}</b>}</Link></li>)}</ul>
    </div>
  );
}

function Campo({ id, rotulo, dica, extra, children }: { id: string; rotulo: string; dica?: string; extra?: string; children: ReactNode }) {
  return <div className="pf-campo"><label htmlFor={id}>{rotulo}{extra && <span>{extra}</span>}</label>{children}{dica && <p id={`${id}-d`}>{dica}</p>}</div>;
}

const AVISO: Record<string, string> = { "sem-suporte": "Indisponível", "ios-instalar": "Instalar app", bloqueado: "Bloqueado", desligado: "Desligado", ligado: "Ligado" };

export function Conta({ d, c, muda, aberta, setAberta, assinar, sair, foto }: { foto: ReactNode; d: DadosPerfil; c: Campos; muda: (p: Partial<Campos>) => void; aberta: string | null; setAberta: (v: string | null) => void; assinar: () => void; sair: ReactNode }) {
  const alterna = (id: string) => setAberta(aberta === id ? null : id), tema = useTema(), push = usePush();
  const linha = (id: string) => ({ id, aberta: aberta === id, alternar: alterna });
  return (
    <>
      {d.equipe && <Equipe equipe={d.equipe} />}
      {d.socio && <div className="pf-folha pf-socio" data-bloco="" data-testid="area-socio"><h3>Sócio administrativo</h3><p>Indicadores da plataforma liberados para você.</p><Link href="/business" className="pf-bt pf-bt-c">Abrir APROVUM BUSINESS</Link></div>}
      <div className="pf-folha pf-lista" data-bloco="">
        <Linha {...linha("dados")} titulo="Seus dados" valor={c.nome.trim().split(" ")[0]}>
          <div className="pf-ranking" data-testid="perfil-previa"><span>Assim você aparece no ranking</span><b>{c.nome.trim() || "Seu nome"}</b><i>{c.frase.trim() || "Sua frase aparece aqui"}</i></div>
          <div className="pf-foto-l"><span>Foto do crachá</span>{foto}</div>
          <Campo id="display_name" rotulo="Nome"><input form="pf-form" id="display_name" name="display_name" value={c.nome} onChange={(e) => muda({ nome: e.target.value })} maxLength={80} autoComplete="name" /></Campo>
          <Campo id="motto" rotulo="Frase no ranking" extra={`${c.frase.length}/60`}><input form="pf-form" id="motto" name="motto" value={c.frase} onChange={(e) => muda({ frase: e.target.value })} maxLength={60} placeholder="Ex.: Disciplina vence talento." data-testid="perfil-frase" /></Campo>
          <Campo id="whatsapp" rotulo="WhatsApp" dica="Para te adicionar ao grupo VIP. Só você e a equipe veem."><input form="pf-form" id="whatsapp" name="whatsapp" type="tel" inputMode="tel" autoComplete="tel" placeholder="(31) 99999-9999" value={c.whatsapp} onChange={(e) => muda({ whatsapp: e.target.value })} maxLength={25} aria-describedby="whatsapp-d" data-testid="perfil-whatsapp" /></Campo>
          <Campo id="birth_date" rotulo="Data de nascimento" dica="Opcional. O Mentor usa para ajustar o plano de estudo. Só você e a equipe veem."><input form="pf-form" id="birth_date" name="birth_date" type="date" value={c.nascimento} onChange={(e) => muda({ nascimento: e.target.value })} min="1930-01-01" max={new Date().toISOString().slice(0, 10)} aria-describedby="birth_date-d" data-testid="perfil-nascimento" /></Campo>
          <fieldset className="pf-genero" data-testid="perfil-genero"><legend>Personagem do avatar</legend>
            {([["m", "Masculino"], ["f", "Feminino"]] as const).map(([v, t]) => <label key={v} data-on={c.genero === v ? "" : undefined}><input type="radio" name="avatar_gender" value={v} checked={c.genero === v} onChange={() => muda({ genero: v })} data-testid={`perfil-genero-${v}`} />{t}</label>)}
          </fieldset>
        </Linha>
        <Linha {...linha("plano")} titulo="Plano" valor={d.plano.nome} testid="plano">
          {d.plano.linhas.length > 0 && <dl className="pf-dados">{d.plano.linhas.map((l) => <div key={l.t}><dt>{l.t}</dt><dd data-alerta={l.alerta ? "" : undefined}>{l.v}</dd></div>)}</dl>}
          <p>{d.plano.texto}</p>
          {!d.plano.pago && <button type="button" className="pf-bt" onClick={assinar} data-testid="perfil-assinar">Assinar agora</button>}
        </Linha>
        <Linha {...linha("aparencia")} titulo="Aparência" valor={tema === "escuro" ? "Escuro" : "Claro"} testid="perfil-aparencia">
          <TemaSeletor /><p>Vale para todas as páginas e fica salvo neste aparelho.</p>
        </Linha>
        <Linha {...linha("avisos")} titulo="Avisos no celular" valor={AVISO[push.estado]} testid="avisos-card">
          <div data-testid="avisos-push" className="pf-pilha">
            <p>{push.estado === "ios-instalar" ? "No iPhone, os avisos só funcionam com o app na Tela de Início. Siga o passo a passo abaixo." : push.estado === "sem-suporte" ? "Este navegador não aceita avisos no celular." : push.estado === "bloqueado" ? "Os avisos estão bloqueados neste aparelho. Libere nas configurações do navegador ou do app e volte aqui." : "Lembretes de revisão, concursos novos e novidades, mesmo com o app fechado."}</p>
            {(push.estado === "desligado" || push.estado === "ligado") && <button type="button" className="pf-bt pf-bt-c" onClick={push.estado === "ligado" ? push.desligar : push.ligar} disabled={push.busy}><Bell aria-hidden />{push.busy ? "Aguarde…" : push.estado === "ligado" ? "Desligar neste aparelho" : "Ligar avisos"}</button>}
            {push.msg && push.estado !== "ligado" && <p role="alert" data-alerta="">{push.msg}</p>}
            <GuiaInstalar />
          </div>
        </Linha>
        <Linha {...linha("privacidade")} titulo="Privacidade" testid="seus-dados-card"><Privacidade /></Linha>
      </div>
      <div className="pf-sair" data-bloco="">{sair}</div>
    </>
  );
}

function Privacidade() {
  const [ocupado, vai] = useTransition(), [msg, setMsg] = useState<string | null>(null), [conf, setConf] = useState(""), [excluir, setExcluir] = useState(false);
  const baixar = () => vai(async () => {
    setMsg(null); const r = await exportMyDataAction(); if (!r.ok) return setMsg(r.error);
    const url = URL.createObjectURL(new Blob([r.json], { type: "application/json" })), a = document.createElement("a"); a.href = url; a.download = r.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000); setMsg("Cópia dos seus dados baixada.");
  });
  const apagar = () => vai(async () => { const r = await deleteMyAccountAction(conf); if (r?.error) setMsg(r.error); });
  return (
    <div className="pf-pilha" data-testid="seus-dados">
      <p>Pela LGPD, você pode baixar uma cópia dos seus dados ou excluir sua conta. Leia a <Link href="/privacidade">Política de Privacidade</Link>, os <Link href="/termos">Termos</Link> e a <Link href="/reembolso">Política de Reembolso</Link>.</p>
      <button type="button" className="pf-bt pf-bt-c" onClick={baixar} disabled={ocupado}><Download aria-hidden />Baixar meus dados</button>
      {!excluir ? <button type="button" className="pf-texto" onClick={() => setExcluir(true)}>Excluir minha conta</button> : (
        <div className="pf-excluir" role="group" aria-label="Confirmar exclusão da conta">
          <p>Isso apaga sua conta e seus dados de estudo, <b>sem volta</b>. Registros de pagamento ficam apenas pelo prazo exigido em lei. Para confirmar, digite <b>EXCLUIR</b>.</p>
          <label className="patio-sr" htmlFor="confirma-exclusao">Digite EXCLUIR</label>
          <input id="confirma-exclusao" value={conf} onChange={(e) => setConf(e.target.value)} autoComplete="off" />
          <div><button type="button" className="pf-bt" onClick={apagar} disabled={ocupado || conf.trim().toUpperCase() !== "EXCLUIR"}>Excluir definitivamente</button><button type="button" className="pf-texto" onClick={() => { setExcluir(false); setConf(""); }}>Cancelar</button></div>
        </div>
      )}
      {msg && <p role="status">{msg}</p>}
    </div>
  );
}

export function BotaoSair() {
  return <button type="submit" onClick={() => navigator.serviceWorker?.controller?.postMessage("clear-private")}><LogOut aria-hidden />Sair da conta</button>;
}
