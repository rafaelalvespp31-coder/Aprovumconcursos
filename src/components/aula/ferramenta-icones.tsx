/**
 * Ícones da barra de ferramentas: desenhados em vetor, em duas tintas (a do vidro e o vermelho da marca). Cada um encena a própria
 * função quando a barra abre, sob o dedo e quando é usado: o marcador passa pela linha, a lâmpada acende, os itens se conferem, a caneta
 * escreve. As animações estão em aula-topo.css.
 */
export type IconeFerramenta = "marcar" | "duvida" | "revisao" | "caneta";
export function IconeDaFerramenta({ n }: { n: IconeFerramenta }) {
  return (
    <svg viewBox="0 0 32 32" className="at-ic" data-ic={n} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      {n === "marcar" && <><path d="M4 6.5h17M4 25.5h11" /><path className="v traco" pathLength={1} d="M5.5 16h13" strokeWidth="7" strokeLinecap="butt" /><g className="ponta"><path d="m20.2 18.6 6.9-9.4 3.3 2.4-6.9 9.4-4.3 1.9z" fill="currentColor" strokeWidth="1.4" /></g></>}
      {n === "duvida" && <><g className="v raios"><path d="M16 1.8v2.4M5.9 5.9l1.7 1.7M26.1 5.9l-1.7 1.7M2 15.6h2.2M27.8 15.6H30" /></g><path className="bulbo" d="M12.4 23.2c0-2.4-3.9-3.900-3.900-8.300a7.500 7.500 0 0 1 15 0c0 4.400-3.900 5.900-3.900 8.300z" /><path className="v fio" pathLength={1} d="m12.900 14.700 2 2.200 2.200-2.600 2 2.400" strokeWidth="1.900" /><path d="M12.800 26.700h6.400M14.200 30h3.600" /></>}
      {n === "revisao" && <><path d="M7.500 3h11.700l6.300 6.300V27a2 2 0 0 1-2 2h-16a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" /><path d="M18.900 3.300v6.300h6.300" /><path className="v ok1" pathLength={1} d="m9.300 14.900 1.500 1.500 2.700-3" /><path className="v ok2" pathLength={1} d="m9.300 22.300 1.500 1.500 2.700-3" /><path d="M17 15.200h4.600M17 22.600h4.600" /></>}
      {n === "caneta" && <><path className="v traco" pathLength={1} d="M3.500 27.500c3.600-3.700 5.400-3.700 6.300-1.600.8 1.900 2.300 1.800 4 .2 1.500-1.400 2.600-1.100 3.400.200.700 1.100 1.800 1.300 3.300.5" /><g className="ponta"><path d="M12.300 17.400 23.800 4.900a2.500 2.500 0 0 1 3.700 3.400L16 20.800l-5 1.700z" /><path d="m21.200 7.700 3.700 3.400" /></g></>}
    </svg>
  );
}
