import * as THREE from "three";
import type { Molde } from "./molde";

/**
 * Números de vidro maciço com laca líquida dentro. O volume sai do molde (campo de distância extrudado, quinas largas) e é percorrido raio a
 * raio: reflexo de estúdio na face, refração para dentro, o líquido com a sua superfície, a espessura escurecendo a cor e a saída pelo fundo.
 * Na troca, um molde se funde no outro enquanto o conjunto gira. As chaves são lentes calculadas sobre a cena pronta. Só desenha quando algo se mexe.
 */
export interface Peca { x: number; y: number; w: number; h: number; /** 0 vidro claro, 1 vidro vermelho */ tom: number }
export interface Cena { medir: (w: number, h: number) => void; moldar: (m: Molde, lado: number, direto?: boolean) => void; vidros: (ps: Peca[]) => void; dedo: (x: number, y: number, dentro: boolean) => void; rolar: (p: number) => void; tema: (escuro: boolean) => void; ver: (sim: boolean) => void; fim: () => void }
const MAX = 5, DUR = 1.05;
const V = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const F_CENA = `
precision highp float; precision highp sampler2D; varying vec2 vUv; uniform sampler2D uA, uB; uniform vec2 uTam, uLuz; uniform float uP, uYaw, uPitch, uInc, uOnda, uT, uEscuro, uLado, uMeio; uniform vec2 uCA, uCB; // corte e largura da barra, no molde de antes e no de agora
const float HZ = 25., RN = 17.; // meia espessura e raio das quinas
// barra fina é uma vareta: menos funda, quina menor e parede interna mais fina
vec3 corpoDe(float y, vec2 k){ return y < k.x ? vec3(HZ, RN, 4.2) : vec3(min(HZ, k.y*.62), min(14., k.y*.44), min(4.2, k.y*.13)); }
float sua(float x){ return x*x*x*(x*(x*6. - 15.) + 10.); }
float fase(float x){ return sua(clamp(uP*1.5 - (uLado > 0. ? x : uTam.x - x)/uTam.x*.5, 0., 1.)); }
vec3 corpo(vec2 p){ return mix(corpoDe(p.y, uCA), corpoDe(p.y, uCB), fase(p.x)); }
vec4 mold(vec2 p){ vec2 u = clamp(p/uTam, .001, .999); float s = fase(p.x); vec4 b = texture2D(uB, u); if (s > .9995) return b; vec4 a = texture2D(uA, u); vec4 m = mix(a, b, s); m.x -= sin(s*3.14159)*6.5; return m; }
float vol(vec3 p, float enc){ float d = mold(p.xy).x; vec2 b = corpo(p.xy).xy, q = vec2(d + b.y, abs(p.z) - b.x + b.y) + enc; return min(max(q.x, q.y), 0.) + length(max(q, 0.)) - b.y; }
vec3 nor(vec3 p, float enc){ vec2 e = vec2(min(1.5, corpo(p.xy).y*.16), 0.); return normalize(vec3(vol(p + e.xyy, enc) - vol(p - e.xyy, enc), vol(p + e.yxy, enc) - vol(p - e.yxy, enc), vol(p + e.yyx, enc) - vol(p - e.yyx, enc))); }
// altura do líquido no ponto: plano que se inclina em torno do centro da peça, mais a onda da troca
float tona(vec3 p, vec4 m){ float dx = p.x - m.z; return m.y + dx*uInc + sin(dx*.055 + uT*7.)*uOnda*3.4 + p.z*uInc*.3; }
// estúdio: teto de luz largo, faixa estreita à direita, chão e recortes escuros (são eles que desenham o contorno do vidro)
vec3 estudio(vec3 r){
  float jan = smoothstep(-.34, -.62, r.y)*smoothstep(.98, .60, abs(r.x + .10 - uLuz.x*.35)), fx = smoothstep(.045, .0, abs(r.x - .70 + uLuz.x*.2) - .055)*smoothstep(.75, .3, abs(r.y)), lat = smoothstep(.62, .80, -r.x)*smoothstep(.8, .3, abs(r.y));
  vec3 b = mix(mix(vec3(.80,.80,.82), vec3(.30,.30,.33), smoothstep(-.2, .75, r.y)), mix(vec3(.10,.10,.115), vec3(.02), smoothstep(-.3, .6, r.y)), uEscuro);
  b = mix(b, vec3(.07,.07,.08), smoothstep(.72, .93, abs(r.x))*(1. - fx)*.8); return b + vec3(1.)*(jan*mix(.62, .80, uEscuro) + fx*.75 + lat*.35);
}
// impresso na parede, bem leve: o cartão-resposta. É o que o vidro dobra e aumenta, e o que faz ele parecer vidro
float gabarito(vec2 p){
  float c = 27., bl = c*6.; vec2 q = vec2(p.x - uTam.x*.5 + bl*.5, p.y - 12.); float b = mod(q.x, bl), i = floor(b/c); float f = fract(b/c); vec2 l = vec2((f - .5)*c, (fract(q.y/c) - .5)*c); float r = length(l), a = 0.;
  if (i > .5) a = 1. - smoothstep(.55, 1.35, abs(r - 8.6)); else a = (1. - smoothstep(.6, 1.4, abs(l.y)))*(1. - smoothstep(5., 6., abs(l.x))); return a;
}
vec3 parede(vec2 p){ // fundo de porcelana com a sombra macia das peças e a cor que atravessa o líquido
  vec2 u = p/uTam; float luz = exp(-dot((u - vec2(.42, .36))*vec2(1.0, 1.15), (u - vec2(.42, .36))*vec2(1.0, 1.15))*2.6); vec3 piso = mix(vec3(.914,.914,.925), vec3(.043,.043,.051), uEscuro);
  float borda = smoothstep(0., .10, u.y)*smoothstep(1., .84, u.y)*smoothstep(0., .08, u.x)*smoothstep(1., .92, u.x); vec3 c = piso + mix(vec3(.060), vec3(.055,.052,.058), uEscuro)*luz*borda;
  c = mix(c, mix(vec3(.60,.60,.645), vec3(.36,.36,.41), uEscuro), gabarito(p)*borda*mix(.20, .26, uEscuro));
  vec4 a = mold(p - vec2(9., 20.)), k = mold(p - vec2(3., 6.)); float uCorte = uCB.x, baixo = smoothstep(uCorte - 16., uCorte + 16., p.y - 20.), s = 1. - smoothstep(-16., mix(30., 15., baixo), a.x), perto = 1. - smoothstep(-6., 11., k.x), cheio = smoothstep(-14., 14., p.y - 20. - a.y)*a.w*mix(smoothstep(2., 34., uCorte - p.y + 20.), smoothstep(0., 14., p.y - 20. - uCorte), baixo);
  c *= 1. - (s*.20 + perto*.14)*mix(1., 1.6, uEscuro); return mix(c, c*vec3(1.04,.42,.40) + vec3(.10,.0,.0)*uEscuro, s*cheio*.62);
}
// o que se vê através do vidro: o mesmo fundo, quase sem a sombra da própria peça
vec3 claro(vec2 p){ vec3 piso = mix(vec3(.945,.948,.957), vec3(.085,.085,.098), uEscuro); return mix(piso, parede(p), .66) - gabarito(p)*mix(.055, -.05, uEscuro); }
void main(){
  vec2 p = vec2(vUv.x, 1. - vUv.y)*uTam; float D = max(820., uTam.x*1.5); vec3 cen = vec3(uTam.x*.5, uMeio, 0.);
  vec3 ro = vec3(uTam.x*.5, uMeio, D), rd = normalize(vec3(p, 0.) - ro); ro -= cen;
  float cy = cos(uYaw), sy = sin(uYaw), cx = cos(uPitch), sx = sin(uPitch); mat3 ry = mat3(cy,0.,sy, 0.,1.,0., -sy,0.,cy), rx = mat3(1.,0.,0., 0.,cx,-sx, 0.,sx,cx), m = rx*ry; ro = m*ro + cen; rd = m*rd;
  vec3 col = parede(p); float t = (HZ + 1. - ro.z)/rd.z, fim = (-HZ - 1. - ro.z)/rd.z, d = 0.; bool hit = false; vec3 q = ro;
  for (int i = 0; i < 44; i++) { q = ro + rd*t; d = vol(q, 0.); if (d < .12) { hit = true; break; } t += max(d*.86, .12); if (t > fim) break; }
  if (hit) {
    vec3 n = nor(q, 0.); float ndv = max(dot(-rd, n), 0.), fr = .045 + .955*pow(1. - ndv, 5.); vec3 refl = estudio(reflect(rd, n));
    // dentro: o raio dobra e procura o líquido, que ocupa o oco até a parede interna
    vec3 ri = refract(rd, n, 1./1.46); vec3 s = q + ri*.6; float w = corpo(q.xy).z, andou = 0.; bool liq = false, topo = false; float foco = 1.; vec4 md = mold(q.xy);
    for (int i = 0; i < 30; i++) { md = mold(s.xy); float di = vol(s, w), dl = tona(s, md) - s.y, g = max(di, dl); if (g < .15) { liq = true; topo = dl > di; foco = md.w; break; } if (vol(s, 0.) > .4) break; float a = max(g*.8, w*.17); s += ri*a; andou += a; }
    vec3 vidro;
    if (liq) {
      vec3 nl = topo ? normalize(vec3(uInc + cos((s.x - md.z)*.055 + uT*7.)*uOnda*.19, -1., uInc*.3)) : nor(s, w); if (dot(nl, ri) > 0.) nl = -nl;
      // espessura que a luz atravessa no líquido: fina acende, funda fecha
      vec3 z = s; float esp = 0.; for (int i = 0; i < 9; i++) { z += ri*5.; if (vol(z, w) < 0. && z.y > tona(z, mold(z.xy))) esp += 5.; else break; }
      float dif = max(dot(nl, normalize(vec3(-.35, -.72, .6))), 0.), beira = 1. - max(dot(-ri, nl), 0.); vec3 raso = vec3(.98,.105,.055), fundo = vec3(.60,.010,.008);
      vec3 cl = mix(raso, fundo, 1. - exp(-esp/17.))*(.70 + .46*dif); cl += vec3(.30,.03,.01)*smoothstep(.45, 1., beira)*(topo ? 0. : 1.); if (topo) cl = mix(vec3(.93,.13,.085), vec3(.74,.03,.02), smoothstep(-20., 20., s.z))*1.04;
      float yy = clamp((s.y - tona(s, mold(s.xy)))/150., 0., 1.); cl *= mix(1.08, .74, yy); cl += estudio(reflect(ri, nl))*(topo ? .10 : .055);
      // fora de foco o vidro guarda laca preta; só o escolhido fica vermelho
      float lu = dif*.10 + (topo ? .13 : 0.) + .05*smoothstep(.45, 1., beira); vec3 pr = mix(vec3(.045,.045,.053) + lu, vec3(.30,.30,.335) + lu*1.6, uEscuro) + estudio(reflect(ri, nl))*.09; vidro = mix(pr, cl, foco);
    } else {
      // sai pelo fundo: o que está atrás chega deslocado, e perto da quina o vidro fecha
      vec3 z = s; for (int i = 0; i < 10; i++) { float g = -vol(z, 0.); if (g < .3) break; z += ri*max(g*.9, 1.); } vec3 ne = nor(z, 0.); vec2 dv = (z.xy - q.xy)*.8 + ne.xy*30.*(1. - abs(ne.z)); vec2 base = p + dv*1.5 + ri.xy*34. + n.xy*-16.;
      vidro = vec3(claro(base + dv*.05).r, claro(base).g, claro(base - dv*.05).b); float quina = 1. - abs(ne.z); vidro *= mix(vec3(.955,.965,.97), vec3(1.15), uEscuro); vidro = mix(vidro, estudio(refract(ri, -ne, 1.2) + vec3(0.,0.,.001)), quina*mix(.42, .5, uEscuro)); vidro *= 1. - quina*quina*mix(.30, .1, uEscuro); vidro += uEscuro*.045;
    }
    // o contorno do cristal: onde a face vira de lado ele reflete o escuro do estúdio
    float quina = 1. - abs(n.z); if (!liq) vidro = mix(vidro, mix(vec3(.36,.37,.41), vec3(.62,.62,.68), uEscuro), smoothstep(.50, .96, 1. - ndv)*.55); vec3 h = normalize(normalize(vec3(-.38 + uLuz.x*.3, -.80, .62)) - rd); float esp = pow(max(dot(n, h), 0.), 190.)*.75;
    col = mix(vidro, refl, clamp(fr + quina*.16, 0., .82)) + esp;
  }
  float g = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715)))); gl_FragColor = vec4(col + (g - .5)/200., 1.);
}`;
const F_TELA = `
precision highp float; varying vec2 vUv; uniform sampler2D uCena; uniform vec2 uTam, uLuz, uPx; uniform vec4 uPc[${MAX}]; uniform float uTom[${MAX}]; uniform float uEscuro;
float sd(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
vec3 ler(vec2 px, float l){ return textureLod(uCena, clamp(vec2(px.x, uTam.y - px.y)/uTam, .002, .998), l).rgb; }
float lum(vec3 c){ return dot(c, vec3(.3,.6,.1)); }
void main(){
  vec2 p = vec2(vUv.x, 1. - vUv.y)*uTam; vec3 c = textureLod(uCena, vUv, 0.).rgb;
  { // suaviza os contornos (a cena é traçada com um raio por ponto)
    vec3 a = textureLod(uCena, vUv + vec2(-.5,-.5)*uPx, 0.).rgb, b = textureLod(uCena, vUv + vec2(.5,-.5)*uPx, 0.).rgb, d = textureLod(uCena, vUv + vec2(-.5,.5)*uPx, 0.).rgb, e = textureLod(uCena, vUv + vec2(.5,.5)*uPx, 0.).rgb; float la = lum(a), lb = lum(b), ld = lum(d), le = lum(e), mn = min(min(la, lb), min(ld, le)), mx = max(max(la, lb), max(ld, le));
    if (mx - mn > .035) { vec2 dir = vec2(-((la + lb) - (ld + le)), (la + ld) - (lb + le)); float r = 1./(min(abs(dir.x), abs(dir.y)) + max((la + lb + ld + le)*.03125, .0078)); dir = clamp(dir*r, -8., 8.)*uPx; vec3 A = .5*(textureLod(uCena, vUv - dir*.1667, 0.).rgb + textureLod(uCena, vUv + dir*.1667, 0.).rgb), B = A*.5 + .25*(textureLod(uCena, vUv - dir*.5, 0.).rgb + textureLod(uCena, vUv + dir*.5, 0.).rgb); float lB = lum(B); c = lB < mn || lB > mx ? A : B; }
  }
  for (int i = 0; i < ${MAX}; i++) {
    vec4 k = uPc[i]; if (k.z < 2.) continue; vec2 h = k.zw*.5, m = k.xy + h; float r = min(h.x, h.y), d = sd(p - m, h, r), tom = uTom[i];
    float som = exp(-max(sd(p - m - vec2(0., 7.), h - 2., r - 2.), 0.)/10.); c *= 1. - som*step(0., d)*(1. - tom)*mix(.19, .5, uEscuro);
    if (d < 1.) {
      vec2 g = vec2(sd(p + vec2(.5,0.) - m, h, r) - sd(p - vec2(.5,0.) - m, h, r), sd(p + vec2(0.,.5) - m, h, r) - sd(p - vec2(0.,.5) - m, h, r)); g = normalize(g + 1e-5);
      float bz = mix(17., 13., tom), t = clamp(-d/bz, 0., 1.), cur = 1. - sqrt(1. - (1. - t)*(1. - t)); vec2 dv = -g*cur*mix(34., 24., tom) + (m - p)*.05;
      vec3 v = vec3(ler(p + dv*1.12, 1.2).r, ler(p + dv, 1.2).g, ler(p + dv*.88, 1.2).b); v = mix(v, (ler(p + dv + vec2(4.,3.), 3.) + ler(p + dv - vec2(4.,3.), 3.))*.5, .5);
      vec3 vc = mix(mix(v, vec3(1.), .40), mix(v*1.1, vec3(.21,.21,.235), .66), uEscuro), vv = mix(v*vec3(.86,.03,.015), vec3(.80,.028,.012), .78); vec3 o = mix(vc, vv, tom);
      float alto = dot(g, normalize(vec2(-.45 - uLuz.x*.4, -.9))), fio = exp(-pow((d + 1.3)/1.05, 2.));
      o += fio*(pow(max(alto, 0.), 1.6)*mix(.75, .55, tom) + pow(max(-alto, 0.), 2.4)*.34)*mix(1., .55, uEscuro*(1. - tom)); o -= (1. - t)*(1. - t)*max(-alto, 0.)*mix(.15, .20, tom);
      o += smoothstep(.1, .9, (m.y - p.y)/h.y)*exp(-pow((d + 8.)/5., 2.))*mix(.10, .13, tom); c = mix(c, o, smoothstep(.6, -.6, d));
    }
  }
  gl_FragColor = vec4(c, 1.);
}`;

