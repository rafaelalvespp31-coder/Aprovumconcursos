/** Shaders da tela de entrada (WebGL2). Todas as posições de tela estão em px de CSS, origem no canto superior esquerdo. */
const F = `#version 300 es
precision highp float;`;

export const TELA_V = `#version 300 es
void main(){ vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(p, 0., 1.); }`;

/**
 * Fundo: grafite líquido. Um relevo de dobras largas, iluminado como metal negro polido em estúdio, com luz vermelha correndo no
 * fundo dos vincos. Cada tecla solta uma onda que ergue o líquido e acende os vincos por onde passa. É suave por natureza, então é
 * desenhado em meia resolução.
 */
export const FUNDO_F = `${F}
uniform vec2 uRes; uniform float uDpr; uniform vec2 uLuz; uniform vec2 uOlho; uniform float uT; uniform float uAtiv; uniform vec3 uOndas[6]; uniform float uVida; uniform vec4 uCx; out vec4 o;
float gr(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056,.00583715)))); }
float relevo(vec2 p, out float vinco){
  vec2 w = p; float t = uT*.055*(1. + 0.*uAtiv);
  w += .85*sin(vec2(.9,1.15)*w.yx*1.05 + vec2(t*2., -t*1.6) + vec2(.4, 2.1));
  w += .48*sin(vec2(1.9,1.6)*w.yx + vec2(-t*2.6, t*2.2) + vec2(3.7, 1.2));
  w += .20*sin(vec2(3.1,3.6)*w.yx + vec2(t*3.1, t*2.4) + vec2(1.1, 5.));
  float f = w.x*1.05 + w.y*.72, s = sin(f*3.3), k = .5 - .5*s;
  vinco = pow(k, 34.);
  return .34*(1. - pow(k, 2.6)) + .075*sin(w.y*2.1 - w.x*.9) + .016*sin(f*9.9 + w.y*1.5);
}
void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y*uDpr - gl_FragCoord.y)/uDpr;
  float esc = max(min(uRes.x*.62, uRes.y*.86), 560.)*.42; vec2 p = (px - uRes*.5)/esc + uOlho*.05; p.x += .7;
  float onda = 0., brilho = 0.; vec2 dir = vec2(0.);
  for (int i = 0; i < 6; i++) { float t = uOndas[i].z; if (t < 0.) continue; vec2 d = px - uOndas[i].xy; float r = length(d), f = r - t*560., e = exp(-t*1.15); float g = exp(-pow(f/105., 2.))*e; onda += g; brilho += g + exp(-r*r/16000.)*exp(-t*3.5)*.8; dir += d/max(r, 1.)*(-f/105.)*g; }
  float v0, v1, v2; const float E = .012; float h = relevo(p, v0), hx = relevo(p + vec2(E,0.), v1), hy = relevo(p + vec2(0.,E), v2);
  vec3 n = normalize(vec3(-(hx - h)/E*.80, -(hy - h)/E*.80, 1.) + vec3(-dir*.42, 0.));
  vec3 r = reflect(vec3(0.,0.,-1.), n); r.y = -r.y; vec2 nl = vec2(n.x, n.y);
  // estúdio: faixa de luz larga, faixa fina e piso
  vec2 l = normalize(vec2(uLuz.x, uLuz.y)); float a = dot(nl, l), b = dot(nl, vec2(-l.y, l.x));
  float faixa = smoothstep(.30, .62, a)*smoothstep(.96, .70, a)*(.65 + .35*smoothstep(.7, -.2, abs(b)));
  float fina = exp(-pow((a - .80)/.05, 2.));
  vec3 c = mix(vec3(.012,.012,.015), vec3(.075,.077,.090), smoothstep(-.05, .42, h));
  c += vec3(.62,.64,.70)*faixa*.42 + vec3(1.)*fina*.34;
  c += vec3(.20,.21,.25)*pow(max(-a, 0.), 2.)*.62;
  // luz vermelha no fundo dos vincos: respira em repouso, corre com as ondas
  float corre = .5 + .5*sin(p.y*1.3 - p.x*.8 - uT*.38); corre = pow(corre, 2.2);
  float en = .16 + .62*corre + 1.5*uAtiv*(.5 + .5*sin(p.x*2.2 + p.y*3. - uT*4.6)) + 2.6*brilho;
  c += (vec3(1.,.012,.006)*v0*1.15 + vec3(1.,.20,.10)*pow(v0, 5.)*.42)*en;
  c += vec3(.62,.008,.004)*pow(v0, .16)*en*.10;
  c += vec3(.75,.02,.01)*onda*.055 + vec3(.5,.52,.58)*onda*.03;
  // profundidade: cantos caem para o preto
  vec2 q = px/uRes - .5; c *= 1. - .62*smoothstep(.22, .85, length(q*vec2(1.05,1.)));
  if (uRes.x > 899.) c *= 1. - .62*smoothstep(.62, 0., length(q*vec2(1.25, 1.5) - vec2(-.42, .60))); // chão calmo sob a frase
  c *= 1. - .70*smoothstep(1., .25, length((uRes.x > 899. ? q - vec2(-.363, -.385) : q - vec2(0., -.345))*(uRes.x > 899. ? vec2(6.8, 6.6) : vec2(2.5, 6.8)))); // e sob o logotipo
  c = 1. - exp(-c*1.55); c *= uVida; c += (gr(gl_FragCoord.xy) - .5)/200.;
  o = vec4(c, 1.);
}`;

