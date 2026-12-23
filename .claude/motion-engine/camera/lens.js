// Óptica por acumulação no Three.js: cada quadro é a média de K instantes do obturador vistos de K pontos da lente.
// Dá profundidade de campo e desfoque de movimento verdadeiros (não é filtro de borrão) e, de quebra, antisserrilhado.
import * as THREE from 'three';
export function makeLens(renderer, w, h, { samples = 12, shutter = 0.5, exposure = 1, curve = 'aces' } = {}) {
  const opt = { type: THREE.HalfFloatType, depthBuffer: true }, rt = new THREE.WebGLRenderTarget(w, h, opt), acc = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), sc = new THREE.Scene().add(quad), vs = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const add = new THREE.ShaderMaterial({ uniforms: { m: { value: rt.texture }, k: { value: 1 } }, vertexShader: vs, fragmentShader: 'uniform sampler2D m; uniform float k; varying vec2 v; void main(){ gl_FragColor = vec4(texture2D(m, v).rgb * k, 1.); }', blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false });
  const out = new THREE.ShaderMaterial({ uniforms: { m: { value: acc.texture }, e: { value: exposure } }, vertexShader: vs, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D m; uniform float e; varying vec2 v; vec3 f(vec3 x){ ${curve === 'aces' ? 'x *= .8; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.);' : 'return clamp(x, 0., 1.);'} } void main(){ vec3 c = f(texture2D(m, v).rgb * e); gl_FragColor = vec4(mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, c)), 1.); }` });
  // samples pode ser função do tempo: mais instantes só onde o movimento é rápido (senão o desfoque aparece em degraus)
  const memo = {}, pattern = (n) => memo[n] ??= Array.from({ length: n }, (_, i) => { const r = Math.sqrt((i + 0.5) / n), a = i * 2.399963; return [r * Math.cos(a), r * Math.sin(a), ((i * 0.618034) % 1), ((i * 0.754878) % 1) - 0.5, ((i * 0.56984) % 1) - 0.5]; });
  /** pose(t) posiciona câmera e cena e devolve { foco, abertura } em metros (abertura = diâmetro da pupila; 0 = tudo nítido). */
  return (scene, camera, pose, t, fps) => {
    const S = pattern(typeof samples === 'function' ? samples(t) : samples), auto = renderer.autoClear; renderer.setRenderTarget(acc); renderer.setClearColor(0, 1); renderer.clear();
    for (const [lx, ly, u, jx, jy] of S) {
      const { foco, abertura = 0 } = pose(t + (u - 0.5) * shutter / fps); camera.updateMatrixWorld(); const e = camera.matrixWorld.elements, dx = lx * abertura / 2, dy = ly * abertura / 2, P = camera.projectionMatrix.elements;
      camera.position.x += e[0] * dx + e[4] * dy; camera.position.y += e[1] * dx + e[5] * dy; camera.position.z += e[2] * dx + e[6] * dy;
      P[8] += -P[0] * dx / foco + 2 * jx / w; P[9] += -P[5] * dy / foco + 2 * jy / h; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); camera.updateMatrixWorld();
      renderer.setRenderTarget(rt); renderer.autoClear = true; renderer.render(scene, camera); quad.material = add; add.uniforms.k.value = 1 / S.length; renderer.setRenderTarget(acc); renderer.autoClear = false; renderer.render(sc, cam);
    }
    renderer.setRenderTarget(null); quad.material = out; renderer.autoClear = true; renderer.render(sc, cam); renderer.autoClear = auto;
  };
}
