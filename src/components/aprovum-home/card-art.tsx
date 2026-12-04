/**
 * Composições gráficas dos cards sem arte oficial própria (Redação, Aulas, Modo Jogo).
 * Mesma linguagem das artes oficiais: superfície clara, objetos pretos, vermelho como destaque, sombras suaves.
 * São ilustrações vetoriais — não imitam fotografia nem substituem os assets oficiais.
 */
export function CardArt({ kind }: { kind: "redacao" | "aulas" | "jogo" }) {
  const id = `ca-${kind}`;
  return (
    <svg viewBox="0 0 640 400" preserveAspectRatio="xMidYMid slice" role="presentation" focusable="false">
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#e6e6e6" />
        </linearGradient>
        <linearGradient id={`${id}-red`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#D71920" />
          <stop offset="1" stopColor="#a60f15" />
        </linearGradient>
        <linearGradient id={`${id}-blk`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a2a2a" />
          <stop offset="1" stopColor="#0d0d0d" />
        </linearGradient>
        <filter id={`${id}-sh`} x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="18" stdDeviation="16" floodColor="#111" floodOpacity="0.28" />
        </filter>
      </defs>
      <rect width="640" height="400" fill={`url(#${id}-bg)`} />
      {/* faixas vermelha e preta (assinatura visual das artes oficiais) */}
      <path d="M-20 0 L150 0 L-20 190 Z" fill="#111" opacity="0.92" />
      <path d="M70 0 L120 0 L-20 150 L-20 108 Z" fill={`url(#${id}-red)`} />
      <path d="M0 330 L640 250 L640 262 L0 342 Z" fill="#111" opacity="0.06" />

      {kind === "redacao" && (
        <g filter={`url(#${id}-sh)`}>
          <g transform="translate(250 38) rotate(-5)">
            <rect width="250" height="320" rx="18" fill="#fff" stroke="#e1e1e1" />
            <rect x="0" y="0" width="250" height="52" rx="18" fill={`url(#${id}-blk)`} />
            <rect x="0" y="30" width="250" height="22" fill={`url(#${id}-blk)`} />
            <rect x="26" y="20" width="84" height="10" rx="5" fill="#fff" />
            <rect x="26" y="36" width="52" height="6" rx="3" fill="#D71920" />
            {[84, 112, 140, 168, 196, 224, 252].map((y, i) => (
              <rect key={y} x="26" y={y} width={i % 3 === 2 ? 130 : 198} height="9" rx="4.5" fill={i === 3 ? "#D71920" : "#cfcfcf"} opacity={i === 3 ? 0.9 : 1} />
            ))}
            <path d="M26 280 q30 -22 60 0 t60 0 t60 0" fill="none" stroke="#D71920" strokeWidth="4" strokeLinecap="round" />
          </g>
          {/* caneta */}
          <g transform="translate(430 250) rotate(-38)">
            <rect x="-6" y="-120" width="22" height="150" rx="11" fill={`url(#${id}-blk)`} />
            <rect x="-6" y="-70" width="22" height="9" fill={`url(#${id}-red)`} />
            <path d="M-6 30 L16 30 L5 56 Z" fill="#111" />
          </g>
          {/* selo de aprovação */}
          <g transform="translate(236 304)">
            <circle r="34" fill={`url(#${id}-red)`} />
            <path d="M-16 1 L-5 13 L18 -13" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </g>
      )}

      {kind === "aulas" && (
        <g filter={`url(#${id}-sh)`}>
          {[0, 1, 2].map((n) => (
            <g key={n} transform={`translate(${190 + n * 34} ${236 - n * 62})`}>
              <rect width="330" height="92" rx="22" fill={n === 2 ? `url(#${id}-blk)` : "#fff"} stroke={n === 2 ? "#000" : "#e0e0e0"} />
              <circle cx="46" cy="46" r="26" fill={n === 2 ? `url(#${id}-red)` : "#111"} />
              <path d="M39 33 L60 46 L39 59 Z" fill="#fff" />
              <rect x="92" y="26" width="150" height="11" rx="5.5" fill={n === 2 ? "#fff" : "#111"} />
              <rect x="92" y="48" width="200" height="8" rx="4" fill={n === 2 ? "#6a6a6a" : "#d4d4d4"} />
              <rect x="92" y="64" width="200" height="6" rx="3" fill={n === 2 ? "#333" : "#ececec"} />
              <rect x="92" y="64" width={[200, 124, 70][n]} height="6" rx="3" fill="#D71920" />
            </g>
          ))}
        </g>
      )}

      {kind === "jogo" && (
        <g filter={`url(#${id}-sh)`}>
          <g transform="translate(360 196)">
            <circle r="150" fill={`url(#${id}-blk)`} />
            <circle r="150" fill="none" stroke="#D71920" strokeWidth="5" opacity="0.9" />
            <circle r="108" fill="none" stroke="#fff" strokeWidth="2" opacity="0.28" />
            <circle r="68" fill="none" stroke="#D71920" strokeWidth="4" opacity="0.95" />
            <path d="M-176 0 H-120 M120 0 H176 M0 -176 V-120 M0 120 V176" stroke="#111" strokeWidth="6" strokeLinecap="round" />
            <image href="/images/aprovum-a-claro.png" x="-52" y="-24" width="104" height="45" />
          </g>
          {/* colchetes de HUD */}
          <g stroke="#111" strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M178 46 H146 V78" />
            <path d="M560 46 H592 V78" />
            <path d="M178 346 H146 V314" />
            <path d="M560 346 H592 V314" />
          </g>
        </g>
      )}
    </svg>
  );
}
