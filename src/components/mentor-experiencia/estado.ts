/**
 * Máquina de estados da esfera do Mentor. Pura: recebe eventos e diz em que estado a esfera está e para quais valores ela deve ir.
 * Quem desenha (esfera-gl.ts) aproxima os valores atuais destes alvos a cada quadro. Por isso todo estado pode ser interrompido no meio
 * e nenhuma propriedade tem dois donos.
 */
export type Base = "repouso" | "escuta" | "pensa" | "fala";
export type Passageiro = "atencao" | "pressao" | "despertar" | "expansao" | "confirma" | "recolhe";
export type Estado = Base | Passageiro;

export interface Alvo {
  /** tamanho da rede dentro do globo */ rede: number;
  /** velocidade com que a rede gira em volta da marca */ gira: number;
  /** velocidade com que a luz desliza pelos fios */ fluxo: number;
  /** luz da rede */ brilho: number;
  /** luz mais viva nos fios (pensando) */ varre: number;
  /** quanto o nível da voz move o cristal e a rede */ voz: number;
  /** compressão (pressão do dedo) */ aperto: number;
}

export const ALVOS: Record<Estado, Alvo> = {
  repouso: { rede: 1.2, gira: 0.16, fluxo: 0.85, brilho: 0.46, varre: 0, voz: 0, aperto: 0 },
  atencao: { rede: 1.22, gira: 0.16, fluxo: 0.85, brilho: 0.6, varre: 0, voz: 0, aperto: -0.018 },
  pressao: { rede: 1.12, gira: 0.05, fluxo: 1.1, brilho: 0.85, varre: 0.3, voz: 0, aperto: 0.06 },
  despertar: { rede: 1.27, gira: 1.5, fluxo: 1.9, brilho: 1.15, varre: 1, voz: 0, aperto: -0.035 },
  expansao: { rede: 1.27, gira: 1.0, fluxo: 1.8, brilho: 1.0, varre: 0.8, voz: 0, aperto: 0 },
  escuta: { rede: 1.2, gira: 0.08, fluxo: 0.7, brilho: 0.55, varre: 0, voz: 0.6, aperto: 0 },
  pensa: { rede: 1.17, gira: 0.55, fluxo: 1.8, brilho: 0.65, varre: 1, voz: 0, aperto: 0 },
  fala: { rede: 1.22, gira: 0.14, fluxo: 1.2, brilho: 0.7, varre: 0, voz: 1, aperto: 0 },
  confirma: { rede: 1.25, gira: 0.3, fluxo: 1.3, brilho: 0.95, varre: 0.4, voz: 0, aperto: -0.03 },
  recolhe: { rede: 1.14, gira: 0.5, fluxo: 0.9, brilho: 0.6, varre: 0, voz: 0, aperto: 0 },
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
