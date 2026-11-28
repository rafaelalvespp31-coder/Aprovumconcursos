export default function Loading() {
  return (
    <div className="ip-pagina" role="status" aria-label="Carregando">
      <div className="ip-skel g" />
      <div className="ip-skel" style={{ marginTop: 12 }} />
      <div className="ip-skel" style={{ marginTop: 12, animationDelay: "0.12s" }} />
      <div className="ip-skel" style={{ marginTop: 12, animationDelay: "0.24s" }} />
    </div>
  );
}
