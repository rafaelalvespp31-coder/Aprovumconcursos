import * as THREE from "three";
import type { QualidadeEsfera } from "./qualidade";
import { criarAmbienteVidro } from "./ambiente";

export interface UniformsCasca { uT: { value: number }; uNv: { value: number }; uPulso: { value: number }; uBorda: { value: number } }

/**
 * Corpo da esfera: obsidiana (miolo escuro, só a face de dentro) + casca de vidro. Os reflexos brancos NÃO são imagem:
 * vêm do ambiente de estúdio (PMREM) refletido pelo clearcoat, então giram e mudam com a luz. A borda leva um fio cromado fino
 * e um aro rubi, ambos por Fresnel (dependem do ângulo de visão).
 */
export function criarCorpo(renderer: THREE.WebGLRenderer, raio: number, q: QualidadeEsfera, un: UniformsCasca, inclinacao: number) {
  const lixo: Array<{ dispose: () => void }> = [];
  const guardar = <T extends { dispose: () => void }>(x: T) => { lixo.push(x); return x; };
  const geo = guardar(new THREE.SphereGeometry(raio, q.segmentosEsfera[0], q.segmentosEsfera[1]));
  const matMiolo = guardar(new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.4, metalness: 0.1, envMapIntensity: 0.04, side: THREE.BackSide }));
  const envVidro = guardar(criarAmbienteVidro(renderer));
  const matVidro = guardar(new THREE.MeshPhysicalMaterial({
    color: 0x000000, metalness: 0, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, envMap: envVidro.texture, envMapIntensity: 1,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  matVidro.onBeforeCompile = (sh) => {
    sh.uniforms.uT = un.uT; sh.uniforms.uNv = un.uNv; sh.uniforms.uPulso = un.uPulso; sh.uniforms.uBorda = un.uBorda;
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uT,uNv,uPulso,uBorda;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      { vec3 Vv = normalize(vViewPosition); float nd = clamp(dot(normal, Vv), 0., 1.); float fe = 1. - nd;
        float vivo = .9 + .1 * sin(uT * 1.6) + uNv * .8 + uPulso * 1.0;
        // aro rubi largo e suave + fio cromado fino rente à silhueta
        totalEmissiveRadiance += vec3(1., .05, .035) * pow(fe, 9.) * .5 * vivo * uBorda;
        totalEmissiveRadiance += vec3(.82, .85, .9) * pow(fe, 11.) * 1.7 * uBorda; }`);
  };
  const miolo = new THREE.Mesh(geo, matMiolo); miolo.scale.setScalar(0.985);
  const vidro = new THREE.Mesh(geo, matVidro); vidro.renderOrder = 6;

  // halo: disco com gradiente radial atrás da esfera, aditivo; a intensidade é um controle à parte
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d")!, gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0.0, "rgba(255,30,22,0)"); gr.addColorStop(0.55, "rgba(255,30,22,.0)"); gr.addColorStop(0.72, "rgba(255,34,24,.55)"); gr.addColorStop(0.86, "rgba(255,22,16,.16)"); gr.addColorStop(1, "rgba(255,16,10,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const texHalo = guardar(new THREE.CanvasTexture(c)); texHalo.colorSpace = THREE.SRGBColorSpace;
  const matHalo = guardar(new THREE.MeshBasicMaterial({ map: texHalo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0.5 }));
  const halo = new THREE.Mesh(guardar(new THREE.PlaneGeometry(raio * 2.9, raio * 2.9)), matHalo);
  halo.position.z = -raio * 0.2; halo.renderOrder = 1;

  // aro cromado da silhueta: peça de geometria com blending normal (o brilho aditivo some sobre fundo claro, o aro não).
  // Textura angular: cinza escuro com arcos claros onde a luz do estúdio bate (alto à esquerda, direita, embaixo).
  const ca = document.createElement("canvas"); ca.width = ca.height = 512;
  const ga = ca.getContext("2d")!;
  const cg = ga.createConicGradient(0, 256, 256);
  const paradas: [number, string][] = [[0, "#8a8d95"], [0.07, "#f2f4f8"], [0.13, "#6a6d75"], [0.3, "#1c1d21"], [0.4, "#a9acb4"], [0.5, "#202125"], [0.6, "#eceef2"], [0.68, "#50525a"], [0.82, "#17181b"], [0.9, "#b9bcc4"], [1, "#8a8d95"]];
  paradas.forEach(([o, c]) => cg.addColorStop(o, c));
  ga.fillStyle = cg; ga.fillRect(0, 0, 512, 512);
  const texAro = guardar(new THREE.CanvasTexture(ca)); texAro.colorSpace = THREE.SRGBColorSpace;
  const matAro = guardar(new THREE.MeshBasicMaterial({ map: texAro, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  const aro = new THREE.Mesh(guardar(new THREE.RingGeometry(raio * 0.972, raio * 1.016, 192, 1)), matAro);
  // mapeamento UV do anel: usa a posição angular (RingGeometry já mapeia como disco, o gradiente cônico acompanha o ângulo)
  aro.rotation.x = -inclinacao; aro.renderOrder = 7;
  // sombra interna fina logo abaixo do aro: dá espessura de vidro grosso
  const matSomb = guardar(new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  const somb = new THREE.Mesh(guardar(new THREE.RingGeometry(raio * 0.94, raio * 0.975, 192, 1)), matSomb);
  somb.rotation.x = -inclinacao; somb.renderOrder = 7; aro.add(somb);

  return { miolo, vidro, halo, aro, matAro, matVidro, matHalo, liberar: () => lixo.forEach((x) => x.dispose()) };
}