export function criarCena(canvas: HTMLCanvasElement, o: { calmo: boolean; nivel: string; meio: () => number; aoPintar: () => void }): Cena | null {
  let rd: THREE.WebGLRenderer; try { rd = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" }); } catch { return null; }
  if (!rd.extensions.has("OES_texture_float_linear")) { rd.dispose(); return null; }
  const camera = new THREE.Camera(), quad = new THREE.PlaneGeometry(2, 2), nada = new THREE.DataTexture(new Float32Array([99, 0, 0, 1]), 1, 1, THREE.RGBAFormat, THREE.FloatType); nada.needsUpdate = true;
  const alvo = new THREE.WebGLRenderTarget(4, 4, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }), pc = Array.from({ length: MAX }, () => new THREE.Vector4()), tons = new Array<number>(MAX).fill(0);
  const uTam = { value: new THREE.Vector2(1, 1) }, uLuz = { value: new THREE.Vector2() }, uEscuro = { value: 0 };
  const u = { uA: { value: nada as THREE.Texture }, uB: { value: nada as THREE.Texture }, uTam, uLuz, uEscuro, uP: { value: 1 }, uYaw: { value: 0 }, uPitch: { value: 0.25 }, uInc: { value: 0 }, uOnda: { value: 0 }, uT: { value: 0 }, uLado: { value: 1 }, uMeio: { value: 200 }, uCA: { value: new THREE.Vector2(9999, 40) }, uCB: { value: new THREE.Vector2(9999, 40) } }, uPx = { value: new THREE.Vector2() };
  const mC = new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: F_CENA, uniforms: u, depthTest: false, depthWrite: false }), mT = new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: F_TELA, uniforms: { uCena: { value: alvo.texture }, uTam, uLuz, uPx, uPc: { value: pc }, uTom: { value: tons }, uEscuro }, depthTest: false, depthWrite: false });
  const c1 = new THREE.Scene(), c2 = new THREE.Scene(), a1 = new THREE.Mesh(quad, mC), a2 = new THREE.Mesh(quad, mT); a1.frustumCulled = a2.frustumCulled = false; c1.add(a1); c2.add(a2);
  const zero = performance.now(); let W = 0, H = 0, raf = 0, vivo = true, visivel = true, antes = 0, t0 = -9, giro = 0, vInc = 0, inc = 0, onda = 0, lx = 0, ly = 0, esc = 0, rol = 0, rolT = 0, yaw = 0, vYaw = 0, sujo = false, cenaSuja = true, ux = 0, S = 1, lento = 0, conta = 0;
  const escalar = (s: number) => { S = s; alvo.setSize(Math.round(W * s), Math.round(H * s)); uPx.value.set(1 / alvo.width, 1 / alvo.height); cenaSuja = true; };
  const quadro = () => {
    raf = 0; if (!vivo || !visivel || !W) return; const t = (performance.now() - zero) / 1000, bruto = t - antes, dt = Math.min(0.034, Math.max(0.001, bruto)); antes = t;
    // aparelho que não acompanha: menos raios por ponto, mesma animação
    if (bruto < 0.2) { lento += bruto; if (++conta === 14) { if (lento / 14 > 0.025 && S > 0.9) escalar(Math.max(0.9, S * 0.8)); lento = conta = 0; } } const k = 1 - Math.exp(-dt * 9), L = uLuz.value;
    L.x += (lx - L.x) * k; L.y += (ly - L.y) * k; uEscuro.value += (esc - uEscuro.value) * (o.calmo ? 1 : k); rol += (rolT - rol) * k; const p = Math.min(1, (t - t0) / DUR); u.uP.value = p; u.uT.value = t;
    // giro do conjunto: mola que recebe o tranco da troca e acompanha o dedo; o líquido reage à aceleração do vidro
    const yt = L.x * 0.34, ay = (yt - yaw) * 46 - vYaw * 7.4; vYaw += ay * dt; yaw += vYaw * dt; const ai = -inc * 74 - vInc * 2.7 - ay * 0.34 + (L.x - ux) / dt * 0.12; ux = L.x; vInc += ai * dt; inc = Math.max(-0.42, Math.min(0.42, inc + vInc * dt)); onda *= Math.exp(-dt * 1.9);
    u.uYaw.value = o.calmo ? 0 : yaw; u.uPitch.value = 0.25 + (o.calmo ? 0 : -L.y * 0.1 + rol * 0.5); u.uInc.value = o.calmo ? 0 : inc; u.uOnda.value = o.calmo ? 0 : onda;
    const viva = p < 1 || Math.abs(vYaw) + Math.abs(yt - yaw) > 0.004 || Math.abs(vInc) + Math.abs(inc) > 0.006 || onda > 0.02 || Math.abs(lx - L.x) + Math.abs(ly - L.y) > 0.003 || Math.abs(esc - uEscuro.value) > 0.003 || Math.abs(rolT - rol) > 0.002;
    if (viva || cenaSuja) { rd.setRenderTarget(alvo); rd.render(c1, camera); rd.setRenderTarget(null); cenaSuja = viva; } rd.render(c2, camera); if (!sujo && u.uB.value !== nada) { sujo = true; o.aoPintar(); } if (viva) raf = requestAnimationFrame(quadro);
  };
  const pedir = () => { if (!raf && vivo && visivel) { antes = (performance.now() - zero) / 1000 - 0.016; raf = requestAnimationFrame(quadro); } };
  const perdeu = (e: Event) => e.preventDefault(), voltou = () => { cenaSuja = true; pedir(); }; canvas.addEventListener("webglcontextlost", perdeu); canvas.addEventListener("webglcontextrestored", voltou);
  return {
    medir(w, h) { const s = Math.min(devicePixelRatio || 1, o.nivel === "cinematico" ? 2 : o.nivel === "performance" ? 1.25 : 1.6, Math.sqrt(1.15e6 / (w * h))); W = w; H = h; rd.setPixelRatio(Math.min(2, devicePixelRatio || 1)); rd.setSize(w, h, false); escalar(S > 1 || !sujo ? s : S); uTam.value.set(w, h); u.uMeio.value = o.meio(); cenaSuja = true; pedir(); },
    moldar(m, lado, direto = false) {
      const tx = new THREE.DataTexture(m.dados, m.w, m.h, THREE.RGBAFormat, THREE.FloatType); tx.minFilter = tx.magFilter = THREE.LinearFilter; tx.needsUpdate = true; if (u.uA.value !== nada) u.uA.value.dispose(); u.uA.value = u.uB.value === nada || direto || o.calmo ? tx : u.uB.value; if (u.uA.value === tx && u.uB.value !== nada) u.uB.value.dispose(); u.uB.value = tx; u.uLado.value = lado; u.uCA.value.copy(u.uCB.value); u.uCB.value.set(m.barras ? m.corte : 9999, m.barras?.largura ?? 40);
      t0 = direto || o.calmo ? -9 : (performance.now() - zero) / 1000; if (!direto) { giro = lado * 2.6; vYaw += giro; onda = 1; } cenaSuja = true; pedir();
    },
    vidros(ps) { for (let i = 0; i < MAX; i++) { const p = ps[i]; if (p) { pc[i]!.set(p.x, p.y, p.w, p.h); tons[i] = p.tom; } else pc[i]!.set(0, 0, 0, 0); } pedir(); },
    dedo(x, y, dentro) { if (o.calmo) return; lx = dentro ? (x / W) * 2 - 1 : 0; ly = dentro ? 1 - (y / H) * 2 : 0; pedir(); },
    rolar(p) { if (o.calmo) return; rolT = p; pedir(); },
    tema(e) { esc = e ? 1 : 0; if (!sujo) uEscuro.value = esc; cenaSuja = true; pedir(); },
    ver(s) { visivel = s; if (s) pedir(); else { cancelAnimationFrame(raf); raf = 0; } },
    fim() { vivo = false; cancelAnimationFrame(raf); canvas.removeEventListener("webglcontextlost", perdeu); canvas.removeEventListener("webglcontextrestored", voltou); u.uA.value.dispose(); u.uB.value.dispose(); nada.dispose(); quad.dispose(); mC.dispose(); mT.dispose(); alvo.dispose(); rd.dispose(); rd.forceContextLoss(); },
  };
}
