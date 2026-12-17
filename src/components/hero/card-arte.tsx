import type { ReactNode } from "react";

/**
 * Ilustrações dos cartões do acesso rápido: traço cromado + acento vermelho, desenhadas em SVG (sem imagens).
 * Cada uma carrega um sentido: radar/mira (Concursos), camadas de conteúdo (Matérias), reprodução com progresso (Minhas aulas).
 * Coordenadas absolutas em 320x200; o movimento vem do CSS (e some com movimento reduzido).
 */
function Defs({ k }: { k: string }) {
  return (
    <defs>
      <linearGradient id={`${k}-cr`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset=".45" stopColor="#8f949e" />
        <stop offset=".7" stopColor="#e6e9ef" />
        <stop offset="1" stopColor="#6c717b" />
      </linearGradient>
      <linearGradient id={`${k}-vm`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#ff6a5e" />
        <stop offset="1" stopColor="#d3000f" />
      </linearGradient>
      <linearGradient id={`${k}-sw`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#ff2a1f" stopOpacity="0" />
        <stop offset="1" stopColor="#ff2a1f" stopOpacity=".65" />
      </linearGradient>
      <radialGradient id={`${k}-gl`} cx=".5" cy=".5" r=".5">
        <stop offset="0" stopColor="#ff3b30" stopOpacity=".5" />
        <stop offset="1" stopColor="#ff3b30" stopOpacity="0" />
      </radialGradient>
    </defs>
  );
}
const Moldura = ({ children, k }: { children: ReactNode; k: string }) => (
  <svg className="ar-arte" viewBox="0 0 320 200" fill="none" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid meet" data-k={k}>
    {children}
  </svg>
);

const ticks = (n: number, r0: number, r1: number, cx: number, cy: number, cada = 1) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), r = i % 5 === 0 ? r0 - 4 : r0;
    // arredondado: o servidor e o navegador calculam seno/cosseno com diferenças no último dígito
    const f = (v: number) => Math.round(v * 100) / 100;
    return i % cada === 0 ? <line key={i} x1={f(cx + c * r)} y1={f(cy + s * r)} x2={f(cx + c * r1)} y2={f(cy + s * r1)} /> : null;
  });

export function ArteConcursos() {
  const k = "ac";
  return (
    <Moldura k={k}>
      <Defs k={k} />
      <circle cx="160" cy="100" r="96" fill={`url(#${k}-gl)`} opacity=".55" />
      <g stroke={`url(#${k}-cr)`} strokeWidth="1.1">
        <circle cx="160" cy="100" r="86" opacity=".55" />
        <circle cx="160" cy="100" r="64" opacity=".4" strokeDasharray="2 5" />
        <circle cx="160" cy="100" r="42" opacity=".5" />
        <circle cx="160" cy="100" r="18" opacity=".7" />
        <g opacity=".5" strokeWidth=".8">{ticks(72, 88, 94, 160, 100)}</g>
        <path d="M160 6v54M160 140v54M66 100h54M200 100h54" opacity=".6" />
      </g>
      <g className="ar-sweep"><path d="M160 100L246 100A86 86 0 0 1 202 174.5Z" fill={`url(#${k}-sw)`} /><path d="M160 100L246 100" stroke="#ff4a3d" strokeWidth="1.4" /></g>
      <g className="ar-alvo">
        <circle cx="204" cy="66" r="9" fill="#ff3b30" opacity=".18" /><circle cx="204" cy="66" r="3.2" fill="#ff4a3d" />
        <circle cx="116" cy="128" r="2.4" fill="#fff" opacity=".8" />
        <circle cx="178" cy="148" r="2" fill="#ff4a3d" opacity=".8" />
      </g>
      <circle cx="160" cy="100" r="4" fill={`url(#${k}-vm)`} />
    </Moldura>
  );
}

export function ArteMaterias() {
  const k = "am";
  // placa em perspectiva: losango + espessura
  const placa = (y: number, esp: number, topo: string, lado: string, borda: string) => (
    <g>
      <path d={`M160 ${y + 30}L250 ${y}L160 ${y - 30}L70 ${y}Z`.replace(/(\d+) (\d+)/g, (_, a, b) => `${a} ${+b + esp}`)} fill={lado} />
      <path d={`M70 ${y}L160 ${y + 30}L250 ${y}L250 ${y + esp}L160 ${y + 30 + esp}L70 ${y + esp}Z`} fill={lado} />
      <path d={`M160 ${y - 30}L250 ${y}L160 ${y + 30}L70 ${y}Z`} fill={topo} stroke={borda} strokeWidth="1.1" strokeLinejoin="round" />
    </g>
  );
  return (
    <Moldura k={k}>
      <Defs k={k} />
      <ellipse cx="160" cy="168" rx="92" ry="14" fill="#000" opacity=".5" />
      <ellipse cx="160" cy="128" rx="100" ry="40" fill={`url(#${k}-gl)`} opacity=".5" />
      <g className="ar-cam ar-c1">{placa(138, 9, "#17181c", "#0a0a0c", "#6c717b")}</g>
      <g className="ar-cam ar-c2">{placa(108, 9, "#202228", "#0d0d10", `url(#${k}-cr)`)}<path d="M104 108l56 20M120 100l56 20M136 92l56 20" stroke="#fff" strokeOpacity=".22" /></g>
      <g className="ar-cam ar-c3">{placa(78, 9, "#1a0709", "#12090a", `url(#${k}-vm)`)}<path d="M160 48L250 78L160 108L70 78Z" fill={`url(#${k}-gl)`} opacity=".6" /><path d="M118 74l42 15 42-15" stroke="#ff4a3d" strokeWidth="1.6" strokeLinecap="round" /></g>
    </Moldura>
  );
}

export function ArteAulas() {
  const k = "al";
  const barras = [14, 26, 38, 22, 46, 30, 18, 34, 12];
  return (
    <Moldura k={k}>
      <Defs k={k} />
      <circle cx="160" cy="92" r="92" fill={`url(#${k}-gl)`} opacity=".5" />
      <g stroke={`url(#${k}-cr)`}>
        <circle cx="160" cy="92" r="70" strokeWidth="1.1" opacity=".5" />
        <circle cx="160" cy="92" r="54" strokeWidth="1" opacity=".35" strokeDasharray="1.5 4" />
      </g>
      <circle cx="160" cy="92" r="70" stroke={`url(#${k}-vm)`} strokeWidth="3.4" strokeLinecap="round" pathLength="100" strokeDasharray="62 100" transform="rotate(-90 160 92)" className="ar-prog" />
      <circle cx="160" cy="92" r="44" fill="#0b0c0f" stroke="#fff" strokeOpacity=".16" />
      <path d="M149 72L184 92L149 112Z" fill={`url(#${k}-cr)`} stroke="#fff" strokeOpacity=".5" strokeLinejoin="round" strokeWidth="2" className="ar-play" />
      <g className="ar-bars" fill={`url(#${k}-cr)`}>
        {barras.map((h, i) => (
          <rect key={i} x={86 + i * 18.5} y={186 - h} width="4" height={h} rx="2" style={{ ["--d" as string]: `${i * -0.18}s` }} opacity={i === 4 ? 1 : 0.55} />
        ))}
      </g>
    </Moldura>
  );
}
