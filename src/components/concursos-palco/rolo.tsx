import "./letras.css";

/** Número que rola como contador quando o valor muda. O leitor de tela lê o valor inteiro. */
export function Rolo({ children: t }: { children: string }) {
  const cs = [...t];
  return (
    <span className="patio-rolo">
      <span className="patio-sr">{t}</span>
      <span aria-hidden="true">
        {cs.map((c, i) => {
          const k = cs.length - i; // conta a partir do fim: as casas se mantêm quando o número cresce
          return /\d/.test(c) ? <i key={`d${k}`}><i style={{ transform: `translateY(${-10 * Number(c)}%)`, transitionDelay: `${Math.min(k, 8) * 28}ms` }}>{Array.from({ length: 10 }, (_, d) => <b key={d}>{d}</b>)}</i></i> : <span key={`c${k}${c}`}>{c === " " ? "\u00a0" : c}</span>;
        })}
      </span>
    </span>
  );
}
