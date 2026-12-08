"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import * as THREE from "three";
import "./hero-operador.css";

/** Medidas do mock (852x1586); cada camada fica exatamente onde está na arte original. */
const W = 852;
const H = 1586;
type L = [number, number, number, number];
const P: Record<string, L> = {
  rotulo: [35, 155, 415, 50], headline: [35, 190, 405, 255], sub: [35, 455, 305, 100],
  benef: [90, 850, 270, 230], cta: [35, 1090, 385, 120], role: [290, 1370, 270, 80],
  titulo: [75, 1460, 705, 120], entrar: [670, 0, 180, 90], scroll: [380, 1270, 80, 105],
  mao: [270, 730, 430, 400], heli: [0, 590, 270, 170], brasa: [510, 345, 310, 140],
};
const OLHOS: [number, number][] = [[636, 358], [742, 400]];

const VERT = "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
const NOISE = `float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}`;

/** Texto/UI: aparece com atraso e recebe um brilho que varre a arte em loop. */
const TXT_FRAG = `uniform sampler2D map;uniform float t;uniform float a;uniform float ph;uniform float red;varying vec2 vUv;
void main(){vec4 c=texture2D(map,vUv);
float s=fract(t*.16+ph);float d=abs(vUv.x*.8+vUv.y*.2-(s*1.6-.3));float sw=smoothstep(.16,0.,d);
vec3 col=c.rgb+sw*(red>.5?vec3(.55,.08,.06):vec3(.4))*c.a;
gl_FragColor=vec4(col,c.a*a);}`;

/** Fogo dos olhos: a chama sobe e ondula (ruído deslocando o UV) e pisca, somada à imagem. */
const FIRE_FRAG = `${NOISE}uniform sampler2D map;uniform float t;uniform float k;varying vec2 vUv;
void main(){float rise=1.-vUv.y;
vec2 q=vUv*vec2(9.,6.)+vec2(0.,-t*2.4);
float w=n(q)-.5;float w2=n(q*2.3+7.+vec2(t,0.))-.5;
vec2 uv=vUv+vec2(w*.05+w2*.02,(w+w2)*.045*rise);
vec4 c=texture2D(map,uv);
float fl=.78+.42*n(vec2(t*3.1,3.))+.18*sin(t*9.+vUv.x*6.);
vec3 col=c.rgb*c.a*fl*k;col+=vec3(1.,.35,.05)*c.a*pow(max(fl-.8,0.),1.5)*.6;
gl_FragColor=vec4(col,1.);}`;

const GLOW_FRAG = `varying vec2 vUv;uniform float t;uniform float ph;
void main(){float d=length(vUv-.5)*2.;float g=pow(max(1.-d,0.),2.2);
float p=.7+.3*sin(t*2.6+ph)+.15*sin(t*7.1+ph*2.);
gl_FragColor=vec4(vec3(1.,.25,.04)*g*.55*p,1.);}`;

const SMOKE_FRAG = `${NOISE}uniform float t;varying vec2 vUv;
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
void main(){vec2 p=vUv*vec2(2.4,4.4);
float f=fbm(p+vec2(t*.03,-t*.018));float g=fbm(p*1.7-vec2(t*.05,t*.01)+f*1.4);
float m=smoothstep(.42,.85,g)*.10;
vec3 col=mix(vec3(.55,.55,.58),vec3(.8,.12,.1),smoothstep(.55,1.,vUv.x)*.45);
gl_FragColor=vec4(col*m,1.);}`;

const EMBER_VERT = `attribute float aS;attribute float aP;uniform float t;uniform float px;varying float vA;
void main(){float life=fract(aP+t*aS);
vec3 p=position;p.y+=life*260.*(0.6+aS);p.x+=sin(t*1.7+aP*40.)*14.*life+life*26.*(aS-.3);
vA=sin(life*3.14159)*(.5+.5*sin(t*8.+aP*90.));
vec4 mv=modelViewMatrix*vec4(p,1.);gl_PointSize=(2.+aS*5.)*px;gl_Position=projectionMatrix*mv;}`;
const EMBER_FRAG = `varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;float g=pow(max(1.-d,0.),1.6);
gl_FragColor=vec4(vec3(1.,.38,.08)*g*vA,1.);}`;

type Item = { m: THREE.Mesh; y: number; x: number; delay: number; rise: number; fx: number; fy: number; sp: number; z: number; mat?: THREE.ShaderMaterial };

