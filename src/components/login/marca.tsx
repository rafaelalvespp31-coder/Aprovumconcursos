import Link from "next/link";

/** Marca e frase das telas de vidro (canto esquerdo em telas largas; só o logotipo, no alto, no celular). */
export function MarcaVidro() {
  return (
    <>
      <Link href="/" aria-label="APROVUM — início" className="lg-logo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/aprovum-logo-novo-claro.png" alt="APROVUM Concursos" width={1000} height={542} fetchPriority="high" />
      </Link>
      <p className="lg-frase"><span>Sua preparação.</span> <b>Seu próximo cargo.</b></p>
    </>
  );
}
