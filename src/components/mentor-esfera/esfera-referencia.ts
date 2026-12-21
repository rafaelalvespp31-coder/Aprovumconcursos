import * as THREE from "three";
import { controlesPadrao, forca } from "./controles";
import type { EsferaMentor } from "./esfera-3d";

/**
 * Modo "referência": a esfera aprovada (imagem do cliente) é a base, 100% fiel em repouso. A cena 3D dá a vida por cima, sem alterar o desenho:
 * - a base é uma placa voltada à câmera (a mesma projeção da arte), com leve inclinação ao ponteiro (paralaxe);
 * - as camadas extraídas (neon, halo do neon, reflexos) entram em soma de luz SÓ quando algo acontece (voz, toque, respiração lenta),
 *   com opacidade 0 em repouso — por isso o repouso é idêntico à referência;
 * - a sombra da imagem é opcional (a plataforma do hero já projeta a sua).
 * Medidas da arte (1214 x 1295): a esfera ocupa x 167–993, y 150–976 (diâmetro 826, centro 580,563).
 */
const ARTE = { w: 1214, h: 1295, cx: 580, cy: 563, diam: 826 } as const;
const BASE = "/mentor-esfera/";

export function criarEsferaReferencia(raio: number, inclinacao: number, aoCarregar: () => void): EsferaMentor & { pronta: () => boolean; usaLogo: false } {
  const controles = { ...controlesPadrao(), sombra: { ligado: false, intensidade: 1 } };
  const lixo: Array<{ dispose: () => void }> = [];
  const esc = (2 * raio) / ARTE.diam;
  const geo = new THREE.PlaneGeometry(ARTE.w * esc, ARTE.h * esc);
  lixo.push(geo);
  const deslocX = (ARTE.w / 2 - ARTE.cx) * esc, deslocY = -(ARTE.h / 2 - ARTE.cy) * esc;
  let faltam = 5;
  const loader = new THREE.TextureLoader();
  const tex = (nome: string) => {
    const t = loader.load(BASE + nome, () => { faltam--; aoCarregar(); }, undefined, () => { faltam--; aoCarregar(); });
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
    lixo.push(t); return t;
  };
  const camada = (nome: string, aditivo: boolean, z: number, ordem: number) => {
    const mat = new THREE.MeshBasicMaterial({ map: tex(nome), transparent: true, toneMapped: false, depthWrite: false, opacity: aditivo ? 0 : 1, blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending });
    lixo.push(mat);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(deslocX, deslocY, z); m.renderOrder = ordem; m.visible = !aditivo;
    return { m, mat };
  };
  const sombra = camada("sombra-reflexo-inferior.webp", false, -raio * 0.02, 1); sombra.m.visible = false;
  const base = camada("esfera-recortada.webp", false, 0, 5);
  base.mat.depthWrite = true; base.mat.alphaTest = 0.02;
  const neon = camada("neon-vermelho.webp", true, raio * 0.002, 6);
  const halo = camada("halo-neon-vermelho.webp", true, raio * 0.003, 7);
  const refl = camada("reflexos-brancos.webp", true, raio * 0.004, 8);

  // pivô: inclinação suave ao ponteiro; a placa fica voltada para a câmera (mesma projeção da arte)
  const placa = new THREE.Group();
  placa.rotation.x = -inclinacao;
  placa.add(sombra.m, base.m, neon.m, halo.m, refl.m);
  const pivo = new THREE.Group(); pivo.add(placa);
  const grupo = new THREE.Group(); grupo.add(pivo);
  const vazio = new THREE.Object3D(); vazio.visible = false; // o halo grande do modo procedural não existe aqui

  return {
    grupo, halo: vazio, controles: controles as EsferaMentor["controles"], usaLogo: false,
    pronta: () => faltam <= 0,
    atualizar: ({ t, nv, pulso, tx = 0, ty = 0 }) => {
      const resp = 0.5 + 0.5 * Math.sin(t * 0.9 * controles.velocidade);        // respiração lenta 0..1
      const vivo = nv * 0.7 + pulso * 0.8;
      neon.mat.opacity = Math.min(1, forca(controles.filamentos) * (resp * 0.08 + vivo));
      halo.mat.opacity = Math.min(1, forca(controles.brilhoNeon) * (resp * 0.06 + vivo * 1.1));
      refl.mat.opacity = Math.min(1, forca(controles.reflexos) * (pulso * 0.55 + nv * 0.25));
      neon.m.visible = neon.mat.opacity > 0.002 && controles.filamentos.ligado;
      halo.m.visible = halo.mat.opacity > 0.002 && controles.brilhoNeon.ligado;
      refl.m.visible = refl.mat.opacity > 0.002 && controles.reflexos.ligado;
      const sb = (controles as typeof controles & { sombra: { ligado: boolean; intensidade: number } }).sombra;
      sombra.m.visible = sb.ligado; sombra.mat.opacity = Math.min(1, sb.intensidade);
      pivo.rotation.set(ty * 0.05, tx * 0.07, 0);
    },
    definirEscala: () => {},
    liberar: () => lixo.forEach((x) => x.dispose()),
  };
}
