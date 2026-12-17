import type { Mesh, ShaderMaterial, Points } from "three";

/**
 * Cena WebGL do "personagem" da home (desktop): o card oficial da PCMG (PNG recortado) inclina com o ponteiro, recebe uma
 * varredura de luz e, ao descer para a seção do meio, se desfaz em movimento (blur + anéis de luz) e vira a esfera da Aprovum.
 * O HTML (imagem) continua por baixo como fallback; se algo falhar, nada muda para o visitante.
 */
export type Pose = { ry: number; rx: number; m: number; d?: number }; // m: 0 = card PCMG, 1 = esfera Aprovum; d: 0..1 derretimento da esfera (escorre por cima do conteúdo, com a câmera acompanhando)
export type CenaGL = { parar: () => void; rolar: (progresso: number, velocidade: number) => void };
export const CARD_AR = 1500 / 782; // proporção do PNG do card

export async function iniciarOfertaGL(wrap: HTMLElement, quando: { pronto: () => void }, pose: Pose = { ry: 0, rx: 0, m: 0 }): Promise<CenaGL> {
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
  const grp = new THREE.Group();
  scene.add(grp);

  const loader = new THREE.TextureLoader();
  const [texCard, texOrb] = await Promise.all([loader.loadAsync("/vitrine/pcmg-card.webp"), loader.loadAsync("/vitrine/aprovum-orb.webp")]);
  for (const t of [texCard, texOrb]) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; }

  // CARD: textura com alfa próprio; blur direcional (5 amostras) cresce no meio da transformação; varredura de luz e reflexo do ponteiro.
  const matCard: ShaderMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTex: { value: texCard }, uPtr: { value: new THREE.Vector2(0.5, 0.5) }, uSweep: { value: -0.4 }, uGlow: { value: 0 }, uBlur: { value: 0 }, uA: { value: 1 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
    fragmentShader: `
      uniform sampler2D uTex; uniform vec2 uPtr; uniform float uSweep; uniform float uGlow; uniform float uBlur; uniform float uA;
      varying vec2 vUv;
      void main(){
        vec4 c = vec4(0.0); float ws = 0.0;
        for(int i=-4;i<=4;i++){
          float w = 1.0 - abs(float(i))/5.0;
          vec4 s = texture2D(uTex, vec2(vUv.x + float(i)*uBlur*0.018, vUv.y));
          c += vec4(s.rgb*s.a, s.a)*w; ws += w;
        }
        c /= ws;
        vec3 rgb = c.a > 0.001 ? c.rgb/c.a : vec3(0.0);
        float band = vUv.x*0.85+vUv.y*0.25;
        float sw = smoothstep(0.09,0.0,abs(band-uSweep));
        float g = exp(-pow(length((vUv-uPtr)*vec2(1.6,1.0))*2.4,2.0));
        rgb += vec3(1.0,0.95,0.92)*(sw*0.0 + g*0.0*uGlow)*c.a;
        gl_FragColor = vec4(rgb, c.a*uA);
      }`,
  });
  const geoCard = new THREE.PlaneGeometry(1, 1);
  const card: Mesh = new THREE.Mesh(geoCard, matCard);
  grp.add(card);

  // ESFERA da Aprovum (quadrada, mesma altura do card)
  const matOrb: ShaderMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTex: { value: texOrb }, uA: { value: 0 }, uMelt: { value: 0 }, uF: { value: 1 }, uT: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
    // Derretimento: o plano cresce para baixo (uF) e cada coluna da esfera escorre uma quantidade diferente (gotas), ancorada no topo.
    fragmentShader: `
      uniform sampler2D uTex; uniform float uA; uniform float uMelt; uniform float uF; uniform float uT; varying vec2 vUv;
      void main(){
        float ty = 1.0 - (1.0 - vUv.y) * uF;
        float y0 = 0.9;
        float u = vUv.x;
        float s = 0.25 + 1.1*abs(sin(u*7.0+1.3)) + 0.55*(0.5+0.5*sin(u*23.0 - uT*2.4)) + 0.35*(0.5+0.5*sin(u*41.0 + uT*1.7));
        float k = 1.0 + s*uMelt*2.2;
        float sy = ty < y0 ? y0 - (y0 - ty)/k : ty;
        float sx = u + sin(ty*18.0 - uT*3.0)*0.012*uMelt;
        vec4 c = (sy < 0.0 || sy > 1.0) ? vec4(0.0) : texture2D(uTex, vec2(sx, sy));
        gl_FragColor = vec4(c.rgb, c.a*uA);
      }`,
  });
  const geoOrb = new THREE.PlaneGeometry(1, 1);
  const orb: Mesh = new THREE.Mesh(geoOrb, matOrb);
  grp.add(orb);

  // ANÉIS de luz que giram em volta durante a transformação (assinatura da animação de referência)
  const mkAnel = (raio: number, esp: number, fase: number) => {
    const g = new THREE.RingGeometry(raio - esp, raio, 160, 1);
    const m: ShaderMaterial = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending,
      uniforms: { uA: { value: 0 }, uT: { value: 0 }, uF: { value: fase } },
      vertexShader: "varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader: `
        uniform float uA; uniform float uT; uniform float uF; varying vec2 vP;
        void main(){
          float ang = atan(vP.y, vP.x);
          float head = 0.5+0.5*sin(ang*1.0 - uT*3.0 + uF);
          float a = pow(head, 3.0) * uA;
          vec3 col = mix(vec3(1.0,0.12,0.08), vec3(1.0,0.9,0.85), pow(head, 8.0));
          gl_FragColor = vec4(col, a);
        }`,
    });
    const mesh = new THREE.Mesh(g, m);
    grp.add(mesh);
    return { mesh, m, g };
  };
  const aneis = [mkAnel(0.62, 0.012, 0), mkAnel(0.72, 0.008, 2.1), mkAnel(0.55, 0.016, 4.2)];

  // Brasas ao fundo (pontos que sobem devagar; movimento no vertex shader)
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
  pts.visible = false; // sem brasas: o card da primeira tela fica limpo
  scene.add(pts);

  const alvo = { rx: 0, ry: 0, px: 0.5, py: 0.5, g: 0 };
  const atual = { rx: 0, ry: 0, px: 0.5, py: 0.5, g: 0 };
  const rolagem = { p: 0, v: 0, sp: 0, sv: 0, tt: 0 };
  const lim = (x: number) => Math.max(-1, Math.min(1, x));
  const sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const t0 = performance.now();
  let W = 1, H = 1, ativo = true, visivel = true, raf = 0, ultimo = t0;

  const movel = window.matchMedia("(max-width: 1023px)").matches;
  let zBase = 1;
  const medir = () => {
    const r = wrap.getBoundingClientRect();
    W = r.width; H = r.height;
    const cw = W * 1.3, ch = H * (movel ? 4.2 : 1.5);
    renderer.setSize(cw, ch, false);
    cam.aspect = cw / ch;
    const fov = (cam.fov * Math.PI) / 180;
    zBase = ch / 2 / Math.tan(fov / 2);
    cam.position.set(0, 0, zBase);
    cam.updateProjectionMatrix();
    card.scale.set(W, H, 1);
    const S = H * 1.12;
    orb.scale.set(S, S, 1);
    aneis.forEach((a) => a.mesh.scale.set(S, S, 1));
    pm.uniforms.uBox!.value.set(cw, ch);
  };
  medir();
  const ro = new ResizeObserver(medir);
  ro.observe(wrap);

  const quadro = (agora: number) => {
    const dt = Math.min(0.05, (agora - ultimo) / 1000); ultimo = agora;
    const k = 1 - Math.pow(0.0008, dt);
    for (const c of ["rx", "ry", "px", "py", "g"] as const) atual[c] += (alvo[c] - atual[c]) * k;
    rolagem.sp += (rolagem.p - rolagem.sp) * k; rolagem.sv += (rolagem.v - rolagem.sv) * k;
    rolagem.tt += dt * (1 + Math.min(4, Math.abs(rolagem.sv) / 900));
    const m = Math.max(0, Math.min(1, pose.m));
    const s = rolagem.tt + (agora - t0) / 4000;
    // Transformação card -> esfera: o card se desfaz em blur e giro; a esfera nasce girando e assenta; anéis de luz no meio.
    const cardA = 1 - sm(0.12, 0.5, m);
    const orbA = sm(0.38, 0.72, m);
    const meio = Math.sin(Math.PI * m);
    matCard.uniforms.uA!.value = cardA;
    matCard.uniforms.uBlur!.value = sm(0.0, 0.42, m) * (1 - sm(0.42, 0.55, m)) * 1.6;
    card.scale.set(W * (1 - 0.25 * sm(0.1, 0.5, m)), H * (1 - 0.25 * sm(0.1, 0.5, m)), 1);
    card.rotation.z = -0.5 * sm(0.1, 0.5, m);
    card.visible = cardA > 0.002;
    matOrb.uniforms.uA!.value = orbA;
    const esc = 0.55 + 0.45 * (1 - Math.pow(1 - sm(0.38, 1, m), 3));
    orb.scale.set(H * 1.5 * esc, H * 1.5 * esc, 1);
    orb.rotation.z = (1 - sm(0.38, 1, m)) * 2.4;
    const d = Math.max(0, Math.min(1, pose.d ?? 0));
    const Fm = 1 + 1.3 * d;
    matOrb.uniforms.uMelt!.value = d; matOrb.uniforms.uF!.value = Fm; matOrb.uniforms.uT!.value = s;
    orb.scale.y = orb.scale.y * Fm;
    orb.position.y = -(Fm - 1) * (H * 1.5 * esc) / 2 + (d > 0 ? H * 0.0 : 0);
    // câmera acompanha o escorrimento: aproxima, desce olhando de cima e balança de leve
    cam.position.set(Math.sin(s * 1.1) * W * 0.18 * d, H * 0.9 * d, zBase * (1 - 0.22 * d));
    cam.lookAt(0, -H * 0.55 * d, 0);
    cam.rotateZ(Math.sin(s * 0.9) * 0.1 * d);
    orb.visible = orbA > 0.002;
    aneis.forEach((a, i) => {
      a.m.uniforms.uA!.value = meio * 1.1;
      a.m.uniforms.uT!.value = s * (1 + i * 0.4);
      a.mesh.visible = meio > 0.01;
      a.mesh.rotation.set(1.15 - i * 0.35 + meio * 0.2, (i - 1) * 0.5, s * (0.6 + i * 0.3) * (i % 2 ? -1 : 1));
      a.mesh.scale.setScalar(H * 1.5 * (0.9 + 0.35 * meio));
    });
    grp.rotation.set(atual.rx + pose.rx + lim(rolagem.sv / 3000) * 0.2, atual.ry + pose.ry, lim(rolagem.sv / 6000) * -0.05);
    matCard.uniforms.uPtr!.value.set(atual.px, 1 - atual.py);
    matCard.uniforms.uGlow!.value = atual.g;
    matCard.uniforms.uSweep!.value = -0.35 + ((s * 0.22) % 2.6) * 0.9;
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
    geoCard.dispose(); geoOrb.dispose(); matCard.dispose(); matOrb.dispose(); pg.dispose(); pm.dispose();
    aneis.forEach((a) => { a.g.dispose(); a.m.dispose(); });
    texCard.dispose(); texOrb.dispose();
    renderer.dispose(); renderer.forceContextLoss();
    canvas.remove();
  };
  return { parar, rolar: (p, v) => { if (reduz) return; rolagem.p = p; rolagem.v = v; iniciar(); } };
}
