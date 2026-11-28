import { requireUser } from "@/server/auth";
import { assuntosDoPlano, listarErros } from "@/server/services/inteligencia";
import { resumirErros, ROTULO_ERRO } from "@/domain/inteligencia/erros";
import { FormErro, ItemErro } from "@/components/inteligencia/caderno-erros";

export const metadata = { title: "Caderno de erros" };
export const dynamic = "force-dynamic";

export default async function ErrosPage() {
  const user = await requireUser("/meu-plano-de-estudo/erros");
  const [erros, assuntos] = await Promise.all([listarErros(user.id), assuntosDoPlano(user.id)]);
  const r = resumirErros(erros);
  const abertos = erros.filter((e) => !e.resolvido), superados = erros.filter((e) => e.resolvido);
  return (
    <>
      <div className="ip-top" style={{ padding: "0 4px" }}>
        <h1 className="ip-h1">Caderno de erros</h1>
        <p className="ip-sub">Anote por que errou. Quando um assunto acumula 3 ou mais erros não superados, o plano sugere reforço (você decide se aplica).</p>
      </div>
      <FormErro assuntos={assuntos} />
      {erros.length > 0 && (
        <section className="ip-card" aria-label="Resumo dos erros">
          <div className="ip-resumo-sem" style={{ gridTemplateColumns: "1fr 1fr" }}>
            <div className="ip-stat"><b>{r.abertos}</b><span>em aberto</span></div>
            <div className="ip-stat"><b>{r.resolvidos}</b><span>superados</span></div>
          </div>
          {r.porTipo.length > 0 && <ul className="ip-tags">{r.porTipo.map((t) => <li key={t.tipo}>{ROTULO_ERRO[t.tipo]}: {t.n}</li>)}</ul>}
          {r.recorrentes.length > 0 && <p className="ip-erro">Recorrentes: {r.recorrentes.map((x) => `${x.topic} (${x.n})`).join(", ")}.</p>}
        </section>
      )}
      {abertos.length > 0 && <section aria-label="Erros em aberto"><p className="ip-sec-t" style={{ marginBottom: 8 }}>Em aberto</p><ul className="ip-lista">{abertos.map((e) => <ItemErro key={e.id} e={e} />)}</ul></section>}
      {superados.length > 0 && <section aria-label="Erros superados"><p className="ip-sec-t" style={{ marginBottom: 8 }}>Superados</p><ul className="ip-lista">{superados.slice(0, 30).map((e) => <ItemErro key={e.id} e={e} />)}</ul></section>}
      {erros.length === 0 && <p className="ip-vazio" data-testid="erros-vazio">Nenhum erro registrado ainda.</p>}
    </>
  );
}
