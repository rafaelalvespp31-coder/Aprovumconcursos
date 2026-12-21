import * as THREE from "three";

/**
 * Estúdio só do vidro da esfera: o que o vidro reflete. É luz de verdade (painéis emissivos refletidos pelo clearcoat),
 * então o desenho dos reflexos muda quando a esfera ou a luz giram. A disposição segue a referência: calota clara no alto
 * à esquerda, fio de luz vertical à direita, tiras claras na lateral esquerda e uma faixa vermelha embaixo.
 * Retorna o alvo PMREM (liberar com dispose()).
 */
export function criarAmbienteVidro(r: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const s = new THREE.Scene();
  const c = document.createElement("canvas"); c.width = 4; c.height = 256;
  const g = c.getContext("2d")!, gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, "#2a2c31"); gr.addColorStop(0.5, "#050506"); gr.addColorStop(1, "#000");
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  s.add(new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, toneMapped: false })));
  const pc = document.createElement("canvas"); pc.width = pc.height = 64;
  const pctx = pc.getContext("2d")!, im = pctx.createImageData(64, 64);
  const sm = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const u = x / 63, v = y / 63, k = Math.round(255 * sm(0, 0.35, u) * sm(0, 0.35, 1 - u) * sm(0, 0.35, v) * sm(0, 0.35, 1 - v));
    const i = (y * 64 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = k; im.data[i + 3] = 255;
  }
  pctx.putImageData(im, 0, 0);
  const soft = new THREE.CanvasTexture(pc);
  const painel = (x: number, y: number, z: number, w: number, h: number, rgb: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: soft, color: new THREE.Color().setRGB(...rgb), side: THREE.DoubleSide, toneMapped: false }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  painel(-14, 20, 14, 26, 20, [5, 5, 5.3]);       // calota clara no alto à esquerda
  painel(26, 2, 8, 2.4, 34, [8, 8, 8.4]);         // fio de luz vertical à direita
  painel(-27, -2, 6, 3.4, 30, [4.5, 4.5, 4.8]);   // tira clara à esquerda
  painel(0, 26, -6, 30, 3, [4, 4, 4.2]);           // aro de cima (contraluz)
  painel(6, -22, 12, 30, 5, [6, 0.3, 0.2]);       // faixa vermelha embaixo
  painel(-22, -14, 10, 9, 2, [4, 0.25, 0.18]);    // fio vermelho embaixo à esquerda
  painel(0, 0, -28, 40, 40, [0.5, 0.5, 0.55]);     // fundo atrás, para o vidro não ficar chapado
  const pm = new THREE.PMREMGenerator(r);
  const rt = pm.fromScene(s, 0.015);
  pm.dispose(); tex.dispose(); soft.dispose();
  s.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
  return rt;
}
