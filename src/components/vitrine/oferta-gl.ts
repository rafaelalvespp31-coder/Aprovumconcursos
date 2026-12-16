import type { Mesh, ShaderMaterial, Points } from "three";

/**
 * Cena WebGL do cartão da oferta (desktop): a arte oficial vira um plano com inclinação por ponteiro,
 * brilho especular que varre a superfície, cantos arredondados e brasas vermelhas ao fundo.
 * O HTML (imagem + texto) continua por baixo como fallback; se algo falhar, nada muda para o visitante.
 */
const CROP = { x: 58, y: 190, w: 845, h: 520, iw: 941, ih: 1672 }; // recorte do cartão dentro de oferta.webp (px)

export type CenaGL = { parar: () => void; rolar: (progresso: number, velocidade: number) => void; pose: { ry: number; rx: number } };

export async function iniciarOfertaGL(wrap: HTMLElement, quando: { pronto: () => void }, pose: { ry: number; rx: number } = { ry: 0, rx: 0 }): Promise<CenaGL> {
  const THREE = await import("three");
  const canvas = document.createElement("canvas");
  canvas.className = "of-gl";
  canvas.setAttribute("aria-hidden", "true");
  wrap.appendChild(canvas);
  const reduz = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, 1, 1, 6000);

  const tex = await new THREE.TextureLoader().loadAsync("/vitrine/oferta.webp");
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const mat: ShaderMaterial = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTex: { value: tex }, uSize: { value: new THREE.Vector2(1, 1) }, uPtr: { value: new THREE.Vector2(0.5, 0.5) },
      uSweep: { value: -0.4 }, uGlow: { value: 0 },
      uCrop: { value: new THREE.Vector4(CROP.x / CROP.iw, (CROP.x + CROP.w) / CROP.iw, 1 - (CROP.y + CROP.h) / CROP.ih, 1 - CROP.y / CROP.ih) },
    },
    // Plano texturizado com recorte do cartão.
    vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
    // Cantos arredondados (SDF), varredura diagonal de luz e reflexo que segue o ponteiro.
    fragmentShader: `
      uniform sampler2D uTex; uniform vec2 uSize; uniform vec2 uPtr; uniform float uSweep; uniform float uGlow; uniform vec4 uCrop;
      varying vec2 vUv;
      void main(){
        vec2 uv = vec2(mix(uCrop.x,uCrop.y,vUv.x), mix(uCrop.z,uCrop.w,vUv.y));
        vec4 c = texture2D(uTex, uv);
        vec2 p = (vUv-0.5)*uSize; float r = 26.0;
        float d = length(max(abs(p)-uSize*0.5+r,0.0))-r;
        float a = 1.0-smoothstep(-1.0,1.0,d);
        float band = vUv.x*0.85+vUv.y*0.25;
        float sw = smoothstep(0.09,0.0,abs(band-uSweep));
        float g = exp(-pow(length((vUv-uPtr)*vec2(1.6,1.0))*2.4,2.0));
        c.rgb += vec3(1.0,0.95,0.92)*(sw*0.2 + g*0.14*uGlow);
        gl_FragColor = vec4(c.rgb, c.a*a);
      }`,
  });
  const geo = new THREE.PlaneGeometry(1, 1);
  const card: Mesh = new THREE.Mesh(geo, mat);
  scene.add(card);

  // Brasas: pontos vermelhos/brancos que sobem devagar (movimento calculado no vertex shader).
  const N = 110;
  const pos = new Float32Array(N * 3), seed = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) { pos[i * 3] = Math.random() - 0.5; pos[i * 3 + 1] = Math.random(); pos[i * 3 + 2] = Math.random() - 0.5; seed[i * 2] = Math.random(); seed[i * 2 + 1] = Math.random(); }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  pg.setAttribute("aSeed", new THREE.BufferAttribute(seed, 2));
  const pm: ShaderMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uBox: { value: new THREE.Vector2(1, 1) }, uDpr: { value: renderer.getPixelRatio() } },
    vertexShader: `
      attribute vec2 aSeed; uniform float uTime; uniform vec2 uBox; uniform float uDpr; varying float vA; varying float vK;
      void main(){
        float t = fract(position.y + uTime*(0.018+aSeed.x*0.03));
        vec3 p = vec3(position.x*uBox.x*1.15 + sin(uTime*0.4+aSeed.y*20.0)*18.0, (t-0.5)*uBox.y*1.2, position.z*320.0);
        vA = smoothstep(0.0,0.2,t)*(1.0-smoothstep(0.7,1.0,t)); vK = aSeed.y;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.0);
        gl_PointSize = (2.0+aSeed.x*4.5)*uDpr;
      }`,
    fragmentShader: `
      varying float vA; varying float vK;
      void main(){
        float d = length(gl_PointCoord-0.5); if(d>0.5) discard;
        vec3 col = mix(vec3(1.0,0.16,0.1), vec3(1.0,0.85,0.8), step(0.82,vK));
        gl_FragColor = vec4(col, vA*(1.0-d*2.0)*0.85);
      }`,
  });
  const pts: Points = new THREE.Points(pg, pm);
  pts.renderOrder = -1;
  scene.add(pts);

  const alvo = { rx: 0, ry: 0, px: 0.5, py: 0.5, g: 0 };
  const atual = { rx: 0, ry: 0, px: 0.5, py: 0.5, g: 0 };
  const rolagem = { p: 0, v: 0, sp: 0, sv: 0, tt: 0 }; // progresso e velocidade da página (suavizados)
  const lim = (x: number) => Math.max(-1, Math.min(1, x));
  const t0 = performance.now();
  let W = 1, H = 1, ativo = true, visivel = true, raf = 0, ultimo = t0;

  const medir = () => {
    const r = wrap.getBoundingClientRect();
    W = r.width; H = r.height;
    const cw = W * 1.24, ch = H * 1.36;
    renderer.setSize(cw, ch, false);
    cam.aspect = cw / ch;
    const fov = (cam.fov * Math.PI) / 180;
    cam.position.set(0, 0, ch / 2 / Math.tan(fov / 2));
    cam.updateProjectionMatrix();
    card.scale.set(W, H, 1);
    mat.uniforms.uSize!.value.set(W, H);
    pm.uniforms.uBox!.value.set(cw, ch);
  };
  medir();
  const ro = new ResizeObserver(medir);
  ro.observe(wrap);

  const quadro = (agora: number) => {
    const dt = Math.min(0.05, (agora - ultimo) / 1000); ultimo = agora;
    const k = 1 - Math.pow(0.0008, dt); // suavização independente da taxa de quadros
    for (const c of ["rx", "ry", "px", "py", "g"] as const) atual[c] += (alvo[c] - atual[c]) * k;
    rolagem.sp += (rolagem.p - rolagem.sp) * k; rolagem.sv += (rolagem.v - rolagem.sv) * k;
    rolagem.tt += dt * (1 + Math.min(4, Math.abs(rolagem.sv) / 900));
    // O cartão "acompanha" a página: gira devagar com o progresso e se inclina com a velocidade do scroll.
    card.rotation.set(atual.rx + pose.rx + lim(rolagem.sv / 3000) * 0.2, atual.ry + pose.ry, lim(rolagem.sv / 6000) * -0.05);
    mat.uniforms.uPtr!.value.set(atual.px, 1 - atual.py);
    mat.uniforms.uGlow!.value = atual.g;
    const s = rolagem.tt + (agora - t0) / 4000;
    mat.uniforms.uSweep!.value = -0.35 + ((s * 0.22) % 2.6) * 0.9; // varredura periódica
    pm.uniforms.uTime!.value = s;
    renderer.render(scene, cam);
    if (ativo && visivel && !reduz) raf = requestAnimationFrame(quadro);
    else raf = 0;
  };
  const iniciar = () => { if (!raf && ativo && visivel && !reduz) { ultimo = performance.now(); raf = requestAnimationFrame(quadro); } };

  const mover = (e: PointerEvent) => {
    const r = wrap.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width, ny = (e.clientY - r.top) / r.height;
    const dentro = nx > -0.15 && nx < 1.15 && ny > -0.2 && ny < 1.2;
    alvo.ry = dentro ? (nx - 0.5) * 0.34 : 0;
    alvo.rx = dentro ? (ny - 0.5) * -0.24 : 0;
    alvo.px = nx; alvo.py = ny; alvo.g = dentro ? 1 : 0;
  };
  if (!reduz) window.addEventListener("pointermove", mover, { passive: true });
  const io = new IntersectionObserver(([e]) => { visivel = !!e?.isIntersecting; if (visivel) iniciar(); }, { threshold: 0 });
  io.observe(wrap);
  const vis = () => { ativo = !document.hidden; if (ativo) iniciar(); };
  document.addEventListener("visibilitychange", vis);

  quadro(performance.now());
  iniciar();
  canvas.dataset.pronto = "1";
  quando.pronto();

  const parar = () => {
    ativo = false; if (raf) cancelAnimationFrame(raf);
    window.removeEventListener("pointermove", mover);
    document.removeEventListener("visibilitychange", vis);
    io.disconnect(); ro.disconnect();
    geo.dispose(); mat.dispose(); pg.dispose(); pm.dispose(); tex.dispose();
    renderer.dispose(); renderer.forceContextLoss();
    canvas.remove();
  };
  return { parar, pose, rolar: (p, v) => { if (reduz) return; rolagem.p = p; rolagem.v = v; iniciar(); } };
}
