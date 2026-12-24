// Executa no Three.js o mesmo track.json do planejador (rig.py). Mundo do track: z para cima; aqui: y para cima.
import * as THREE from 'three';
const Z2Y = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
export const toY = (p) => new THREE.Vector3(p[0], p[2], -p[1]);
/** Devolve aplicar(t): posiciona a câmera no instante t (interpola entre quadros, inclusive para desfoque) e devolve o tempo da cena. */
export function playTrack(camera, k) {
  const q = k.quat_wxyz.map(([w, x, y, z]) => Z2Y.clone().multiply(new THREE.Quaternion(x, y, z, w)));
  return (t) => {
    const x = Math.min(k.quadros - 1, Math.max(0, t * k.fps)), i = Math.min(k.quadros - 2, Math.floor(x)), u = x - i, mix = (a) => a[i] + (a[i + 1] - a[i]) * u;
    camera.position.copy(toY(k.pos[i])).lerp(toY(k.pos[i + 1]), u); camera.quaternion.copy(q[i]).slerp(q[i + 1], u);
    const f = mix(k.focal_mm); camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(k.sensor / camera.aspect / 2 / f)); camera.updateProjectionMatrix();
    return { tempo: mix(k.tempo_cena), focal: f, foco: mix(k.foco_m), quadro: x };
  };
}
