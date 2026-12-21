import * as THREE from "three";
import { controlesPadrao, forca, type ControlesEsfera } from "./controles";
import { criarCorpo } from "./casca";
import { criarFilamentos } from "./filamentos";
import { qualidadeEsfera } from "./qualidade";
import { criarEsferaReferencia } from "./esfera-referencia";

export type { ControlesEsfera } from "./controles";

export interface EsferaMentor {
  /** adicione este grupo à cena; o logo e os acessórios ficam por conta de quem usa */
  grupo: THREE.Group;
  /** o halo vai para a cena (não gira com a esfera) */
  halo: THREE.Object3D;
  controles: ControlesEsfera;
  /** t em segundos, nv = energia da voz (0..1), pulso = toque (0..1) */
  atualizar: (d: { t: number; nv: number; pulso: number; tx?: number; ty?: number }) => void;
  liberar: () => void;
  /** pixels de tela por unidade de cena, para os brilhos em estrela */
  definirEscala: (px: number) => void;
  /** o modo referência já traz o símbolo desenhado na arte: quem usa não deve acrescentar o logo 3D */
  usaLogo?: boolean;
  /** texturas carregadas (o modo referência depende de imagens) */
  pronta?: () => boolean;
}

/**
 * Esfera do Mentor como objeto 3D real: obsidiana + vidro com reflexos por iluminação, filamentos como geometria,
 * emissão por shader e halo gerado em tempo real. Cada efeito tem controle próprio (ver controles.ts).
 */
export type ModoEsfera = "referencia" | "procedural";

export function criarEsfera(renderer: THREE.WebGLRenderer, raio: number, leve: boolean, inclinacao = 0, modo: ModoEsfera = "referencia", aoCarregar: () => void = () => {}): EsferaMentor {
  if (modo === "referencia") return criarEsferaReferencia(raio, inclinacao, aoCarregar);
  const q = qualidadeEsfera(leve);
  const controles = controlesPadrao();
  const un = { uT: { value: 0 }, uNv: { value: 0 }, uPulso: { value: 0 }, uBorda: { value: 1 } };
  const corpo = criarCorpo(renderer, raio, q, un, inclinacao);
  const fios = criarFilamentos(raio, q);
  const grupo = new THREE.Group();
  grupo.add(corpo.miolo, fios.grupo, corpo.vidro, corpo.aro);
  return {
    grupo, halo: corpo.halo, controles,
    atualizar: ({ t, nv, pulso }) => {
      un.uT.value = t; un.uNv.value = nv; un.uPulso.value = pulso;
      un.uBorda.value = forca(controles.borda);
      corpo.matVidro.envMapIntensity = forca(controles.reflexos);
      corpo.matHalo.opacity = Math.min(1, forca(controles.halo) * (0.5 + nv * 0.35 + pulso * 0.4));
      corpo.halo.visible = controles.halo.ligado;
      corpo.aro.visible = controles.borda.ligado; corpo.matAro.opacity = Math.min(1, forca(controles.borda));
      fios.atualizar({ t, nv, pulso, fio: forca(controles.filamentos), neon: forca(controles.brilhoNeon), fita: forca(controles.fitas), vel: controles.velocidade });
      fios.grupo.visible = controles.filamentos.ligado;
    },
    liberar: () => { corpo.liberar(); fios.liberar(); },
    definirEscala: fios.definirEscala,
  };
}
