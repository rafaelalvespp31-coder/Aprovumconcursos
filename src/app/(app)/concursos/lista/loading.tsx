import "@/components/concursos/concursos.css";

/** Carregamento da página Concursos: blocos discretos no lugar do topo, dos filtros e dos primeiros cards. */
export default function Loading() {
  return (
    <div className="cx" role="status" aria-label="Carregando concursos">
      <span className="sr-only">Carregando concursos…</span>
      <div className="cx-sk" style={{ height: 250, borderRadius: 26 }} />
      <div className="cx-sk" style={{ height: 150 }} />
      <div className="cx-grade">
        {[0, 1, 2].map((i) => <div key={i} className="cx-sk" style={{ height: 420 }} />)}
      </div>
    </div>
  );
}
