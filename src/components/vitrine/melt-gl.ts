/**
 * Derretimento da esfera (celular): um líquido preto vítreo, desenhado por campo de distância (SDF) em um canvas fixo sobre a página.
 * A esfera da 2ª seção escorre pela lateral direita por cima dos cards, em sincronia com a rolagem (a cabeça da gota fica a meia altura
 * da tela e desce pelo documento na mesma velocidade da rolagem), com um fio que afina, gotas que deslizam e se fundem, e termina
 * se recompondo na esfera da 3ª seção. Só renderiza quando o progresso está entre 0 e 1; fora disso o canvas fica escondido.
 */
export type EstadoDerretimento = {
  p: number;                 // 0..1, progresso do escorrimento (função da rolagem)
  s1: [number, number];      // centro da esfera de origem (px de CSS, na tela)
  s2: [number, number];      // centro da esfera de destino
  cabeca: [number, number];  // posição da cabeça da gota (px)
  R: number;                 // raio visível da esfera de origem
  R2: number;                // raio visível da esfera de destino
  Q1: number;                // lado do quadro da textura na origem
  Q2: number;                // lado do quadro da textura no destino
  rolagem: number;           // scrollY, para a ondulação do fio ficar presa à página
  cards: [number, number, number, number][]; // [topo, base, borda esquerda, borda direita] de cada card (px)
};
export type Derretimento = { atualizar: (e: EstadoDerretimento | null) => void; parar: () => void };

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
      uQ1: { value: 109 }, uQ2: { value: 94 }, uSy: { value: 0 }, uNC: { value: 0 }, uCd: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
      uS1: { value: new THREE.Vector2() }, uS2: { value: new THREE.Vector2() }, uH: { value: new THREE.Vector2() }, uTex: { value: tex },
    },
    vertexShader: "void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `
      precision highp float;
      uniform vec2 uRes; uniform float uDpr, uP, uR, uR2, uQ1, uQ2, uSy, uNC; uniform vec4 uCd[3];
      uniform vec2 uS1, uS2, uH; uniform sampler2D uTex;
      float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
      float circ(vec2 p, vec2 c, float r){ return length(p - c) - r; }
      // eixo do fio: sai do centro da esfera e se acomoda na lateral; ondulação presa ao documento (acompanha a rolagem)
      float xc(float y){
        float tx = uNC > 0.5 ? uCd[0].w - 16.0 : uH.x;
        float u = clamp((y - uS1.y) / (uR * 3.2), 0.0, 1.0); u = u * u * (3.0 - 2.0 * u);
        float w = sin((y + uSy) * 0.021 + 1.3) * 2.4 + sin((y + uSy) * 0.053) * 1.3;
        float x = mix(uS1.x, tx, u) + w * u;
        // zigue-zague: em cada card o fio cruza a face na diagonal (direita->esquerda, depois esquerda->direita...),
        // dobra a quina por fora e desce pela margem até o card seguinte
        for (int i = 0; i < 3; i++) {
          if (float(i) < uNC) {
            vec4 c = uCd[i];
            float par = mod(float(i), 2.0);            // 0: começa na direita; 1: começa na esquerda
            float xa = mix(c.w - 16.0, c.z + 16.0, par);
            float xb = mix(c.z + 16.0, c.w - 16.0, par);
            float xo = mix(c.z - 7.0, c.w + 7.0, par);
            x = mix(x, xa, smoothstep(c.x - 40.0, c.x + 6.0, y));
            float d = smoothstep(c.x + 10.0, c.y - 14.0, y); d = d * d * (3.0 - 2.0 * d);
            x = mix(x, xb, d * smoothstep(c.x - 40.0, c.x + 6.0, y));
            x = mix(x, xo, smoothstep(c.y - 16.0, c.y + 6.0, y));
          }
        }
        return mix(x, uH.x, smoothstep(0.8, 1.0, uP) * (1.0 - smoothstep(0.0, 150.0, uH.y - y)));
      }
      float map(vec2 P){
        float p = uP, R = uR;
        float len = max(uH.y - uS1.y, 1.0);
        float sag = smoothstep(0.0, 0.16, p);
        float strand = 1.0 - smoothstep(0.96, 1.0, p);
        // origem: a esfera cede e esvazia à medida que a massa escorre
        float r1 = R * (1.0 - pow(smoothstep(0.0, 0.94, p), 0.85));
        float d = circ(P, uS1, r1 * 0.97);
        d = smin(d, circ(P, uS1 + vec2(0.0, r1 * 0.85 * sag), r1 * (0.9 - 0.15 * sag)), R * 0.5);
        // fio: grosso na saída, afina no meio, engorda perto da cabeça; espessura varia como líquido viscoso
        float tt = clamp((P.y - uS1.y) / len, 0.0, 1.0);
        float w = R * mix(0.5, 0.085, smoothstep(0.0, 0.25, tt)) + R * 0.1 * smoothstep(0.8, 1.0, tt);
        w *= (1.0 + 0.28 * sin((P.y + uSy) * 0.045) * smoothstep(0.1, 0.4, tt)) * strand * sag;
        // o líquido empoça na quina de cada card antes de descer
        for (int i = 0; i < 3; i++) {
          if (float(i) < uNC) { float q = (P.y - (uCd[i].y + 2.0)) / 9.0; w += R * 0.11 * exp(-q * q) * strand * sag; }
        }
        // distância ao eixo medida na perpendicular (evita falhas no fio onde ele inclina, nas quinas dos cards)
        float xm = xc(P.y), sl = (xc(P.y + 2.0) - xc(P.y - 2.0)) * 0.25;
        float ds = abs(P.x - xm) / sqrt(1.0 + sl * sl) - w;
        ds = max(ds, max(uS1.y - P.y, P.y - uH.y));
        d = smin(d, ds, R * 0.55);
        // gotas que deslizam pelo fio mais rápido que a cabeça: nascem na origem e se fundem na cabeça
        for (int i = 0; i < 6; i++) {
          float fi = float(i);
          float sd = fract(fi * 0.37 + 0.11);
          float tb = fract(sd + p * (1.4 + 0.35 * fi));
          float yb = uS1.y + len * tb;
          float rb = R * (0.15 + 0.07 * fract(sd * 7.3)) * smoothstep(0.0, 0.15, tb) * (1.0 - smoothstep(0.9, 1.0, tb)) * strand * sag;
          d = smin(d, circ(P, vec2(xc(yb), yb), rb), R * 0.3);
        }
        // cabeça em gota; ao final vira a esfera de destino
        float rh = mix(R * 0.32, uR2, smoothstep(0.12, 1.0, p));
        float hs = sag;
        d = smin(d, circ(P, uH, rh * hs), R * 0.5);
        d = smin(d, circ(P, uH - vec2(0.0, rh * 1.05), rh * 0.62 * (1.0 - smoothstep(0.85, 1.0, p)) * hs), R * 0.45);
        return d;
      }
      void main(){
        vec2 P = vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr;
        float top = uS1.y - uR * 3.0, bot = uH.y + uR * 3.0;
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
      u.uP!.value = e.p; u.uR!.value = e.R; u.uR2!.value = e.R2; u.uQ1!.value = e.Q1; u.uQ2!.value = e.Q2; u.uSy!.value = e.rolagem;
      const cs = e.cards.slice(0, 3); u.uNC!.value = cs.length;
      cs.forEach((c, i) => u.uCd!.value[i].set(c[0], c[1], c[2], c[3]));
      u.uS1!.value.set(e.s1[0], e.s1[1]); u.uS2!.value.set(e.s2[0], e.s2[1]); u.uH!.value.set(e.cabeca[0], e.cabeca[1]);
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
