import { FUNDO_F, PLACA_F, TELA_V } from "./shaders";

/**
 * Cena da tela de entrada em WebGL2 puro (sem biblioteca, para o login continuar leve). Dois passos por quadro:
 *   A) grafite líquido em meia resolução  ->  B) placa de vidro do formulário refratando A.
 * Como o vidro é calculado aqui, a refração aparece igual em iPhone, Android e computador.
 * A placa segue o retângulo REAL do card em HTML; os campos continuam sendo HTML comum por cima.
 */
export type Liquido = {
  /** grupo 0 = e-mail, 1 = senha, 2 = entrar: solta uma onda no líquido a partir daquele campo. */
  sinal: (grupo: 0 | 1 | 2) => void;
  toque: (x: number, y: number) => void;
  ocupado: (sim: boolean) => void;
  redesenhar: () => void;
  parar: () => void;
};
type Alvos = { card: HTMLElement; campos: [HTMLElement, HTMLElement, HTMLElement] };

class Mola { // mola amortecida, passo fixo
  v = 0;
  constructor(public x: number, private k: number, private c: number) {}
  passo(alvo: number, dt: number) { for (let t = dt; t > 0; t -= 1 / 240) { const h = Math.min(t, 1 / 240); this.v += (this.k * (alvo - this.x) - this.c * this.v) * h; this.x += this.v * h; } return this.x; }
}

