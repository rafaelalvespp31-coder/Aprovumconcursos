/**
 * Derretimento da esfera (celular): um líquido preto vítreo, desenhado por campo de distância (SDF) em um canvas fixo sobre a página.
 * A esfera da 2ª seção escorre pela lateral direita por cima dos cards, em sincronia com a rolagem (a cabeça da gota fica a meia altura
 * da tela e desce pelo documento na mesma velocidade da rolagem), com um fio que afina, gotas que deslizam e se fundem, e termina
 * se recompondo na esfera da 3ª seção. Só renderiza quando o progresso está entre 0 e 1; fora disso o canvas fica escondido.
 */
export type Caminho = { pts: [number, number][]; cum: number[]; total: number; pools: [number, number, number][] };
export type EstadoDerretimento = {
  p: number;                 // 0..1, progresso (função da rolagem)
  s1: [number, number];      // centro da esfera de origem (px na tela)
  s2: [number, number];      // centro da esfera de destino
  caminho: Caminho;
  R: number; R2: number;     // raios visíveis das esferas de origem / destino
  Q1: number; Q2: number;    // lado do quadro da textura na origem / destino
};
export type Derretimento = { atualizar: (e: EstadoDerretimento | null) => void; parar: () => void };

/**
 * Caminho do líquido: sai da esfera, desce pela borda direita do 1º card, dobra a quina inferior e corre rente à base até a borda esquerda,
 * desce pela margem e repete no sentido oposto (zigue-zague pelas bordas dos cards) até a esfera de destino. Quinas arredondadas.
 */
