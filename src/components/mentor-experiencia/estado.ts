/**
 * Máquina de estados da esfera do Mentor. Pura: recebe eventos e diz em que estado a esfera está e para quais valores ela deve ir.
 * Quem desenha (esfera-gl.ts) aproxima os valores atuais destes alvos a cada quadro. Por isso todo estado pode ser interrompido no meio
 * e nenhuma propriedade tem dois donos.
 */
export type Base = "repouso" | "escuta" | "pensa" | "fala";
export type Passageiro = "atencao" | "pressao" | "despertar" | "expansao" | "confirma" | "recolhe";
export type Estado = Base | Passageiro;

export interface Alvo {
  /** velocidade do líquido por dentro */ fluxo: number;
  /** quanto o líquido se desloca */ corrente: number;
  /** microdeformação do contorno */ pele: number;
  /** luz dos filamentos */ brilho: number;
  /** luz que percorre os filamentos (pensando) */ varre: number;
  /** quanto o nível da voz move a superfície */ voz: number;
  /** compressão (pressão do dedo) */ aperto: number;
}

export const ALVOS: Record<Estado, Alvo> = {
  repouso: { fluxo: 0.55, corrente: 0.55, pele: 0.5, brilho: 0.1, varre: 0, voz: 0, aperto: 0 },
  atencao: { fluxo: 0.8, corrente: 0.7, pele: 0.8, brilho: 0.24, varre: 0, voz: 0, aperto: -0.018 },
  pressao: { fluxo: 0.9, corrente: 0.8, pele: 0.4, brilho: 0.3, varre: 0, voz: 0, aperto: 0.065 },
  despertar: { fluxo: 1.6, corrente: 1.15, pele: 1.5, brilho: 0.55, varre: 0, voz: 0, aperto: -0.03 },
  expansao: { fluxo: 1.9, corrente: 1.2, pele: 1.7, brilho: 0.6, varre: 0, voz: 0, aperto: 0 },
  escuta: { fluxo: 0.7, corrente: 0.7, pele: 0.8, brilho: 0.22, varre: 0, voz: 0.6, aperto: 0 },
  pensa: { fluxo: 1.7, corrente: 1.1, pele: 0.7, brilho: 0.16, varre: 1, voz: 0, aperto: 0 },
  fala: { fluxo: 1.1, corrente: 0.95, pele: 1, brilho: 0.34, varre: 0, voz: 1, aperto: 0 },
  confirma: { fluxo: 1, corrente: 0.9, pele: 1.1, brilho: 0.5, varre: 0, voz: 0, aperto: -0.035 },
  recolhe: { fluxo: 0.8, corrente: 0.7, pele: 1.2, brilho: 0.2, varre: 0, voz: 0, aperto: 0 },
};

/** Tempo (s) dos estados que terminam sozinhos. Os outros duram enquanto o gesto durar. */
const DURA: Partial<Record<Passageiro, number>> = { despertar: 0.5, expansao: 0.8, confirma: 0.7, recolhe: 0.7 };
/** Um gesto mais fraco não interrompe um mais forte: passar o ponteiro não corta a abertura. */
const FORCA: Record<Passageiro, number> = { atencao: 0, pressao: 1, confirma: 1, despertar: 2, expansao: 2, recolhe: 3 };

export interface Maquina {
  readonly estado: Estado;
  /** estado de fundo: o que o Mentor está fazendo */
  base: (b: Base) => void;
  /** entra em um estado passageiro; devolve falso se outro mais forte está em curso */
  entrar: (p: Passageiro) => boolean;
  /** encerra o gesto indicado (ou qualquer um) e volta ao estado de fundo */
  sair: (p?: Passageiro) => void;
  /** avança o relógio (s) */
  passar: (dt: number) => void;
}

export function criarMaquina(aoMudar?: (e: Estado) => void): Maquina {
  let fundo: Base = "repouso", gesto: Passageiro | null = null, resta = 0, ultimo: Estado = "repouso";
  const avisar = () => { const e = gesto ?? fundo; if (e !== ultimo) { ultimo = e; aoMudar?.(e); } };
  return {
    get estado() { return gesto ?? fundo; },
    base: (b) => { fundo = b; if (gesto === "atencao" && b !== "repouso") gesto = null; avisar(); },
    entrar: (p) => {
      if (gesto && FORCA[p] < FORCA[gesto]) return false;
      if (p === "atencao" && fundo !== "repouso") return false; // conversando, o ponteiro não muda o estado
      gesto = p; resta = DURA[p] ?? Infinity; avisar(); return true;
    },
    sair: (p) => { if (!gesto || (p && p !== gesto)) return; gesto = null; avisar(); },
    passar: (dt) => { if (!gesto || resta === Infinity) return; resta -= dt; if (resta > 0) return; if (gesto === "despertar") { gesto = "expansao"; resta = DURA.expansao!; } else gesto = null; avisar(); },
  };
}
