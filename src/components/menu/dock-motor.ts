import { ligarTom } from "@/components/vidro/tom";
import { abreAoSoltar, BARRA, barraEm, CARD_BASE, cardEm, coberta, discoEm, ESFERA, opcaoEm, opcaoPerto, sugada, type Caixa } from "./dock-formas";
import { criarDockGl, FB, FT, FX, type DockGl } from "./dock-gl";
import { dobrar } from "./dock-lente";
import { lerPonte, ouvirPonte } from "./ponte";

/** Uma mola: posição, velocidade, alvo, rigidez e amortecimento. */
class Mola { v = 0; constructor(public x: number, public a: number, private k = 300, private c = 25) {} anda(dt: number) { for (let i = 0; i < 2; i++) { const h = dt / 2; this.v += ((this.a - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } } para() { this.x = this.a; this.v = 0; } quieta(e = 0.002) { return Math.abs(this.a - this.x) < e && Math.abs(this.v) < e * 20; } }
export interface Motor { aba: (k: string | null) => void; abrir: (sim: boolean) => void; medir: () => void; fim: () => void }
export interface Ouvintes { escolher: (k: string) => void; abrir: (sim: boolean) => void; /** opção do leque sob o dedo ou em foco (-1 = nenhuma) */ mirar: (i: number) => void }

/**
 * O motor do menu: molas, gestos e um laço de desenho só, que dorme quando nada se mexe. O estado vive aqui (não no React) para o gesto
 * acompanhar o dedo quadro a quadro; o React só sabe qual aba está ativa e se o menu está aberto.
 */
export function ligarMotor(nav: HTMLElement, o: Ouvintes): Motor {
  const $ = <T extends HTMLElement>(s: string) => nav.querySelector<T>(s)!, barra = $(".ma-barra"), folha = $(".ma-folha"), conteudo = $(".ma-folha-in"), fosco = $(".ma-fosco"), foscoC = $(".ma-fosco-card"), foscoO = $(".ma-fosco-orbe"), foscoD = $(".ma-fosco-disco"), arco = $(".ma-arco"), ops = [...arco.querySelectorAll<HTMLElement>(".ma-op")], dados = new Float32Array(20), lenteCss = $(".ma-lente"), abas = [...barra.querySelectorAll<HTMLElement>("[data-aba]")];
  const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches, html = document.documentElement;
  const lx = new Mola(0, 0, 330, 27), lw = new Mola(70, 70, 260, 26), lon = new Mola(0, 0, 300, 24), p = new Mola(0, 0, 250, 25), c = new Mola(0, 0, 210, 23), ap = new Mola(0, 0, 420, 20), gi = new Mola(0, 0, 90, 12), lu = new Mola(110, 110, 70, 14), es = new Mola(-1, 0, 60, 16), su = new Mola(0, 0, 270, 29), ra = new Mola(0, 0, 150, 17), tq = Array.from({ length: 5 }, () => new Mola(0, 0, 320, 26));
  let W = nav.offsetWidth, painel = 0, raf = 0, antes = 0, ate = 0, vivo = true, gl: DockGl | null = null, aba: string | null = null, aberto = false, incl = 0, radial = false, recolhe = false, rumo = 0, rolou = scrollY, visto = lerPonte();
  const centro = (a: HTMLElement) => a.offsetLeft + a.offsetWidth / 2, qual = (k: string) => abas.find((a) => a.dataset.aba === k)!;
  const tela = document.createElement("canvas"); tela.className = "ma-tela"; tela.setAttribute("aria-hidden", "true"); nav.insertBefore(tela, barra);
  const cx = (el: HTMLElement, b: Caixa) => { const s = el.style, w = `${b.w}px`, h = `${b.h}px`; if (s.width !== w || s.height !== h) s.removeProperty("--dobra"); s.left = `${b.x}px`; s.bottom = `${b.y}px`; s.width = w; s.height = h; s.borderRadius = `${b.r}px`; };
  const alturaCard = () => Math.max(60, visto.h);
  /** o canvas cobre o que está para abrir; só encolhe depois que tudo assentou */
  const moldura = () => { const quer = Math.max(ESFERA.y + ESFERA.r, p.a > 0 || p.x > 0.01 ? BARRA + painel * 1.06 : 0, c.a > 0 || c.x > 0.01 ? CARD_BASE + alturaCard() * 1.06 : 0, radial || ra.x > 0.01 ? ESFERA.y + discoEm(W).disco * 1.05 : 0); gl?.tamanho(W + FX * 2, Math.ceil(quer + FT + FB)); };

  /** parado, a borda de cada peça dobra a página (Chromium); em movimento fica só o desfoque */
  const lentes = [[fosco, 24], [foscoC, 24], [foscoO, 37], [foscoD, 30]] as const, dobra = () => { lentes.forEach(([el, b]) => dobrar(el, b)); };

  const pintar = () => {
    const S = Math.max(0, Math.min(1, su.x)), R = Math.max(0, ra.x), B = sugada(barraEm(W, p.x, painel), su.x), K = cardEm(W, c.x, alturaCard()), P = Math.max(0, Math.min(1, p.x)), C = Math.max(0, Math.min(1, c.x)), est = Math.min(1, Math.abs(lx.v) / 1500), on = Math.max(0, lon.x), cardOn = C > 0.02 ? 1 : visto.n > 0 ? Math.max(0, 1 - P * 3 - S * 3) : 0, D = discoEm(W), rd = (ESFERA.r + (D.disco - ESFERA.r) * Math.min(1.04, R)) * (R > 0.01 ? 1 : 0);
    cx(fosco, B); fosco.style.visibility = S > 0.97 ? "hidden" : ""; cx(foscoC, K); cx(foscoD, { x: W / 2 - rd, y: ESFERA.y - rd, w: rd * 2, h: rd * 2, r: rd }); foscoD.style.visibility = rd ? "visible" : "hidden";
    // os ícones são sugados junto com a barra; as opções saem da esfera em leque
    barra.style.visibility = S > 0.97 ? "hidden" : ""; abas.forEach((a) => { const d = W / 2 - centro(a), q = Math.min(1, S * 1.25); a.style.transform = S > 0.001 ? `translate(${d * q}px, ${-8 * q}px) scale(${1 - q * 0.75})` : ""; a.style.opacity = S > 0.001 ? `${Math.max(0, 1 - q * 1.15)}` : ""; });
    arco.style.visibility = R > 0.02 ? "visible" : "hidden"; arco.style.setProperty("--r", Math.min(1, R).toFixed(3));
    ops.forEach((e, i) => { const o = opcaoEm(W, i, ops.length, R), t = Math.max(0, tq[i]!.x), esc = (o.r / D.lente) * (1 + t * 0.1); dados.set([o.x, o.y, R > 0.02 ? D.lente * esc : 0, Math.min(1, t)], i * 4); e.style.transform = `translate(-50%, 50%) translate(${o.x}px, ${-o.y}px) scale(${esc})`; e.style.opacity = `${Math.max(0, Math.min(1, o.k * 2 - 0.8))}`; e.style.setProperty("--t", Math.min(1, t).toFixed(3)); }); foscoC.style.visibility = C > 0.03 ? "visible" : "hidden";
    abas.forEach((a) => a.style.setProperty("--q", (coberta(lx.x, lw.x, centro(a)) * Math.min(1, on)).toFixed(3)));
    lenteCss.style.width = `${lw.x}px`; lenteCss.style.transform = `translateX(${lx.x - lw.x / 2}px) scale(${on * (1 + est * 0.3)}, ${on * (1 - est * 0.12)})`;
    folha.style.visibility = P > 0.01 ? "visible" : "hidden"; folha.style.clipPath = `inset(${Math.max(0, (1 - p.x) * painel)}px 0 0 0 round 36px 36px 0 0)`; folha.style.setProperty("--p", P.toFixed(3)); nav.style.setProperty("--p", P.toFixed(3));
    // o conteúdo do card fica em outra camada (o Mentor); ele só precisa saber do recorte e do quanto já abriu
    html.style.setProperty("--ma-p", P.toFixed(3)); html.style.setProperty("--ma-s", S.toFixed(3)); html.style.setProperty("--card-c", C.toFixed(3)); html.style.setProperty("--card-clip", `inset(${Math.max(0, CARD_BASE + alturaCard() - K.y - K.h)}px ${Math.max(0, K.x)}px ${Math.max(0, K.y - CARD_BASE)}px ${Math.max(0, K.x)}px round ${K.r}px)`);
    gl?.pintar({ barra: B, card: K, cardCor: 1 - Math.min(1, C * 3), cardOn, lente: { x: lx.x + (W / 2 - lx.x) * S, w: lw.x, on: on * Math.max(0, 1 - S * 1.3), est }, aperto: ap.x, giro: gi.x + incl, luz: lu.x, escuro: Math.max(0, es.x), aberto: P, disco: rd, sumiu: S, opcoes: dados });
  };
  const passo = (t: number) => {
    const dt = Math.min(0.032, (t - (antes || t - 16)) / 1000); antes = t; su.a = radial || recolhe || ra.x > 0.35 ? 1 : 0; ra.a = radial && su.x > 0.55 ? 1 : 0; const ms = [lx, lw, lon, p, c, ap, gi, lu, es, su, ra, ...tq]; ms.forEach((m) => m.anda(dt)); gi.a *= Math.exp(-dt * 5);
    pintar(); const quieto = lx.quieta(0.1) && lw.quieta(0.1) && lu.quieta(0.3) && [lon, p, c, ap, gi, es, su, ra, ...tq].every((m) => m.quieta()) && ra.a === (radial ? 1 : 0) && su.a === (radial || recolhe ? 1 : 0);
    if (quieto && t >= ate && !g) { [lx, lw, lon, p, c, ap, lu, es, su, ra, ...tq].forEach((m) => m.para()); moldura(); pintar(); raf = antes = 0; dobra(); } else raf = requestAnimationFrame(passo);
  };
  const acordar = (ms = 0) => { if (!vivo) return; ate = Math.max(ate, performance.now() + ms); if (!raf && !document.hidden && nav.offsetParent !== undefined) raf = requestAnimationFrame(passo); };
  const assenta = () => { if (calmo) [lx, lw, lon, p, c, ap, es, su, ra, ...tq].forEach((m) => m.para()); };
  const lente = (k: string | null, ja = false) => {
    const sumida = lon.x < 0.05; if (k) { const a = qual(k); lx.a = centro(a); lw.a = Math.min(a.offsetWidth - 2, 78); lon.a = 1; if (sumida && !ja) { lx.x = W / 2; lw.x = 40; } } else { lx.a = W / 2; lw.a = 40; lon.a = 0; } // sem aba: a cápsula volta para dentro da esfera
    if (ja) { lx.para(); lw.para(); lon.para(); } assenta(); acordar();
  };
  const medir = () => { W = nav.offsetWidth; if (!W) return; painel = conteudo.offsetHeight; folha.style.height = `${painel}px`; lente(aba, lon.x < 0.05 || !raf); moldura(); acordar(50); };
  const abrir = (sim: boolean) => { aberto = sim; p.a = sim ? 1 : 0; if (sim) painel = conteudo.offsetHeight; moldura(); assenta(); acordar(); };

  // ---------- gestos: para o lado leva a cápsula; para cima puxa o menu ----------
  let g: { x: number; y: number; modo: "" | "lado" | "alto"; l0: number; p0: number; vy: number; ty: number; yy: number } | null = null, calou = false;
  const baixo = (e: PointerEvent) => { if (e.button) return; g = { x: e.clientX, y: e.clientY, modo: "", l0: lon.x > 0.5 ? lx.x : e.clientX - nav.getBoundingClientRect().left, p0: p.x, vy: 0, ty: e.timeStamp, yy: e.clientY }; calou = false; };
  const move = (e: PointerEvent) => {
    if (!g) return; const dx = e.clientX - g.x, dy = e.clientY - g.y; if (!g.modo) { if (Math.hypot(dx, dy) < 9) return; g.modo = Math.abs(dy) > Math.abs(dx) * 1.1 ? "alto" : "lado"; calou = true; try { nav.setPointerCapture(e.pointerId); } catch { /* o gesto já acabou */ } if (g.modo === "alto") { painel = conteudo.offsetHeight; p.a = Math.max(p.a, 0.02); moldura(); } }
    const dt = Math.max(1, e.timeStamp - g.ty); g.vy = g.vy * 0.5 + ((e.clientY - g.yy) / dt) * 0.5; g.ty = e.timeStamp; g.yy = e.clientY;
    if (g.modo === "alto") { const q = g.p0 - dy / painel; p.x = p.a = q > 1 ? 1 + (q - 1) * 0.16 : Math.max(0, q); p.v = 0; }
    else { lon.a = 1; const m = centro(qual("inicio")), u = centro(qual("mais")); lx.a = Math.min(u + 5, Math.max(m - 5, g.l0 + dx)); lw.a = 72; gi.a = Math.max(-0.8, Math.min(0.8, gi.a + e.movementX * 0.02)); } lu.a = e.clientX - nav.getBoundingClientRect().left; acordar(80);
  };
  const sobe = () => {
    const a = g; g = null; if (!a?.modo) return; setTimeout(() => { calou = false; }, 60); try { navigator.vibrate?.(8); } catch { /* sem vibração */ }
    if (a.modo === "alto") { const sim = abreAoSoltar(p.x, a.vy, a.p0 > 0.5); p.v = -a.vy * 1000 / Math.max(1, painel); if (sim !== aberto) o.abrir(sim); abrir(sim); return; }
    const t = [...abas].sort((m, n) => Math.abs(centro(m) - lx.a) - Math.abs(centro(n) - lx.a))[0]!; lente(t.dataset.aba!); o.escolher(t.dataset.aba!);
  };
  const cancela = () => { if (!g) return; g = null; lente(aba); abrir(aberto); }, clique = (e: MouseEvent) => { if (calou) { e.preventDefault(); e.stopPropagation(); } };
  barra.addEventListener("pointerdown", baixo); $(".ma-puxador").addEventListener("pointerdown", baixo); nav.addEventListener("pointermove", move); window.addEventListener("pointerup", sobe); window.addEventListener("pointercancel", cancela); nav.addEventListener("click", clique, true);

  // ---------- leque: o dedo desliza de uma opção para a outra; soltar escolhe ----------
  let dedo: { x: number; y: number; id: number; foi: boolean } | null = null, perto = -1;
  const mirar = (i: number, tatil = false) => { if (i === perto) return; perto = i; tq.forEach((m, j) => { m.a = j === i ? 1 : 0; }); arco.dataset.perto = i < 0 ? "" : `${i}`; o.mirar(i); if (tatil && i >= 0) try { navigator.vibrate?.(6); } catch { /* sem vibração */ } assenta(); acordar(); };
  const onde = (e: PointerEvent) => { const b = nav.getBoundingClientRect(); return opcaoPerto(W, ops.length, e.clientX - b.left - W / 2, b.bottom - ESFERA.y - e.clientY); };
  const arcoBaixo = (e: PointerEvent) => { if (e.button || !radial) return; dedo = { x: e.clientX, y: e.clientY, id: e.pointerId, foi: false }; mirar(onde(e)); };
  const arcoMove = (e: PointerEvent) => { if (!radial) return; if (dedo?.id === e.pointerId) { if (!dedo.foi && Math.hypot(e.clientX - dedo.x, e.clientY - dedo.y) > 10) dedo.foi = true; mirar(onde(e), true); } else if (e.pointerType === "mouse") mirar(onde(e)); };
  const arcoSobe = (e: PointerEvent) => { const d = dedo; dedo = null; if (!d || d.id !== e.pointerId) return; const i = onde(e); if (d.foi && radial && i >= 0) { calou = false; const alvo = ops[i]!; setTimeout(() => alvo.click(), 0); calouArco = true; setTimeout(() => { calouArco = false; }, 0); } else if (i < 0) mirar(-1); };
  let calouArco = false; const arcoClique = (e: MouseEvent) => { if (calouArco && e.isTrusted) { e.preventDefault(); e.stopPropagation(); } }, arcoSai = () => { if (!dedo) mirar(-1); }, arcoCancela = () => { dedo = null; mirar(-1); }, arcoFoco = (e: FocusEvent) => { const i = ops.indexOf(e.target as HTMLElement); if (i >= 0 && ops[i]!.matches(":focus-visible")) mirar(i); };
  arco.addEventListener("pointerdown", arcoBaixo); window.addEventListener("pointermove", arcoMove); window.addEventListener("pointerup", arcoSobe); window.addEventListener("pointercancel", arcoCancela); arco.addEventListener("click", arcoClique, true); arco.addEventListener("pointerleave", arcoSai); arco.addEventListener("focusin", arcoFoco);

  // ---------- luz: rolagem, inclinação do aparelho e dedo na esfera ----------
  // na leitura da aula (html[data-leitura]) a barra se recolhe na esfera ao descer e volta ao subir, no alto ou no fim da página
  const afundar = () => html.toggleAttribute("data-ma-funda", recolhe && !radial);
  const recolher = (sim: boolean) => { if (sim === recolhe) return; recolhe = sim; afundar(); if (calmo) su.a = radial || recolhe ? 1 : 0; assenta(); acordar(); }, volta1 = () => { rumo = 0; recolher(false); };
  const lendo = (dy: number) => { if (html.dataset.leitura === undefined || p.a > 0 || c.a > 0) return recolher(false); rumo = Math.sign(dy) === Math.sign(rumo) ? rumo + dy : dy; if (scrollY < 260 || scrollY + innerHeight > html.scrollHeight - 200 || rumo < -46) recolher(false); else if (rumo > 70) recolher(true); };
  window.addEventListener("aprovum:menu-volta", volta1);
  const rola = () => { const dy = scrollY - rolou; rolou = scrollY; if (dy) lendo(dy); if (calmo) return; gi.a = Math.max(-0.9, Math.min(0.9, gi.a + dy * 0.006)); lu.a = W * (0.5 + 0.36 * Math.sin(scrollY * 0.0042 - 0.6)); acordar(); };
  const inclinar = (e: DeviceOrientationEvent) => { if (calmo || e.gamma === null) return; const n = Math.max(-0.8, Math.min(0.8, e.gamma / 45)); if (Math.abs(n - incl) > 0.03) { incl = n; acordar(); } };
  const alvo = (e: Event) => (e.target instanceof Element ? e.target.closest(".ma-a, .mentor-bolha") : null), aperta = (e: PointerEvent) => { if (!alvo(e)) return; html.dataset.maPress = ""; ap.a = 1; acordar(120); try { navigator.vibrate?.(10); } catch { /* sem vibração */ } }, larga = () => { if (html.dataset.maPress === undefined) return; delete html.dataset.maPress; ap.a = 0; acordar(); };
  window.addEventListener("scroll", rola, { passive: true }); window.addEventListener("deviceorientation", inclinar); window.addEventListener("pointerdown", aperta, true); for (const t of ["pointerup", "pointercancel", "blur"]) window.addEventListener(t, larga, true); const volta = () => acordar(100); document.addEventListener("visibilitychange", volta);
  const tom = () => { es.a = nav.dataset.tom === "escuro" ? 1 : 0; if (es.x < 0) es.para(); acordar(); }, mo = new MutationObserver(tom); mo.observe(nav, { attributes: true, attributeFilter: ["data-tom"] });
  // a gota e o card de novidades; quando chega algo novo, a lente dá um pulinho
  const ponte = () => { const n = lerPonte(); const chegou = n.n > visto.n; visto = n; if (n.radial !== radial) { radial = n.radial; afundar(); ap.v += calmo ? 0 : 7; if (!radial) { dedo = null; mirar(-1); } if (calmo) { su.a = radial || recolhe ? 1 : 0; ra.a = radial ? 1 : 0; } } c.a = n.aberto && n.h ? 1 : 0; moldura(); if (chegou && !calmo) ap.v += 9; assenta(); acordar(); }, sai = ouvirPonte(ponte);

  gl = criarDockGl(tela, () => { nav.dataset.vidro4d = ""; acordar(400); }, () => { gl = null; delete nav.dataset.vidro4d; tela.remove(); });
  if (!gl) tela.remove(); const desliga = ligarTom(nav); tom(); const ro = new ResizeObserver(medir); ro.observe(nav); ro.observe(conteudo); ponte(); void document.fonts?.ready.then(() => { if (vivo) medir(); });
  return {
    aba: (k) => { const de = aba; aba = k; if (!g) lente(k, de === null && !raf && !antes && lon.x === 0 && k !== null && calmo); }, abrir, medir,
    fim: () => {
      vivo = false; cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect(); arco.removeEventListener("pointerdown", arcoBaixo); window.removeEventListener("pointermove", arcoMove); window.removeEventListener("pointerup", arcoSobe); window.removeEventListener("pointercancel", arcoCancela); arco.removeEventListener("click", arcoClique, true); arco.removeEventListener("pointerleave", arcoSai); arco.removeEventListener("focusin", arcoFoco); desliga(); sai(); gl?.fim(); tela.remove(); delete nav.dataset.vidro4d; delete html.dataset.maPress; html.style.removeProperty("--card-c"); html.style.removeProperty("--ma-p"); html.style.removeProperty("--ma-s"); html.style.removeProperty("--card-clip");
      barra.removeEventListener("pointerdown", baixo); nav.querySelector<HTMLElement>(".ma-puxador")?.removeEventListener("pointerdown", baixo); nav.removeEventListener("pointermove", move); window.removeEventListener("pointerup", sobe); window.removeEventListener("pointercancel", cancela); nav.removeEventListener("click", clique, true);
      html.removeAttribute("data-ma-funda"); window.removeEventListener("aprovum:menu-volta", volta1); window.removeEventListener("scroll", rola); window.removeEventListener("deviceorientation", inclinar); window.removeEventListener("pointerdown", aperta, true); for (const t of ["pointerup", "pointercancel", "blur"]) window.removeEventListener(t, larga, true); document.removeEventListener("visibilitychange", volta);
    },
  };
}
