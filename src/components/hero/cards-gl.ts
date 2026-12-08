import * as THREE from "three";

/**
 * Cartões da home animados em three.js: cada cartão é um recorte (polígono) da mesma arte, desenhado como malha WebGL.
 * Ao rolar: entrada com varredura diagonal de luz + deslocamento/aberração cromática na frente da varredura, deslizando de fora.
 * Depois: brilho que passa devagar, paralaxe ligada à rolagem e ao ponteiro, luz que segue o cursor, e pulso/anel ao clicar.
 * A arte é desenhada pixel a pixel (sem filtro) quando parada, então continua 100% fiel.
 */
export type CartaoDef = { clip: string; from: string; btn: [number, number, number, number] };
type Opcoes = {
  canvas: HTMLCanvasElement; box: HTMLElement; src: string; W: number; H: number; cards: CartaoDef[];
  leve: boolean; reduz: boolean; aoPronto: () => void; aoPerder: () => void;
};
export type CartoesGL = {
  revelar: (i: number) => void; apertar: (i: number | null) => void; ir: (i: number, x: number, y: number) => void;
  ponteiro: (i: number | null, x: number, y: number) => void; destruir: () => void;
};

const VERT = `uniform float p;uniform vec2 from;varying vec2 vUv;
void main(){vUv=uv;vec3 pos=position;float e=1.-p;e=e*e*e;pos.xy+=from*e;gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);}`;

const FRAG = `uniform sampler2D map;uniform float t,p,hov,prs,go,dim,sp,seed,asp,bh;uniform vec2 mo,gp,res;uniform vec4 btn;varying vec2 vUv;
void main(){
 vec2 uv=vUv;
 // paralaxe: o conteúdo desliza um pouco com a rolagem e com o ponteiro; parado, é a arte exata
 float z=1.+hov*.03+prs*.012+go*.1;
 vec2 c=uv-.5;
 uv=.5+c/z+vec2((mo.x-.5)*.008*hov,sp*.010+(mo.y-.5)*.006*hov);
 // frente da varredura de entrada (diagonal, de cima-esquerda para baixo-direita)
 float f=vUv.x*.62+(1.-vUv.y)*.38;
 float e=p*1.35-.18;
 float d=e-f;
 float a=smoothstep(0.,.07,d);
 float front=exp(-pow(d/.05,2.))*(1.-smoothstep(.85,1.,p));
 uv+=vec2(sin(f*70.-t*9.),cos(f*55.+t*6.))*.0045*front;
 float ca=.007*front+.0016*go;
 // botão "Acessar agora": no hover, enche de vermelho (texto e seta continuam brancos)
 vec2 P=vec2(uv.x*res.x,(1.-uv.y)*res.y);
 vec2 bc=btn.xy+btn.zw*.5;vec2 bq=abs(P-bc)-btn.zw*.5+btn.w*.5;
 float sdb=length(max(bq,0.))+min(max(bq.x,bq.y),0.)-btn.w*.5;
 float bin=smoothstep(1.2,-1.2,sdb);
 vec3 col=vec3(texture2D(map,uv+vec2(ca,0.)).r,texture2D(map,uv).g,texture2D(map,uv-vec2(ca,0.)).b);
 vec3 base=col;
 float lum=dot(base,vec3(.299,.587,.114));
 vec3 verm=mix(vec3(.93,.1,.1),vec3(.62,.03,.06),clamp((P.y-btn.y)/btn.w,0.,1.));
 verm+=vec3(1.,.5,.4)*.22*smoothstep(.45,0.,(P.y-btn.y)/btn.w);
 vec3 cheio=mix(verm,vec3(1.),smoothstep(.4,.75,lum));
 col=mix(col,cheio,bin*bh);
 col+=vec3(1.,.12,.08)*exp(-max(sdb,0.)/(btn.w*.28))*bh*.55*(1.-bin);
 // brilho lento que atravessa o cartão (realça o que já é claro)
 float gx=vUv.x*.8+vUv.y*.2;
 float gpos=fract(t*.075+seed+sp*.12)*2.2-.6;
 float band=exp(-pow((gx-gpos)/.07,2.));
 col+=col*band*.34*(.5+.5*smoothstep(0.,1.,p));
 // luz que segue o cursor
 vec2 q=(vUv-mo)*vec2(asp,1.);
 float spot=exp(-dot(q,q)*9.);
 col*=1.+hov*.3;
 col+=vec3(1.,.3,.2)*hov*.07+vec3(1.,.42,.3)*spot*hov*.42;
 float bd=min(min(vUv.x,1.-vUv.x),min(vUv.y,1.-vUv.y));
 col+=vec3(1.,.2,.14)*hov*smoothstep(.06,0.,bd)*.25;
 // aperto / clique: pulso e anel vermelho a partir do ponto clicado
 col*=1.+prs*.06+go*.28;
 vec2 g=(vUv-gp)*vec2(asp,1.);
 float rr=length(g);
 float ring=exp(-pow((rr-go*1.1)/.05,2.))*go*(1.-go*.7);
 col+=vec3(1.,.22,.16)*ring*1.4;
 // linha de luz da varredura de entrada
 col+=vec3(1.,.2,.14)*front*.9+vec3(1.)*pow(front,3.)*.7;
 col*=1.-dim*.55;
 col*=a;
 gl_FragColor=vec4(col,a);
}`;