export async function iniciarLiquido(tela: HTMLCanvasElement, alvos: Alvos, quando: { pronto: () => void; falhou: () => void }): Promise<Liquido> {
  const gl = tela.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
  if (!gl) throw new Error("sem WebGL2");
  const calmo = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const lixo: Array<() => void> = [];
  const prog = (vs: string, fs: string) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) { const sh = gl.createShader(t)!; gl.shaderSource(sh, s); gl.compileShader(sh); gl.attachShader(p, sh); gl.deleteShader(sh); if (process.env.NODE_ENV !== "production" && !gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh)); }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "shader");
    const locs = new Map<string, WebGLUniformLocation | null>();
    lixo.push(() => gl.deleteProgram(p));
    return { usar: () => gl.useProgram(p), u: (n: string) => { if (!locs.has(n)) locs.set(n, gl.getUniformLocation(p, n)); return locs.get(n)!; } };
  };
  const P = { fundo: prog(TELA_V, FUNDO_F), placa: prog(TELA_V, PLACA_F) };
  const vTela = gl.createVertexArray();
  lixo.push(() => gl.deleteVertexArray(vTela));
  gl.bindVertexArray(vTela);

  // alvos de desenho
  const fbo = () => { const t = gl.createTexture(), f = gl.createFramebuffer(); lixo.push(() => { gl.deleteTexture(t); gl.deleteFramebuffer(f); }); return { t, f }; };
  const A = fbo();
  const leve = () => document.documentElement.hasAttribute("data-leve");
  let W = 1, H = 1, dpr = 1, teto = Math.min(window.devicePixelRatio || 1, window.innerWidth < 900 ? 1.75 : 2);
  if (leve()) teto = Math.min(teto, 1);
  const forca = process.env.NODE_ENV !== "production" ? (window as unknown as { __liquidoDpr?: number }).__liquidoDpr : undefined;
  if (forca) teto = forca;
  const MEIA = .6;
  let feito = false, wa = 1, ha = 1;
  const medir = () => {
    W = tela.clientWidth; H = tela.clientHeight; dpr = teto;
    const w = Math.max(1, Math.round(W * dpr)), h = Math.max(1, Math.round(H * dpr));
    if (feito && tela.width === w && tela.height === h) return;
    feito = true; tela.width = w; tela.height = h;
    wa = Math.max(1, Math.round(w * MEIA)); ha = Math.max(1, Math.round(h * MEIA));
    gl.bindTexture(gl.TEXTURE_2D, A.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, wa, ha, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, A.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, A.t, 0);
  };

  // estado
  const ondas = Array.from({ length: 6 }, () => [0, 0, -1] as number[]);
  let prox = 0;
  const onda = (x: number, y: number) => { ondas[prox] = [x, y, 0]; prox = (prox + 1) % 6; };
  const toque = [0, 0, -1];
  let ocup = false, ativ = 0, pausado = false, morto = false, raf = 0, ant = performance.now(), T = 6, nasc = calmo ? 1 : 0, tUlt = 0;
  const pont = { x: 0, y: 0 }, olho = { x: 0, y: 0 }, luz = { x: -.54, y: -.84 };
  const mx = new Mola(0, 70, 11), my = new Mola(0, 70, 11), mw = new Mola(0, 95, 11.5), mh = new Mola(0, 60, 9.5), mr = new Mola(1, 60, 11);
  let largou = calmo, k0 = 0;

  const quadro = (agora: number, umaVez = false) => {
    const dt = Math.min(.05, (agora - ant) / 1000); ant = agora; T += dt;
    const rc2 = alvos.card.getBoundingClientRect();
    nasc = calmo ? 1 : Math.min(1, nasc + dt / .9);
    const e = 1 - (1 - nasc) ** 3;
    ativ += ((ocup ? 1 : 0) - ativ) * Math.min(1, dt * 3);
    olho.x += (pont.x - olho.x) * Math.min(1, dt * 3.2); olho.y += (pont.y - olho.y) * Math.min(1, dt * 3.2);
    { const lx = -.54 + olho.x * .38, ly = -.84 + olho.y * .18, m = Math.hypot(lx, ly); luz.x = lx / m; luz.y = ly / m; }
    // a gota: sobe do líquido, abaixo do card, estica e assenta no lugar dele
    if (!largou && nasc > .3) { largou = true; onda(rc2.left + rc2.width / 2, rc2.bottom); }
    const ax = rc2.left + rc2.width / 2, ay = rc2.top + rc2.height / 2;
    if (calmo) { mx.x = ax; my.x = ay; mw.x = rc2.width / 2; mh.x = rc2.height / 2; mr.x = 0; }
    else if (!largou) { mx.x = ax; my.x = Math.min(rc2.bottom, H) - 30; mw.x = 6; mh.x = 6; mr.x = 1; }
    else {
      k0 += dt;
      if (k0 > 2.2 && Math.abs(mx.v) + Math.abs(my.v) + Math.abs(mw.v) + Math.abs(mh.v) < 6 && Math.abs(mx.x - ax) < 60) { mx.x = ax; my.x = ay; mw.x = rc2.width / 2; mh.x = rc2.height / 2; mr.x = 0; mx.v = my.v = mw.v = mh.v = 0; } // assentada: acompanha o card sem atraso
      else { mx.passo(ax, dt); my.passo(ay, dt); mw.passo(rc2.width / 2, dt); mh.passo(rc2.height / 2, dt); mr.passo(0, dt); }
    }
    const raioCard = parseFloat(getComputedStyle(alvos.card).borderTopLeftRadius) || 32;
    const hw = Math.max(mw.x, 1), hh = Math.max(mh.x, 1), redondo = Math.max(0, Math.min(1, mr.x)), raio = Math.min(raioCard + (Math.min(hw, hh) - raioCard) * redondo, hw, hh);
    const mole = Math.min(7, (Math.abs(mx.v) + Math.abs(mh.v)) * .012);

    for (const o of ondas) if (o[2]! >= 0) { o[2]! += dt; if (o[2]! > 4) o[2] = -1; }
    if (ocup && T - tUlt > .55) { tUlt = T; const b = alvos.campos[2].getBoundingClientRect(); onda(b.left + b.width / 2, b.top + b.height / 2); }
    if (toque[2]! >= 0) { toque[2]! += dt; if (toque[2]! > 1.6) toque[2] = -1; }

    // ---- desenho
    const w = tela.width, h = tela.height;
    const comum = (p: typeof P.fundo, d: number) => { p.usar(); gl.uniform2f(p.u("uRes"), W, H); gl.uniform1f(p.u("uDpr"), d); gl.uniform2f(p.u("uLuz"), luz.x, luz.y); gl.uniform1f(p.u("uT"), T); };
    gl.bindVertexArray(vTela);
    gl.viewport(0, 0, wa, ha); gl.bindFramebuffer(gl.FRAMEBUFFER, A.f);
    comum(P.fundo, ha / H); gl.uniform1f(P.fundo.u("uAtiv"), ativ); gl.uniform1f(P.fundo.u("uVida"), e); gl.uniform2f(P.fundo.u("uOlho"), calmo ? 0 : olho.x, calmo ? 0 : olho.y); gl.uniform3fv(P.fundo.u("uOndas"), ondas.flat());
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A.t); gl.generateMipmap(gl.TEXTURE_2D);
    gl.viewport(0, 0, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    comum(P.placa, dpr); const pl = P.placa;
    gl.uniform4f(pl.u("uCx"), mx.x, my.x, hw, hh); gl.uniform1f(pl.u("uRaio"), raio); gl.uniform1f(pl.u("uMole"), calmo ? 0 : mole);
    gl.uniform3f(pl.u("uToque"), toque[0]!, toque[1]!, toque[2]!); gl.uniform1f(pl.u("uVida"), largou ? 1 : 0); gl.uniform1f(pl.u("uFosco"), calmo ? 1 : Math.min(1, .15 + k0 / .8));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!umaVez) avaliar(agora);
  };

  // qualidade adaptativa: se o aparelho não acompanha, baixa a resolução da cena (nunca a do texto, que é HTML) e, no limite, a cadência
  let soma = 0, cont = 0, ultQ = 0, meio = false, alterna = false;
  const avaliar = (agora: number) => {
    const d = agora - ultQ; ultQ = agora; if (d > 250 || forca) return;
    soma += d; if (++cont < 45) return;
    const m = soma / cont; soma = cont = 0;
    if (m > (meio ? 42 : 21)) { if (teto > .8) { teto = Math.max(.75, teto * .78); medir(); } else meio = true; }
  };
  const laco = (agora: number) => { raf = 0; if (morto || pausado) return; alterna = !alterna; if (!meio || alterna) quadro(agora); raf = requestAnimationFrame(laco); };
  const pedir = () => { if (!raf && !morto && !pausado && !calmo) { ant = ultQ = performance.now(); raf = requestAnimationFrame(laco); } };
  const redesenhar = () => { if (calmo && !morto) { medir(); quadro(performance.now(), true); } };

  const ponteiro = (ev: PointerEvent) => { pont.x = ev.clientX / W * 2 - 1; pont.y = ev.clientY / H * 2 - 1; };
  const vis = () => { pausado = document.hidden; pedir(); };
  const ro = new ResizeObserver(() => { medir(); redesenhar(); });
  const perdeu = (ev: Event) => { ev.preventDefault(); morto = true; quando.falhou(); };
  ro.observe(tela); if (calmo) { ro.observe(alvos.card); if (alvos.card.previousElementSibling) ro.observe(alvos.card.previousElementSibling); /* o card também muda de lugar quando o vizinho cresce */ window.addEventListener("scroll", redesenhar, { passive: true }); }
  if (!calmo) window.addEventListener("pointermove", ponteiro, { passive: true });
  document.addEventListener("visibilitychange", vis); tela.addEventListener("webglcontextlost", perdeu);

  medir(); quadro(performance.now(), true); quando.pronto(); pedir();
  return {
    sinal: (g) => { if (calmo) return; const c = alvos.campos[g].getBoundingClientRect(); onda(c.left + c.width * (.15 + Math.random() * .7), c.top + c.height / 2); },
    toque: (x, y) => { if (!calmo) { toque[0] = x; toque[1] = y; toque[2] = 0; } },
    ocupado: (s) => { ocup = s; }, redesenhar,
    parar: () => {
      morto = true; cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener("scroll", redesenhar); window.removeEventListener("pointermove", ponteiro);
      document.removeEventListener("visibilitychange", vis); tela.removeEventListener("webglcontextlost", perdeu);
      lixo.forEach((f) => f());
    },
  };
}