export function montarCaminho(s1: [number, number], s2: [number, number], cards: [number, number, number, number][], R: number): Caminho {
  const o = 6;
  const V: [number, number][] = [s1];
  if (cards.length) {
    const xR = Math.max(...cards.map((c) => c[3])) + o, xL = Math.min(...cards.map((c) => c[2])) - o;
    V.push([s1[0], s1[1] + R * 1.0], [xR, s1[1] + R * 1.0]);
    let lado = 1; // 1: desce pela direita e volta pela base até a esquerda
    cards.forEach((c, i) => {
      const xa = lado ? xR : xL, xb = lado ? xL : xR;
      if (i === 0) V.push([xa, Math.max(c[0] + 8, s1[1] + R * 1.6)]);
      V.push([xa, c[1] + o], [xb, c[1] + o]);
      lado = 1 - lado;
    });
    const fim = Math.min(cards[cards.length - 1]![1] + 34, s2[1] - 24);
    const ult = V[V.length - 1]!;
    V.push([ult[0], fim], [s2[0], fim]);
  }
  V.push(s2);
  // arredonda as quinas com curvas quadráticas (raio ~16)
  const pts: [number, number][] = [V[0]!];
  const pools: [number, number, number][] = [];
  for (let i = 1; i < V.length - 1; i++) {
    const a = V[i - 1]!, b = V[i]!, c = V[i + 1]!;
    const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const r = Math.min(16, l1 * 0.45, l2 * 0.45);
    if (r < 1) { pts.push(b); continue; }
    const p0: [number, number] = [b[0] + ((a[0] - b[0]) / l1) * r, b[1] + ((a[1] - b[1]) / l1) * r];
    const p1: [number, number] = [b[0] + ((c[0] - b[0]) / l2) * r, b[1] + ((c[1] - b[1]) / l2) * r];
    for (let k = 0; k <= 5; k++) {
      const t = k / 5, u = 1 - t;
      pts.push([u * u * p0[0] + 2 * u * t * b[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * b[1] + t * t * p1[1]]);
    }
    pools.push([b[0], b[1], 0]);
  }
  pts.push(V[V.length - 1]!);
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
  // s de cada quina (ponto do caminho mais próximo do vértice)
  pools.forEach((q) => {
    let best = 1e9, bs = 0;
    for (let i = 0; i < pts.length; i++) { const d = Math.hypot(pts[i]![0] - q[0], pts[i]![1] - q[1]); if (d < best) { best = d; bs = cum[i]!; } }
    q[2] = bs;
  });
  return { pts: pts.length > 64 ? pts.slice(0, 64) : pts, cum: cum.slice(0, 64), total: cum[cum.length - 1]!, pools };
}
export function pontoEm(c: Caminho, s: number): [number, number] {
  const ss = Math.max(0, Math.min(c.total, s));
  for (let i = 1; i < c.pts.length; i++) {
    if (c.cum[i]! >= ss) {
      const l = c.cum[i]! - c.cum[i - 1]!, t = l > 0 ? (ss - c.cum[i - 1]!) / l : 0;
      return [c.pts[i - 1]![0] + (c.pts[i]![0] - c.pts[i - 1]![0]) * t, c.pts[i - 1]![1] + (c.pts[i]![1] - c.pts[i - 1]![1]) * t];
    }
  }
  return c.pts[c.pts.length - 1]!;
}

export async function iniciarDerretimento(): Promise<Derretimento> {
  const THREE = await import("three");
  const canvas = document.createElement("canvas");
  canvas.className = "of-melt";
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:fixed;left:0;top:0;width:100vw;height:100dvh;z-index:39;pointer-events:none;display:none";
  document.body.appendChild(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
  renderer.setClearColor(0x000000, 0);
  const tex = await new THREE.TextureLoader().loadAsync("/vitrine/aprovum-orb.webp");
  tex.colorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    uniforms: {
      uRes: { value: new THREE.Vector2(1, 1) }, uDpr: { value: 1 }, uP: { value: 0 }, uR: { value: 40 }, uR2: { value: 34 },
      uQ1: { value: 109 }, uQ2: { value: 94 }, uN: { value: 2 }, uLen: { value: 0 }, uBox: { value: new THREE.Vector2() },
      uPt: { value: Array.from({ length: 64 }, () => new THREE.Vector2()) }, uCum: { value: new Float32Array(64) },
      uPool: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) }, uNP: { value: 0 },
      uS1: { value: new THREE.Vector2() }, uH: { value: new THREE.Vector2() }, uH2: { value: new THREE.Vector2() }, uTex: { value: tex },
    },
    vertexShader: "void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `
      precision highp float;
      uniform vec2 uRes; uniform float uDpr, uP, uR, uR2, uQ1, uQ2, uN, uLen, uNP;
      uniform vec2 uS1, uH, uH2, uBox, uPt[64]; uniform float uCum[64]; uniform vec3 uPool[8]; uniform sampler2D uTex;
      float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
      float circ(vec2 p, vec2 c, float r){ return length(p - c) - r; }
      float map(vec2 P){
        float p = uP, R = uR;
        float sag = smoothstep(0.0, 0.16, p);
        float strand = 1.0 - smoothstep(0.96, 1.0, p);
        // origem: a esfera esvazia continuamente e some quando a massa chegou à gota
        float r1 = R * (1.0 - pow(smoothstep(0.0, 0.94, p), 0.85));
        float d = circ(P, uS1, r1 * 0.97);
        d = smin(d, circ(P, uS1 + vec2(0.0, r1 * 0.85 * sag), r1 * (0.9 - 0.15 * sag)), R * 0.5);
        // fio: distância ao caminho (rente às bordas dos cards) até a cabeça, e posição s ao longo dele
        float best = 1e9, bs = 0.0;
        for (int i = 0; i < 63; i++) {
          if (float(i) >= uN - 1.0) break;
          vec2 a = uPt[i], ab = uPt[i + 1] - a;
          float sl = uCum[i + 1] - uCum[i];
          float tm = clamp((uLen - uCum[i]) / max(sl, 1e-3), 0.0, 1.0);
          if (tm <= 0.0) break;
          float h = clamp(dot(P - a, ab) / max(dot(ab, ab), 1e-3), 0.0, tm);
          float dd = length(P - a - ab * h);
          if (dd < best) { best = dd; bs = uCum[i] + h * sl; }
        }
        float w = R * mix(0.5, 0.085, smoothstep(0.0, R * 2.6, bs)) + R * 0.1 * smoothstep(uLen - R * 3.0, uLen, bs);
        // gotas que deslizam no fio: engrossam o fio ao passar
        for (int i = 0; i < 5; i++) {
          float fi = float(i);
          float sb = uLen * fract(fi * 0.37 + 0.11 + p * (1.3 + 0.3 * fi));
          float q = (bs - sb) / (R * 0.32);
          w += R * (0.13 + 0.05 * fract(fi * 1.7)) * exp(-q * q) * smoothstep(0.0, 0.12, p);
        }
        w *= (1.0 + 0.22 * sin(bs * 0.06)) * strand * sag;
        d = smin(d, best - w, R * 0.55);
        // poças nas quinas por onde já passou
        for (int i = 0; i < 8; i++) {
          if (float(i) < uNP) {
            vec3 q = uPool[i];
            float v = smoothstep(q.z - 8.0, q.z + 40.0, uLen);
            d = smin(d, circ(P, q.xy, R * 0.2 * v * strand), R * 0.35);
          }
        }
        // cabeça em gota; ao final vira a esfera de destino
        float rh = mix(R * 0.32, uR2, smoothstep(0.12, 1.0, p));
        d = smin(d, circ(P, uH, rh * sag), R * 0.5);
        d = smin(d, circ(P, uH2, rh * 0.66 * (1.0 - smoothstep(0.85, 1.0, p)) * sag), R * 0.45);
        return d;
      }
      void main(){
        vec2 P = vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr;
        float top = uBox.x, bot = uBox.y;
        if (P.y < top || P.y > bot) discard;
        float d = map(P);
        float alpha = smoothstep(1.1, -1.1, d);
        // sombra suave projetada sobre os cards
        float dsh = map(P - vec2(5.0, 10.0));
        float sh = smoothstep(18.0, -4.0, dsh) * 0.2 * (1.0 - alpha);
        if (alpha <= 0.002 && sh <= 0.002) discard;
        vec3 col = vec3(0.0);
        if (alpha > 0.002) {
          float e = 1.1;
          vec2 g = vec2(map(P + vec2(e, 0.0)) - map(P - vec2(e, 0.0)), map(P + vec2(0.0, e)) - map(P - vec2(0.0, e)));
          g = g / max(length(g), 1e-4);
          float inner = clamp(-d / (uR * 0.3), 0.0, 1.0);
          vec3 n = normalize(vec3(g * (1.0 - inner) * 1.15, 0.22 + inner * 0.95));
          vec3 V = vec3(0.0, 0.0, 1.0);
          vec3 r = reflect(-V, n);
          vec3 L1 = normalize(vec3(-0.45, -0.75, 0.5));
          vec3 L2 = normalize(vec3(0.7, 0.55, 0.35));
          float s1 = pow(max(dot(r, L1), 0.0), 80.0) * 1.7;
          float s1b = pow(max(dot(r, L1), 0.0), 9.0) * 0.1;
          float s2 = pow(max(dot(r, L2), 0.0), 45.0) * 0.55;
          float fr = pow(1.0 - clamp(n.z, 0.0, 1.0), 2.4);
          col = vec3(0.012, 0.012, 0.016) + vec3(0.9, 0.05, 0.035) * fr * 0.85 + vec3(1.0) * (s1 + s1b) + vec3(1.0, 0.9, 0.84) * s2;
          col += vec3(0.05, 0.05, 0.06) * smoothstep(-0.2, 0.9, -r.y) * 0.5;
        }
        // logotipo nas duas pontas, no mesmo quadro da esfera da página: a troca com a esfera comum é invisível
        float w1 = 1.0;
        float w2 = smoothstep(0.9, 1.0, uP);
        float la = 0.0;
        vec3 lc = col;
        float k1 = max(1.0 - pow(smoothstep(0.0, 0.94, uP), 0.85), 0.02);
        float yn = (uS1.y - P.y) / (uR * k1);
        float front = -1.15 + 2.5 * uP;
        w1 *= smoothstep(front - 0.3, front + 0.3, yn);
        w1 *= 1.0 - smoothstep(1.15, 1.35, length(P - uS1) / (uR * k1));
        vec2 u1 = vec2((P.x - uS1.x) / (uQ1 * k1) + 0.5, 0.5 - (P.y - uS1.y) / (uQ1 * k1));
        if (w1 > 0.0 && u1.x > 0.0 && u1.x < 1.0 && u1.y > 0.0 && u1.y < 1.0) { vec4 c = texture2D(uTex, u1); lc = mix(lc, c.rgb, c.a); la = max(la, c.a * w1); }
        vec2 u2 = vec2((P.x - uH.x) / uQ2 + 0.5, 0.5 - (P.y - uH.y) / uQ2);
        if (w2 > 0.0 && u2.x > 0.0 && u2.x < 1.0 && u2.y > 0.0 && u2.y < 1.0) { vec4 c = texture2D(uTex, u2); lc = mix(lc, c.rgb, c.a); la = max(la, c.a * w2); }
        float a = max(alpha, la);
        col = mix(col, lc, step(0.001, la));
        if (alpha <= 0.002 && la <= 0.002) { gl_FragColor = vec4(0.0, 0.0, 0.0, sh); return; }
        gl_FragColor = vec4(col, a);
      }`,
  });
  const geo = new THREE.PlaneGeometry(2, 2);
  scene.add(new THREE.Mesh(geo, mat));
  let visivel = false;
  const ajustar = () => {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    mat.uniforms.uRes!.value.set(w, h);
    mat.uniforms.uDpr!.value = renderer.getPixelRatio();
  };
  ajustar();
  window.addEventListener("resize", ajustar);

  return {
    atualizar(e) {
      if (!e || e.p <= 0 || e.p >= 1) {
        if (visivel) { canvas.style.display = "none"; visivel = false; }
        return;
      }
      if (!visivel) { canvas.style.display = "block"; visivel = true; }
      const u = mat.uniforms;
      const c = e.caminho, n = Math.min(c.pts.length, 64);
      const len = e.p * c.total;
      const hd = pontoEm(c, len), tr = pontoEm(c, len - e.R * 0.45);
      u.uP!.value = e.p; u.uR!.value = e.R; u.uR2!.value = e.R2; u.uQ1!.value = e.Q1; u.uQ2!.value = e.Q2;
      u.uN!.value = n; u.uLen!.value = len;
      for (let i = 0; i < n; i++) { u.uPt!.value[i].set(c.pts[i]![0], c.pts[i]![1]); u.uCum!.value[i] = c.cum[i]!; }
      const pl = c.pools.slice(0, 8); u.uNP!.value = pl.length;
      pl.forEach((q, i) => u.uPool!.value[i].set(q[0], q[1], q[2]));
      let mn = 1e9, mx = -1e9;
      for (let i = 0; i < n; i++) { mn = Math.min(mn, c.pts[i]![1]); mx = Math.max(mx, c.pts[i]![1]); }
      u.uBox!.value.set(mn - e.R * 3, mx + e.R * 3);
      u.uS1!.value.set(e.s1[0], e.s1[1]); u.uH!.value.set(hd[0], hd[1]); u.uH2!.value.set(tr[0], tr[1]);
      renderer.render(scene, cam);
    },
    parar() {
      window.removeEventListener("resize", ajustar);
      geo.dispose(); mat.dispose(); tex.dispose();
      renderer.dispose(); renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
