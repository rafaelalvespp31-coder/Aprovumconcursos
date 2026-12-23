// Cinematografia virtual para Three.js: trajetórias por comprimento de arco, inércia e lente.
import * as THREE from 'three';

export const clamp01 = (x) => Math.min(1, Math.max(0, x));
/** Quíntica: velocidade e aceleração nulas nas pontas (partida e parada de câmera sobre trilho). */
export const quintic = (x) => { x = clamp01(x); return x * x * x * (x * (6 * x - 15) + 10); };
export const ramp = (t, a, b, ease = quintic) => ease((t - a) / (b - a));

/** Perfil trapezoidal: acelera em `up`, velocidade constante, freia em `down` (frações de 0 a 1). */
export function trapezoid(x, up = 0.25, down = 0.35) {
  x = clamp01(x); const v = 1 / (1 - up / 2 - down / 2);
  if (x < up) return (v * x * x) / (2 * up);
  if (x < 1 - down) return v * (x - up / 2);
  const r = 1 - x; return 1 - (v * r * r) / (2 * down);
}

/** Trilho: percorre os pontos com velocidade espacial constante para um `u` linear. */
export function rail(points, tension = 0.5) {
  const c = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', tension);
  return (u) => c.getPointAt(clamp01(u));
}

/** Dolly zoom: fov que mantém `width` com o mesmo tamanho no quadro à distância `d`. */
export const dollyZoomFov = (width, d, aspect) => THREE.MathUtils.radToDeg(2 * Math.atan(width / aspect / (2 * d)));

/** Câmera na mão: soma de senos incomensuráveis, determinística. amp em unidades/radianos. */
export function handheld(t, amp = 0.01, seed = 0) {
  const n = (k) => (Math.sin(t * 1.31 + k * 7.1) + 0.6 * Math.sin(t * 2.73 + k * 3.7) + 0.3 * Math.sin(t * 5.17 + k * 1.9)) / 1.9;
  return [n(seed + 1) * amp, n(seed + 2) * amp, n(seed + 3) * amp];
}

/**
 * Zoom infinito com ponto fixo: M é a similaridade que leva o mundo ao mundo aninhado.
 * Devolve s -> M^s em escala, rotação e translação contínuas (espiral logarítmica).
 */
export function similarityPower(position, quaternion, scale) {
  const A = new THREE.Matrix4().compose(position, quaternion, new THREE.Vector3(scale, scale, scale));
  // ponto fixo p = A p  =>  (I - A) p = position
  const I_A = new THREE.Matrix3().setFromMatrix4(A).multiplyScalar(-1);
  I_A.elements[0] += 1; I_A.elements[4] += 1; I_A.elements[8] += 1;
  const p = position.clone().applyMatrix3(I_A.invert());
  const id = new THREE.Quaternion();
  return (s) => {
    const q = id.clone().slerp(quaternion, 1); // cópia
    const ang = 2 * Math.acos(Math.min(1, Math.abs(q.w))); const sin = Math.sqrt(1 - q.w * q.w);
    const axis = sin < 1e-6 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(q.x, q.y, q.z).multiplyScalar(Math.sign(q.w || 1) / sin);
    const R = new THREE.Quaternion().setFromAxisAngle(axis, ang * s), k = scale ** s;
    const T = p.clone().sub(p.clone().applyQuaternion(R).multiplyScalar(k));
    return new THREE.Matrix4().compose(T, R, new THREE.Vector3(k, k, k));
  };
}