/**
 * O card: uma gota que sobe do líquido e assenta como placa. Vidro calculado a partir da distância até a borda:
 * o anel refrata o que está atrás (dobras, vincos, ondas), o miolo é fosco para a leitura, e o toque faz ondular.
 */
export const PLACA_F = `${F}
uniform sampler2D uTex; uniform vec2 uRes; uniform float uDpr; uniform vec2 uLuz; uniform vec4 uCx; uniform float uRaio; uniform float uMole; uniform float uT; uniform vec3 uToque; uniform float uVida; uniform float uFosco; out vec4 o;
vec3 am(vec2 p, float l){ return textureLod(uTex, vec2(p.x/uRes.x, 1. - p.y/uRes.y), l + log2(max(uDpr*.6, .5))).rgb; }
vec3 fosco(vec2 p, float l){ float e = exp2(l)*.8; return (am(p, l)*2. + am(p + vec2(e, e*.4), l) + am(p + vec2(-e, -e*.4), l) + am(p + vec2(-e*.4, e), l) + am(p + vec2(e*.4, -e), l))/6.; }
float cx(vec2 p){ vec2 q = abs(p - uCx.xy) - uCx.zw + uRaio; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - uRaio; }
float D(vec2 p){
  vec2 v = p - uCx.xy; float a = atan(v.y, v.x);
  float d = cx(p) + uMole*(sin(a*3. + uT*7.)*.6 + sin(a*5. - uT*5.)*.4);
  return d;
}
void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y*uDpr - gl_FragCoord.y)/uDpr; vec3 c = am(p, 0.);
  float d = D(p);
  if (d < 90. && uVida > 0.) {
    vec2 g = normalize(vec2(D(p + vec2(1.,0.)) - D(p - vec2(1.,0.)), D(p + vec2(0.,1.)) - D(p - vec2(0.,1.))) + 1e-5);
    float ds = D(p - vec2(0., 20.));
    c *= 1. - uVida*(.62*exp(-max(ds, 0.)/30.) + .25*exp(-max(d, 0.)/6.))*step(0., d);
    c += uVida*vec3(1.)*.07*exp(-max(d, 0.)/16.)*max(dot(g, -uLuz), 0.)*step(0., d);
    float m = smoothstep(.7, -.7, d)*uVida;
    if (m > 0.) {
      float bez = min(30., min(uCx.z, uCx.w)*.8), t = clamp(-d/bez, 0., 1.), k = pow(1. - t, 2.6);
      vec2 off = -g*k*bez*1.7;
      vec2 tq = p - uToque.xy; float rt = length(tq), on = uToque.z < 0. ? 0. : sin((rt - uToque.z*420.)*.052)*exp(-pow((rt - uToque.z*420.)/70., 2.))*exp(-uToque.z*2.6);
      off += tq/max(rt, 1.)*on*26.;
      float mi = smoothstep(.15, 1., t)*uFosco, l = mix(.0, 3.6, mi);
      vec3 v; v.r = fosco(p + off*1.09, l).r; v.g = fosco(p + off, l).g; v.b = fosco(p + off*.91, l).b;
      float y = dot(v, vec3(.3,.6,.1)); v = mix(vec3(y), v, 1.25);
      v = mix(v*1.25 + .02, v/(1. + v*1.5)*.92 + vec3(.052,.053,.060), mi); // miolo: vidro fumê, escuro o bastante para o texto branco
      v += .045*smoothstep(uCx.w, -uCx.w, p.y - uCx.y)*(1. - k);
      float lz = dot(g, uLuz);
      float ar = exp(-pow((d + 1.3)/1.05, 2.));
      v += ar*(.88*pow(max(lz, 0.), 1.6) + .46*pow(max(-lz, 0.), 2.6) + .13);
      v += .20*exp(-pow((d + 9.)/5., 2.))*pow(max(lz, 0.), 2.);
      v *= 1. - .17*exp(-pow((d + 5.)/4.5, 2.))*pow(max(-lz, 0.), 1.2) - .05*k;
      v += on*.07;
      c = mix(c, v, m);
    }
  }
  o = vec4(c, 1.);
}`;