type Cartao = {
  mat: THREE.ShaderMaterial; mesh: THREE.Mesh; inicio: number; quer: boolean;
  bh: number; bhAlvo: number; btn: [number, number, number, number];
  hov: number; hovAlvo: number; prs: number; prsAlvo: number; go: number; goAlvo: number; dim: number; dimAlvo: number;
  cy: number; mx: number; my: number; mxA: number; myA: number;
};

export function criarCartoesGL(o: Opcoes): CartoesGL | null {
  const { canvas, box, W, H } = o;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: "low-power" });
  } catch { return null; }
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(0, W, H, 0, -10, 10);
  const cartoes: Cartao[] = [];
  const disp: { dispose: () => void }[] = [];
  const tex = new THREE.TextureLoader().load(o.src, () => { pronto = true; const agora = performance.now(); cartoes.forEach((c) => { if (c.quer && c.inicio < 0) c.inicio = agora; }); o.aoPronto(); });
  tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); disp.push(tex);
  let pronto = false;
  const U = { t: { value: 0 } };

  o.cards.forEach((def, i) => {
    const pts = def.clip.split(",").map((s) => { const [x = "0", y = "0"] = s.trim().split(" "); return new THREE.Vector2(+x, H - +y); });
    const geo = new THREE.ShapeGeometry(new THREE.Shape(pts));
    const pos = geo.getAttribute("position");
    const uv = new Float32Array(pos.count * 2);
    for (let k = 0; k < pos.count; k++) { uv[k * 2] = pos.getX(k) / W; uv[k * 2 + 1] = pos.getY(k) / H; }
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    const [fx = "0", fy = "0"] = def.from.split(",");
    const pc = (s: string, base: number) => (parseFloat(s) || 0) / 100 * base;
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        map: { value: tex }, t: U.t, p: { value: 0 }, hov: { value: 0 }, prs: { value: 0 }, go: { value: 0 }, dim: { value: 0 }, sp: { value: 0 },
        seed: { value: i * 0.37 }, bh: { value: 0 }, res: { value: new THREE.Vector2(W, H) }, btn: { value: new THREE.Vector4(...def.btn) }, asp: { value: W / H }, mo: { value: new THREE.Vector2(.5, .5) }, gp: { value: new THREE.Vector2(.5, .5) },
        from: { value: new THREE.Vector2(pc(fx, W), -pc(fy, H)) },
      },
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; scene.add(mesh); disp.push(geo, mat);
    const cy = pts.reduce((s, q) => s + (H - q.y), 0) / pts.length / H;
    cartoes.push({ mat, mesh, bh: 0, bhAlvo: 0, btn: def.btn, inicio: -1, quer: false, hov: 0, hovAlvo: 0, prs: 0, prsAlvo: 0, go: 0, goAlvo: 0, dim: 0, dimAlvo: 0, cy, mx: .5, my: .5, mxA: .5, myA: .5 });
  });

  let cw = 0, ch = 0;
  const ajustar = () => {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, o.leve ? 1 : 3);
    const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (!w || !h || (w === cw && h === ch)) return;
    cw = w; ch = h; renderer.setPixelRatio(1); renderer.setSize(w, h, false);
  };
  ajustar();
  const ro = new ResizeObserver(ajustar); ro.observe(box);

  let vis = true, perdido = false, raf = 0, ult = 0, ultT = performance.now();
  const io = new IntersectionObserver((es) => { vis = es[0]?.isIntersecting ?? true; }, { threshold: 0 }); io.observe(box);
  const perdeu = (e: Event) => { e.preventDefault(); perdido = true; o.aoPerder(); };
  canvas.addEventListener("webglcontextlost", perdeu);
  const t0 = performance.now();
  const suave = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

  const quadro = (now: number) => {
    raf = requestAnimationFrame(quadro);
    if (!vis || perdido || document.hidden || !pronto) return;
    if (o.leve && now - ult < 33) return;
    ult = now;
    const dt = Math.min(0.05, (now - ultT) / 1000); ultT = now;
    U.t.value = o.reduz ? 0 : (now - t0) / 1000;
    const r = box.getBoundingClientRect(); const vh = window.innerHeight;
    const k = 1 - Math.exp(-dt * 10);
    for (const c of cartoes) {
      const u = c.mat.uniforms as Record<string, { value: number | THREE.Vector2 }>;
      const prog = c.inicio < 0 ? 0 : o.reduz ? 1 : suave((now - c.inicio) / 1500);
      u.p!.value = prog;
      c.hov += (c.hovAlvo - c.hov) * k; c.prs += (c.prsAlvo - c.prs) * (1 - Math.exp(-dt * 18));
      c.go += (c.goAlvo - c.go) * (1 - Math.exp(-dt * 6)); c.dim += (c.dimAlvo - c.dim) * k;
      c.bh += (c.bhAlvo - c.bh) * (1 - Math.exp(-dt * 14)); u.bh!.value = c.bh;
      c.mx += (c.mxA - c.mx) * k; c.my += (c.myA - c.my) * k;
      u.hov!.value = o.reduz ? 0 : c.hov; u.prs!.value = c.prs; u.go!.value = c.go; u.dim!.value = c.dim;
      (u.mo!.value as THREE.Vector2).set(c.mx, c.my);
      u.sp!.value = o.reduz ? 0 : Math.max(-1, Math.min(1, (r.top + r.height * c.cy - vh / 2) / vh));
    }
    renderer.render(scene, cam);
  };
  raf = requestAnimationFrame(quadro);

  return {
    revelar: (i) => { const c = cartoes[i]; if (!c || c.quer) return; c.quer = true; if (pronto) c.inicio = performance.now(); },
    apertar: (i) => { cartoes.forEach((c, j) => { c.prsAlvo = j === i ? 1 : 0; }); },
    ir: (i, x, y) => {
      cartoes.forEach((c, j) => { c.dimAlvo = j === i ? 0 : 1; c.goAlvo = j === i ? 1 : 0; if (j === i) (c.mat.uniforms.gp!.value as THREE.Vector2).set(x, 1 - y); });
    },
    ponteiro: (i, x, y) => {
      cartoes.forEach((c, j) => {
        c.hovAlvo = j === i ? 1 : 0;
        if (j === i) {
          c.mxA = x; c.myA = 1 - y;
          const [bx, by, bw, bh] = c.btn, px = x * W, py = y * H, m = 3;
          c.bhAlvo = px >= bx - m && px <= bx + bw + m && py >= by - m && py <= by + bh + m ? 1 : 0;
        } else c.bhAlvo = 0;
      });
    },
    destruir: () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); canvas.removeEventListener("webglcontextlost", perdeu);
      disp.forEach((d) => d.dispose()); renderer.dispose();
    },
  };
}