export function HeroOperador({ loggedIn }: { loggedIn: boolean }) {
  const wrap = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const img = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const el = wrap.current, canvas = cv.current;
    if (!el || !canvas) return;
    const leve = () => document.documentElement.hasAttribute("data-leve");
    const reduz = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "low-power" });
    } catch { return; } // sem WebGL: fica a imagem estática de fundo
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    renderer.setClearColor(0x000000, 1);
    const scene = new THREE.Scene();
    const cam = new THREE.OrthographicCamera(0, W, H, 0, -10, 10);
    const loader = new THREE.TextureLoader();
    const disp: { dispose: () => void }[] = [];
    const tex = (u: string, onload?: () => void) => {
      const t = loader.load(u, onload);
      t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
      disp.push(t); return t;
    };
    const U = { t: { value: 0 } };
    let ready = 0; const total = 14;
    let t0 = performance.now();
    const okay = () => { if (++ready === total) { img.current?.style.setProperty("opacity", "0"); t0 = performance.now(); } };
    const items: Item[] = [];
    const place = (m: THREE.Mesh, [x, y, w, h]: L, z: number) => { m.position.set(x + w / 2, H - (y + h / 2), z); };
    const add = (name: string, z: number, mat: THREE.Material, o: Partial<Item> = {}) => {
      const l = P[name] as L;
      const g = new THREE.PlaneGeometry(l[2], l[3]); disp.push(g); disp.push(mat);
      const m = new THREE.Mesh(g, mat); place(m, l, z); scene.add(m);
      const it: Item = { m, x: m.position.x, y: m.position.y, delay: 0, rise: 0, fx: 0, fy: 0, sp: 1, z: 0, ...o };
      items.push(it); return it;
    };
    const txtMat = (src: string, ph: number, red = 0) => {
      const a = { value: 0 };
      const mat = new THREE.ShaderMaterial({ uniforms: { map: { value: tex(src, okay) }, t: U.t, a, ph: { value: ph }, red: { value: red } }, vertexShader: VERT, fragmentShader: TXT_FRAG, transparent: true, depthTest: false });
      return mat;
    };

    // fundo limpo (sem textos) + fumaça procedural + personagem + mão
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex("/hero/bg.jpg", okay), depthTest: false }));
    bg.position.set(W / 2, H / 2, -5); scene.add(bg); disp.push(bg.geometry, bg.material as THREE.Material);
    const smoke = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.ShaderMaterial({ uniforms: { t: U.t }, vertexShader: VERT, fragmentShader: SMOKE_FRAG, blending: THREE.AdditiveBlending, transparent: true, depthTest: false }));
    smoke.position.set(W / 2, H / 2, -4); scene.add(smoke); disp.push(smoke.geometry, smoke.material as THREE.Material);
    const op = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex("/hero/operador.png", okay), transparent: true, depthTest: false }));
    op.position.set(W / 2, H / 2, -3); scene.add(op); disp.push(op.geometry, op.material as THREE.Material);
    const heli = add("heli", -2, new THREE.MeshBasicMaterial({ map: tex("/hero/heli.png", okay), transparent: true, depthTest: false }), { fx: 3, fy: 2, sp: .7 });
    heli.m.position.z = -2;
    add("mao", -1, new THREE.MeshBasicMaterial({ map: tex("/hero/mao.png", okay), transparent: true, depthTest: false }), { fy: 3, sp: .9 });

    // fogo + brilho dos olhos
    const fire = new THREE.ShaderMaterial({ uniforms: { map: { value: tex("/hero/brasa.png", okay) }, t: U.t, k: { value: 1.25 } }, vertexShader: VERT, fragmentShader: FIRE_FRAG, blending: THREE.AdditiveBlending, transparent: true, depthTest: false });
    add("brasa", 1, fire);
    OLHOS.forEach(([x, y], i) => {
      const s = i ? 70 : 110;
      const g = new THREE.Mesh(new THREE.PlaneGeometry(s * 2, s * 2), new THREE.ShaderMaterial({ uniforms: { t: U.t, ph: { value: i * 1.9 } }, vertexShader: VERT, fragmentShader: GLOW_FRAG, blending: THREE.AdditiveBlending, transparent: true, depthTest: false }));
      g.position.set(x, H - y, 0.5); scene.add(g); disp.push(g.geometry, g.material as THREE.Material);
    });

    // brasas subindo dos olhos + espalhadas pela cena
    const nE = leve() || reduz ? 0 : 70;
    const px = { value: 1 };
    let embers: THREE.Points | null = null;
    if (nE) {
      const pos = new Float32Array(nE * 3), s = new Float32Array(nE), ph = new Float32Array(nE);
      for (let i = 0; i < nE; i++) {
        const eye = i < 26;
        const [ex, ey] = OLHOS[i % 2] as [number, number];
        pos[i * 3] = eye ? ex + (Math.random() - .5) * 40 : 380 + Math.random() * 470;
        pos[i * 3 + 1] = eye ? H - ey - 6 : H - (350 + Math.random() * 900);
        s[i] = eye ? .12 + Math.random() * .16 : .03 + Math.random() * .05; ph[i] = Math.random();
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aS", new THREE.BufferAttribute(s, 1)); g.setAttribute("aP", new THREE.BufferAttribute(ph, 1));
      embers = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { t: U.t, px }, vertexShader: EMBER_VERT, fragmentShader: EMBER_FRAG, blending: THREE.AdditiveBlending, transparent: true, depthTest: false }));
      embers.position.z = 2; embers.frustumCulled = false; scene.add(embers); disp.push(g, embers.material as THREE.Material);
    }

    // tipografia e UI (camadas do pacote), entrando em sequência e com brilho em loop
    const seq: [string, string, number, number, number][] = [
      ["rotulo", "/hero/rotulo.png", .15, 0, 0], ["headline", "/hero/headline.png", .3, .1, 0], ["sub", "/hero/sub.png", .55, .3, 0],
      ["benef", "/hero/benef.png", .75, .5, 0], ["cta", "/hero/cta.png", .95, .2, 1], ["scroll", "/hero/scroll.png", 1.15, 0, 0],
      ["role", "/hero/role.png", 1.2, .6, 0], ["titulo", "/hero/titulo.png", 1.35, .85, 0], ["entrar", "/hero/entrar.png", .05, .4, 0],
    ];
    seq.forEach(([n, src, d, ph, red]) => {
      const mat = txtMat(src, ph, red);
      const it = add(n, 3, mat, { delay: d, rise: n === "entrar" ? 0 : 18, fy: n === "scroll" ? 7 : 1.4, sp: n === "scroll" ? 2.2 : .8, mat });
      if (n === "titulo" || n === "role") it.fy = 1;
    });

    // tamanho: escreve só quando muda (sem layout por frame)
    let cw = 0, ch = 0;
    const fit = () => {
      const r = el.getBoundingClientRect();
      const dpr = Math.min(devicePixelRatio || 1, leve() ? 1 : 1.75);
      const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
      if (w === cw && h === ch) return;
      cw = w; ch = h; renderer.setPixelRatio(1); renderer.setSize(w, h, false); px.value = w / W * 1.4;
    };
    fit();
    const ro = new ResizeObserver(fit); ro.observe(el);

    // paralaxe leve com o dedo/mouse
    let tx = 0, ty = 0, cx = 0, cy = 0;
    const mv = (e: PointerEvent) => { const r = el.getBoundingClientRect(); tx = ((e.clientX - r.left) / r.width - .5) * 2; ty = ((e.clientY - r.top) / r.height - .5) * 2; };
    el.addEventListener("pointermove", mv, { passive: true });

    let raf = 0, vis = true, last = 0;
    const io = new IntersectionObserver((es) => { vis = es[0]?.isIntersecting ?? true; }, { threshold: 0 }); io.observe(el);
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!vis || document.hidden) return;
      const lv = leve();
      if (lv && now - last < 33) return;
      last = now;
      const t = reduz ? 0 : (now - t0) / 1000;
      U.t.value = t;
      cx += (tx - cx) * .06; cy += (ty - cy) * .06;
      smoke.visible = !lv;
      const br = Math.sin(t * 1.1);
      op.position.set(W / 2 - cx * 2.5, H / 2 + br * 1.6 + cy * 2, -3);
      for (const it of items) {
        const k = it.mat ? Math.min(1, Math.max(0, (t - it.delay) / .9)) : 1;
        const e: number = 1 - Math.pow(1 - k, 3);
        if (it.mat) (it.mat.uniforms.a as { value: number }).value = reduz ? 1 : e;
        const z = it.z;
        it.m.position.x = it.x - cx * (3 + z) + Math.sin(t * it.sp + it.x) * it.fx;
        it.m.position.y = it.y - (1 - e) * it.rise + Math.sin(t * it.sp * 1.3 + it.y) * it.fy - cy * 2;
      }
      renderer.render(scene, cam);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); el.removeEventListener("pointermove", mv);
      disp.forEach((d) => d.dispose()); renderer.dispose();
    };
  }, []);

  const pct = (n: string) => { const [x, y, w, h] = P[n] as L; return { left: `${x / W * 100}%`, top: `${y / H * 100}%`, width: `${w / W * 100}%`, height: `${h / H * 100}%` }; };
  const entrar = loggedIn ? "/painel" : "/entrar";
  const comecar = loggedIn ? "/painel" : "/cadastro";
  return (
    <main className="ho">
      <div className="ho-wrap" ref={wrap}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={img} className="ho-img" src="/hero/bg.jpg" alt="" style={{ transition: "opacity .5s" }} />
        <canvas ref={cv} aria-hidden="true" />
        <div className="ho-sr">
          <h1>Seu futuro começa aqui.</h1>
          <p>Estude. Evolua. Conquiste. Mentor IA, estudo progressivo e preparação completa para os maiores concursos.</p>
        </div>
        <Link href={entrar} className="ho-a" style={pct("entrar")} aria-label={loggedIn ? "Ir para o painel" : "Entrar"} />
        <Link href={comecar} className="ho-a" style={pct("cta")} aria-label={loggedIn ? "Continuar estudando" : "Começar a estudar"} />
      </div>
    </main>
  );
}
