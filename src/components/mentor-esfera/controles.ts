/** Controles independentes de cada efeito da esfera do Mentor. Cada um liga/desliga e ajusta a intensidade sem afetar os outros. */
export interface Efeito { ligado: boolean; intensidade: number }

export interface ControlesEsfera {
  /** os filamentos 3D vermelhos que correm por dentro do vidro */
  filamentos: Efeito;
  /** fitas largas e translúcidas de luz, rentes ao vidro */
  fitas: Efeito;
  /** o brilho suave que cada filamento espalha ao redor de si */
  brilhoNeon: Efeito;
  /** halo vermelho grande atrás da esfera */
  halo: Efeito;
  /** reflexos brancos do estúdio sobre o vidro (vêm da luz, não de imagem) */
  reflexos: Efeito;
  /** aro rubi e fio cromado na borda (Fresnel) */
  borda: Efeito;
  /** multiplicador da velocidade de tudo que se move por dentro da esfera (0 congela) */
  velocidade: number;
}

export const controlesPadrao = (): ControlesEsfera => ({
  filamentos: { ligado: true, intensidade: 1 },
  fitas: { ligado: true, intensidade: 1 },
  brilhoNeon: { ligado: true, intensidade: 1 },
  halo: { ligado: true, intensidade: 0.25 },
  reflexos: { ligado: true, intensidade: 0.4 },
  borda: { ligado: true, intensidade: 1 },
  velocidade: 1,
});

/** Intensidade efetiva de um efeito (0 quando desligado). */
export const forca = (e: Efeito) => (e.ligado ? Math.max(0, e.intensidade) : 0);
