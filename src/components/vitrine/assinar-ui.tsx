"use client";

import { useRef, type CSSProperties, type ReactNode } from "react";

const sv = { viewBox: "0 0 24 24", "aria-hidden": true, focusable: false } as const;
/** Ícones do card (desenhados em SVG para ficarem nítidos em qualquer tela). */
export const I = {
  User: () => (<svg {...sv} fill="currentColor"><circle cx="12" cy="7.4" r="4.4" /><path d="M3.6 21c0-4.6 3.8-7.6 8.4-7.6s8.4 3 8.4 7.6c0 .6-.4 1-1 1H4.6c-.6 0-1-.4-1-1Z" /></svg>),
  Mail: () => (<svg {...sv} fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" strokeLinecap="round"><rect x="2.6" y="4.8" width="18.8" height="14.4" rx="2.4" fill="currentColor" /><path d="m3.6 6.6 8.4 6.6 8.4-6.6" stroke="#fff" /></svg>),
  Lock: () => (<svg {...sv} fill="currentColor"><path d="M7.2 10V7.6a4.8 4.8 0 0 1 9.6 0V10h.6c1 0 1.8.8 1.8 1.8v7.6c0 1-.8 1.8-1.8 1.8H6.6c-1 0-1.8-.8-1.8-1.8v-7.6c0-1 .8-1.8 1.8-1.8h.6Zm2.2 0h5.2V7.6a2.6 2.6 0 0 0-5.2 0V10Z" /><circle cx="12" cy="15" r="1.5" fill="#fff" /><rect x="11.3" y="15.4" width="1.4" height="2.8" rx=".7" fill="#fff" /></svg>),
  Eye: () => (<svg {...sv} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M1.8 12S5.6 5 12 5s10.2 7 10.2 7-3.8 7-10.2 7S1.8 12 1.8 12Z" /><circle cx="12" cy="12" r="3.2" fill="currentColor" /></svg>),
  EyeOff: () => (<svg {...sv} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M1.8 12S5.6 5 12 5s10.2 7 10.2 7-3.8 7-10.2 7S1.8 12 1.8 12Z" /><circle cx="12" cy="12" r="3.2" fill="currentColor" /><path d="M3.4 3.4 20.6 20.6" strokeWidth="2.6" /><path d="M3.4 5.4 20.6 22.6" stroke="#fff" strokeWidth="0" /></svg>),
  Rocket: () => (<svg {...sv} fill="currentColor"><path d="M20.8 2.4c-4.6.2-8 1.8-10.4 4.6L7.6 6.4 4 10l3.2.6-.4.6c-.5.7-.4 1.6.2 2.2l3.4 3.4c.6.6 1.5.7 2.2.2l.6-.4.6 3.2 3.6-3.6-.6-2.8c2.8-2.4 4.4-5.8 4.6-10.4 0-.5-.5-1-1-.8ZM15.6 8.4a1.9 1.9 0 1 1 0 3.8 1.9 1.9 0 0 1 0-3.8Z" /><path d="M3.6 16.2c-1.2.4-1.8 1.6-1.8 3.4V22h2.4c1.8 0 3-.6 3.4-1.8-1.6-.2-3.2-1.8-4-4Z" /></svg>),
  Seta: () => (<svg {...sv} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m9 4.6 7.4 7.4L9 19.4" /></svg>),
  Entrar: () => (<svg {...sv} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M14.4 3.8h4.2c1.2 0 2 .9 2 2v12.4c0 1.1-.8 2-2 2h-4.2" /><path d="M3.2 12h11.2M10.2 6.8l5.2 5.2-5.2 5.2" /></svg>),
  X: () => (<svg {...sv} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg>),
};

/** Campo em pílula: ícone, divisória e entrada. A borda acende em vermelho ao focar. */
export function Campo({ icone, children, fim, erro, i }: { icone: ReactNode; children: ReactNode; fim?: ReactNode; erro?: string; i: number }) {
  return (
    <div className="ac-bloco ac-s" style={{ "--i": i } as CSSProperties}>
      <label className="ac-campo" data-erro={erro ? 1 : undefined}>
        <span className="ac-ic">{icone}</span>
        <span className="ac-div-v" aria-hidden="true" />
        {children}
        {fim}
      </label>
      {erro && <em role="alert" className="ac-er">{erro}</em>}
    </div>
  );
}

export function Olho({ on, toggle }: { on: boolean; toggle: () => void }) {
  return <button type="button" className="ac-olho" onClick={toggle} aria-label={on ? "Ocultar senha" : "Mostrar senha"} aria-pressed={on}>{on ? <I.Eye /> : <I.EyeOff />}</button>;
}

/** Botão principal: fluxo de cor, varredura de brilho, foco de luz que segue o dedo/mouse e foguete que decola ao enviar. */
export function BotaoPrincipal({ pend, texto, pendTexto, i }: { pend: boolean; texto: string; pendTexto: string; i: number }) {
  const ref = useRef<HTMLButtonElement>(null);
  const mover = (e: React.PointerEvent<HTMLButtonElement>) => {
    const el = ref.current; if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
    el.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
  };
  return (
    <button ref={ref} type="submit" className="ac-pri ac-s" style={{ "--i": i } as CSSProperties} disabled={pend} data-pend={pend ? 1 : undefined} onPointerMove={mover}>
      <span className="ac-foguete"><I.Rocket /></span>
      <span className="ac-pri-t">{pend ? pendTexto : texto}</span>
      <span className="ac-seta"><I.Seta /></span>
    </button>
  );
}

/** Detalhes diagonais preto/vermelho nos cantos do card, com brilho que percorre a faixa vermelha. */
export function Cantos() {
  return (
    <>
      <svg className="ac-canto ac-c1" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="ac-g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#0a0a0b" /><stop offset="1" stopColor="#2b2b2f" /></linearGradient>
          <linearGradient id="ac-g2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7d0009" /><stop offset=".5" stopColor="#ff1c27" /><stop offset="1" stopColor="#a30010" /></linearGradient>
          <linearGradient id="ac-g3" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#c9c9cf" /></linearGradient>
        </defs>
        <polygon points="0,0 100,0 0,100" fill="url(#ac-g3)" />
        <polygon points="0,0 78,0 0,78" fill="url(#ac-g2)" />
        <polygon points="0,0 66,0 0,66" fill="url(#ac-g1)" />
      </svg>
      <svg className="ac-canto ac-c2" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polygon points="100,100 0,100 100,0" fill="url(#ac-g3)" />
        <polygon points="100,100 74,100 100,26" fill="url(#ac-g2)" />
        <polygon points="100,100 62,100 100,38" fill="url(#ac-g1)" />
      </svg>
      <i className="ac-brilho-c" aria-hidden="true" />
    </>
  );
}
