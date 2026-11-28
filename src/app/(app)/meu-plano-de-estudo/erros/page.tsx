import { requireUser } from "@/server/auth";
import { assuntosDoPlano, listarErros } from "@/server/services/inteligencia";
import { resumirErros, ROTULO_ERRO } from "@/domain/inteligencia/erros";
import { NavInteligencia } from "@/components/inteligencia/nav";
import { FormErro, ItemErro } from "@/components/inteligencia/caderno-erros";

export const metadata = { title: "Caderno de erros" };
export const dynamic = "force-dynamic";

export default async function ErrosPage() {
  const user = await requireUser("/meu-plano-de-estudo/erros");
  const [erros, assuntos] = await Promise.all([listarErros(user.id), assuntosDoPlano(user.id)]);
  const r = resumirErros(erros);
  const abertos = erros.filter((e) => !e.resolvido), superados = erros.filter((e) => e.resolvido);
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <NavInteligencia ativa="erros" />
      <div><h1 className="text-[22px] font-extrabold">Caderno de erros</h1>
        <p className="mt-1 text-[13px] text-[#52525B]">Anote por que errou. Quando um assunto acumula 3 ou mais erros não superados, o plano sugere reforço (você decide se aplica).</p></div>
      <FormErro assuntos={assuntos} />
      {erros.length > 0 && (
        <section className="rounded-2xl border border-[#E4E4E7] bg-white p-4" aria-label="Resumo dos erros">
          <p className="text-[13px]"><b>{r.abertos}</b> em aberto · <b>{r.resolvidos}</b> superados</p>
          {r.porTipo.length > 0 && <ul className="mt-2 flex flex-wrap gap-1.5">{r.porTipo.map((t) => <li key={t.tipo} className="rounded-full bg-[#F4F4F5] px-2.5 py-1 text-[12px] font-bold">{ROTULO_ERRO[t.tipo]}: {t.n}</li>)}</ul>}
          {r.recorrentes.length > 0 && <p className="mt-2 text-[12.5px] font-semibold text-[#C40500]">Recorrentes: {r.recorrentes.map((x) => `${x.topic} (${x.n})`).join(", ")}.</p>}
        </section>
      )}
      {abertos.length > 0 && <section aria-label="Erros em aberto"><h2 className="mb-2 text-[13px] font-extrabold uppercase tracking-wide text-[#71717A]">Em aberto</h2><ul className="flex flex-col gap-2">{abertos.map((e) => <ItemErro key={e.id} e={e} />)}</ul></section>}
      {superados.length > 0 && <section aria-label="Erros superados"><h2 className="mb-2 text-[13px] font-extrabold uppercase tracking-wide text-[#71717A]">Superados</h2><ul className="flex flex-col gap-2">{superados.slice(0, 30).map((e) => <ItemErro key={e.id} e={e} />)}</ul></section>}
      {erros.length === 0 && <p className="rounded-2xl border border-dashed border-[#D4D4D8] p-5 text-center text-[13px] text-[#52525B]" data-testid="erros-vazio">Nenhum erro registrado ainda.</p>}
    </div>
  );
}
