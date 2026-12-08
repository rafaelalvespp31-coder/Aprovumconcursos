"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import * as THREE from "three";
import "./hero-operador.css";

/** Arte do mock (852x1586). Só o fogo dos olhos anima, em three.js; o resto é a arte original parada. */
const W = 852;
const H = 1586;
const OLHOS: [number, number][] = [[636, 358], [742, 400]];
const BRASA: [number, number, number, number] = [510, 345, 310, 140];

const VERT = "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
const NOISE = `float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}`;
const FIRE_FRAG = `${NOISE}uniform sampler2D map;uniform float t;varying vec2 vUv;
void main(){float rise=1.-vUv.y;
vec2 q=vUv*vec2(9.,6.)+vec2(0.,-t*2.4);
float w=n(q)-.5;float w2=n(q*2.3+7.+vec2(t,0.))-.5;
vec2 uv=vUv+vec2(w*.05+w2*.02,(w+w2)*.045*rise);
vec4 c=texture2D(map,uv);
float fl=.78+.42*n(vec2(t*3.1,3.))+.18*sin(t*9.+vUv.x*6.);
vec3 col=c.rgb*c.a*fl*1.25;col+=vec3(1.,.35,.05)*c.a*pow(max(fl-.8,0.),1.5)*.6;
gl_FragColor=vec4(col,max(col.r,max(col.g,col.b)));}`;
const GLOW_FRAG = `varying vec2 vUv;uniform float t;uniform float ph;
void main(){float d=length(vUv-.5)*2.;float g=pow(max(1.-d,0.),2.2);
float p=.7+.3*sin(t*2.6+ph)+.15*sin(t*7.1+ph*2.);
vec3 c=vec3(1.,.25,.04)*g*.55*p;gl_FragColor=vec4(c,max(c.r,max(c.g,c.b)));}`;

export function HeroOperador() {
  const wrap = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = wrap.current, canvas = cv.current;
    if (!el || !canvas) return;
    const reduz = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: "low-power" });
    } catch { return; }
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    const scene = new THREE.Scene();
    const cam = new THREE.OrthographicCamera(0, W, H, 0, -10, 10);
    const disp: { dispose: () => void }[] = [];
    const t = new THREE.TextureLoader().load("/hero/brasa.png");
    t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; disp.push(t);
    const U = { t: { value: 0 } };
    const mk = (w: number, h: number, x: number, y: number, mat: THREE.ShaderMaterial) => {
      const g = new THREE.PlaneGeometry(w, h); const m = new THREE.Mesh(g, mat);
      m.position.set(x, y, 0); scene.add(m); disp.push(g, mat);
    };
    const [bx, by, bw, bh] = BRASA;
    mk(bw, bh, bx + bw / 2, H - (by + bh / 2), new THREE.ShaderMaterial({ uniforms: { map: { value: t }, t: U.t }, vertexShader: VERT, fragmentShader: FIRE_FRAG, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, transparent: true, depthTest: false }));
    OLHOS.forEach(([x, y], i) => {
      const s = i ? 70 : 110;
      mk(s * 2, s * 2, x, H - y, new THREE.ShaderMaterial({ uniforms: { t: U.t, ph: { value: i * 1.9 } }, vertexShader: VERT, fragmentShader: GLOW_FRAG, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, transparent: true, depthTest: false }));
    });

    let cw = 0, ch = 0;
    const fit = () => {
      const r = el.getBoundingClientRect();
      const dpr = Math.min(devicePixelRatio || 1, document.documentElement.hasAttribute("data-leve") ? 1 : 1.75);
      const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
      if (w === cw && h === ch) return;
      cw = w; ch = h; renderer.setPixelRatio(1); renderer.setSize(w, h, false);
    };
    fit();
    const ro = new ResizeObserver(fit); ro.observe(el);
    let raf = 0, vis = true, last = 0;
    const t0 = performance.now();
    const io = new IntersectionObserver((es) => { vis = es[0]?.isIntersecting ?? true; }, { threshold: 0 }); io.observe(el);
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!vis || document.hidden) return;
      if (document.documentElement.hasAttribute("data-leve") && now - last < 33) return;
      last = now;
      U.t.value = reduz ? 0 : (now - t0) / 1000;
      renderer.render(scene, cam);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); disp.forEach((d) => d.dispose()); renderer.dispose(); };
  }, []);

  return (
    <main className="ho">
      <div className="ho-wrap" ref={wrap}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="ho-img" src="/hero/original.jpg" alt="Seu futuro começa aqui. Estude. Evolua. Conquiste." />
        <canvas ref={cv} aria-hidden="true" />
        <Link href="/concursos" className="ho-a" style={{ left: `${35 / W * 100}%`, top: `${1090 / H * 100}%`, width: `${385 / W * 100}%`, height: `${120 / H * 100}%` }} aria-label="Começar a estudar" />
      </div>
    </main>
  );
}
