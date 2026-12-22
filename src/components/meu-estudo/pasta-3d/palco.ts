"use client";

import { gsap } from "gsap";
import type { CenaPastas, Janela, Pose, Visual } from "./cena";

/**
 * Palco: liga os cartões à cena única, dirige as animações (GSAP) e só pinta quando algo muda. Nada roda em repouso.
 * Desfoque de movimento de verdade: em quadros rápidos, a pose é filmada em subquadros e a média vai para o cartão.
 */
export interface Papel { cor: string; escura: string; clara: string; titulo: string | null; folhas: number; svg: string; modo: "cartao" | "topo" }
interface Ator { el: HTMLCanvasElement; ctx: CanvasRenderingContext2D; papel: Papel; visual: Visual | null; pose: Pose; ant: Pose; extra: { rol: number; mx: number; my: number; toque: number }; w: number; h: number; suja: boolean; visivel: boolean; entrou: boolean; tl: gsap.core.Timeline | null }

const atores = new Map<string, Ator>();
let cena: CenaPastas | null = null;
let mod: typeof import("./cena") | null = null;
let abrindo: Promise<boolean> | null = null;
let fim = 0, ligado = false, io: IntersectionObserver | null = null, ro: ResizeObserver | null = null;
let escala = 1, borrar = true, lentos = 0, fixo = false;
interface Voo { ator: Ator; tela: HTMLDivElement; canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; j: Janela; cartao: { w: number; h: number }; alvo?: string }
let voo: Voo | null = null;
const emVoo = (): Voo | null => voo; // leitura sem estreitamento de tipo depois de um await

const reduz = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const dprMax = () => Math.min(window.devicePixelRatio || 1, 2) * escala;

function temWebGL() {
  try { const c = document.createElement("canvas"); const g = c.getContext("webgl2"); g?.getExtension("WEBGL_lose_context")?.loseContext(); return !!g; } catch { return false; }
}
function ligarCena(): Promise<boolean> {
  window.clearTimeout(fim);
  return (abrindo ??= (async () => {
    if (!temWebGL()) return false;
    try {
      mod = await import("./cena");
      cena = new mod.CenaPastas(true);
      cena.renderer.domElement.addEventListener("webglcontextlost", () => { document.querySelectorAll<HTMLElement>("[data-3d]").forEach((e) => { e.dataset["3d"] = "nao"; }); cena = null; });
      return true;
    } catch { return false; }
  })());
}
const simbolos = new Map<string, Promise<HTMLImageElement>>();
function carregarSimbolo(svg: string) {
  let p = simbolos.get(svg);
  if (!p) { p = new Promise((ok, err) => { const i = new Image(); i.onload = () => ok(i); i.onerror = err; i.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`; }); simbolos.set(svg, p); }
  return p;
}

/** Pose final = coreografia + rolagem + mouse + toque. */
function compor(a: Ator, p: Pose): Pose {
  const { rol, mx, my, toque } = a.extra;
  return { ...p, giro: p.giro + rol * 0.55 + mx * 0.26, tomba: p.tomba + rol * 0.12 + my * 0.14, abre: p.abre + toque * 0.2, sobe: p.sobe + toque * 0.75, leque: p.leque + toque, po: p.po + rol * 0.25, dist: p.dist - toque * 0.045, acende: p.acende + toque * 0.5 };
}
const mistura = (a: Pose, b: Pose, k: number) => { const r = { ...b }; for (const c in b) { const q = c as keyof Pose; r[q] = a[q] + (b[q] - a[q]) * k; } return r; };
const ritmo = (a: Pose, b: Pose) => Math.abs(a.giro - b.giro) * 1.4 + Math.abs(a.dist - b.dist) * 2 + Math.abs(a.abre - b.abre) + Math.abs(a.y - b.y) + Math.abs(a.f0 - b.f0) + Math.abs(a.f1 - b.f1) + Math.abs(a.f2 - b.f2) + Math.abs(a.mergulho - b.mergulho) * 1.5;

function filmar(ctx: CanvasRenderingContext2D, v: Visual, de: Pose, ate: Pose, cartao: { w: number; h: number }, janela?: Janela, tela?: { w: number; h: number }) {
  if (!cena) return 0;
  const px = { w: ctx.canvas.width, h: ctx.canvas.height };
  const r = borrar ? ritmo(de, ate) : 0;
  const n = r > 0.16 ? (janela ? 3 : 4) : r > 0.045 ? 2 : 1;
  for (let i = 0; i < n; i++) {
    cena.pintar(v, n === 1 ? ate : mistura(de, ate, 0.45 + (0.55 * (i + 1)) / n), cartao, px, janela, tela);
    ctx.globalAlpha = 1 / (i + 1);
    ctx.drawImage(cena.renderer.domElement, 0, 0);
  }
  ctx.globalAlpha = 1;
  return n;
}

function quadro(_t: number, delta: number) {
  if (!cena) return;
  let pintou = false;
  if (voo) {
    const a = voo.ator, p = compor(a, a.pose);
    if (a.visual) filmar(voo.ctx, a.visual, a.ant, p, voo.cartao, voo.j, { w: innerWidth, h: innerHeight });
    a.ant = p; pintou = true;
    for (const o of atores.values()) if (o.visual && o.w && o.visivel && o.el.dataset.pronto === undefined) { const q = compor(o, o.pose); filmar(o.ctx, o.visual, q, q, { w: o.w, h: o.h }); o.ant = q; o.suja = false; o.el.dataset.pronto = ""; break; }
  } else for (const a of atores.values()) {
    if (!a.suja || !a.visivel || !a.visual || !a.w) continue;
    const p = compor(a, a.pose);
    // quadro borrado pede outro em seguida: ao parar, a última imagem é sempre nítida
    a.suja = filmar(a.ctx, a.visual, a.ant, p, { w: a.w, h: a.h }) > 1;
    a.ant = p; pintou = true;
    if (a.el.dataset.pronto === undefined) a.el.dataset.pronto = "";
  }
  // aparelho sofrendo: primeiro sai o desfoque, depois a resolução
  if (pintou && delta < 400 && !fixo) {
    lentos = delta > 38 ? lentos + 1 : Math.max(0, lentos - 0.5);
    if (lentos > 10) { lentos = 0; if (borrar) borrar = false; else if (escala > 0.55) { escala *= 0.75; atores.forEach(medir); } }
  }
}
function rolou() {
  for (const a of atores.values()) {
    if (!a.visivel || reduz()) continue;
    const r = a.el.getBoundingClientRect();
    const alvo = a.papel.modo === "topo" ? 0 : Math.max(-0.8, Math.min(0.8, (r.top + r.height / 2 - innerHeight * 0.55) / innerHeight));
    gsap.to(a.extra, { rol: alvo, duration: 0.5, ease: "power2.out", overwrite: "auto", onUpdate: () => { a.suja = true; } });
  }
}
function medir(a: Ator) {
  const w = a.el.clientWidth, h = a.el.clientHeight, d = dprMax();
  if (!w || !h) return;
  a.w = w; a.h = h;
  const W = Math.round(w * d), H = Math.round(h * d);
  if (a.el.width !== W || a.el.height !== H) { a.el.width = W; a.el.height = H; }
  a.suja = true;
}
function ligar() {
  if (ligado) return;
  ligado = true;
  gsap.ticker.add(quadro);
  if (process.env.NODE_ENV !== "production") Object.assign(window, { __palco: { atores, gsap, fixo: () => { fixo = true; escala = 1; borrar = true; atores.forEach(medir); } } }); // testes visuais
  window.addEventListener("scroll", rolou, { passive: true });
  io = new IntersectionObserver((es) => { for (const e of es) { const a = achar(e.target); if (!a) continue; a.visivel = e.isIntersecting; a.suja = true; if (e.intersectionRatio > 0.35) entrar(a); } }, { threshold: [0, 0.36] });
  ro = new ResizeObserver((es) => { for (const e of es) { const a = achar(e.target); if (a) medir(a); } });
}
function desligar() {
  if (atores.size || voo) return;
  gsap.ticker.remove(quadro); window.removeEventListener("scroll", rolou); io?.disconnect(); ro?.disconnect(); io = ro = null; ligado = false;
  cena?.dispose(); cena = null; abrindo = null;
}
const achar = (el: Element) => { for (const a of atores.values()) if (a.el === el) return a; return undefined; };

/** Chegada: a pasta entra girando de perto, as folhas voam para dentro, a capa fecha e a luz passa. */
function entrar(a: Ator) {
  if (a.entrou || !a.visual || !mod) return;
  a.entrou = true;
  const cartao = a.el.closest<HTMLElement>("[data-3d]");
  if (cartao) cartao.dataset.vivo = "";
  const fimP = repouso(a);
  if (reduz()) { Object.assign(a.pose, fimP); a.suja = true; return; }
  const suja = () => { a.suja = true; };
  if (a.papel.modo === "topo") {
    // cabeçalho da pasta aberta: continua o voo, a pasta se afasta da câmera já aberta e as folhas se espalham
    Object.assign(a.pose, fimP, { giro: 0.15, tomba: 0.3, dist: fimP.dist * 0.6, abre: 1, sobe: 1.1, leque: 0, lamina: -0.5, nivel: 0.4 });
    a.ant = compor(a, a.pose);
    a.tl = gsap.timeline({ onUpdate: suja })
      .to(a.pose, { giro: fimP.giro, tomba: fimP.tomba, dist: fimP.dist, nivel: 1, duration: 1.1, ease: "expo.out" }, 0)
      .to(a.pose, { abre: fimP.abre, sobe: fimP.sobe, leque: fimP.leque, duration: 0.9, ease: "back.out(1.5)" }, 0.1)
      .to(a.pose, { lamina: 1.6, duration: 1.1, ease: "power2.inOut" }, 0.2);
    return;
  }
  Object.assign(a.pose, fimP, { giro: -3.5, tomba: 0.5, rola: 0.3, y: -0.35, dist: 0.5, abre: 0.85, f0: 0, f1: 0, f2: 0, nivel: 0, acende: 0, po: 0, lamina: -1 });
  a.ant = compor(a, a.pose);
  const t = gsap.timeline({ onUpdate: suja });
  t.to(a.pose, { nivel: 1, duration: 0.7, ease: "power2.out" }, 0)
    .to(a.pose, { giro: fimP.giro, tomba: fimP.tomba, rola: 0, dist: 1, y: 0, duration: 1.7, ease: "expo.out" }, 0)
    .to(a.pose, { po: 1, duration: 2.4, ease: "power3.out" }, 0)
    .to(a.pose, { f2: 1, duration: 0.62, ease: "power3.out" }, 0.38)
    .to(a.pose, { f1: 1, duration: 0.62, ease: "power3.out" }, 0.48)
    .to(a.pose, { f0: 1, duration: 0.66, ease: "power3.out" }, 0.58)
    .to(a.pose, { abre: fimP.abre, duration: 0.75, ease: "back.out(1.9)" }, 0.98)
    .fromTo(a.pose, { lamina: -0.5 }, { lamina: 1.6, duration: 1.15, ease: "power2.inOut" }, 1.0)
    .to(a.pose, { acende: 1.9, duration: 0.3, ease: "power2.in" }, 1.25)
    .to(a.pose, { acende: 1, duration: 0.7, ease: "power2.out" }, 1.55);
  a.tl = t;
}
const repouso = (a: Ator): Pose => (a.papel.modo === "topo" ? { ...mod!.REPOUSO, giro: -0.42, tomba: 0.16, abre: 0.34, sobe: 0.7, leque: 0.9, centro: a.w < 560 ? 0.4 : 0.16, y: a.w < 560 ? 0.42 : -0.02, dist: a.w < 560 ? 0.94 : 0.9 } : { ...mod!.REPOUSO });

export async function registrar(id: string, el: HTMLCanvasElement, papel: Papel): Promise<boolean> {
  const ok = await ligarCena();
  if (!ok || !cena || !mod || !el.isConnected) return ok;
  const ctx = el.getContext("2d", { alpha: false });
  if (!ctx) return false;
  ligar();
  const a: Ator = { el, ctx, papel, visual: null, pose: { ...mod.REPOUSO }, ant: { ...mod.REPOUSO }, extra: { rol: 0, mx: 0, my: 0, toque: 0 }, w: 0, h: 0, suja: true, visivel: false, entrou: false, tl: null };
  atores.set(id, a);
  await vestir(a, papel);
  if (atores.get(id) !== a) return true;
  medir(a);
  if (assentar.has(id)) { assentar.delete(id); a.entrou = true; Object.assign(a.pose, repouso(a)); const c = el.closest<HTMLElement>("[data-3d]"); if (c && emVoo()?.alvo !== id) c.dataset.vivo = ""; }
  io?.observe(el); ro?.observe(el);
  return true;
}
async function vestir(a: Ator, papel: Papel) {
  a.papel = papel;
  const img = await carregarSimbolo(papel.svg).catch(() => null);
  if (!cena) return;
  await document.fonts?.ready;
  const velho = a.visual;
  a.visual = { cor: papel.cor, escura: papel.escura, clara: papel.clara, folhas: papel.folhas, simbolo: cena.texturaSimbolo(img ?? document.createElement("canvas")), folha: cena.texturaFolha(papel.titulo, papel.cor) };
  velho?.simbolo.dispose(); velho?.folha.dispose();
  a.suja = true;
}
/** A pasta tem cena pronta? (senão, quem chama usa a transição simples) */
export const pronta = (id: string) => !!atores.get(id)?.visual && !!cena && !reduz();
export function atualizar(id: string, papel: Papel) { const a = atores.get(id); if (a) void vestir(a, papel); }
export function remover(id: string, el: HTMLCanvasElement) {
  const a = atores.get(id);
  if (!a || a.el !== el) return;
  a.tl?.kill(); gsap.killTweensOf([a.pose, a.extra]); io?.unobserve(el); ro?.unobserve(el);
  atores.delete(id);
  if (voo?.ator !== a) { a.visual?.simbolo.dispose(); a.visual?.folha.dispose(); }
  window.clearTimeout(fim);
  fim = window.setTimeout(desligar, 5000);
}
export function tocar(id: string, sim: boolean) {
  const a = atores.get(id);
  if (!a || reduz()) return;
  gsap.to(a.extra, { toque: sim ? 1 : 0, duration: sim ? 0.5 : 0.65, ease: sim ? "back.out(1.7)" : "power3.out", overwrite: "auto", onUpdate: () => { a.suja = true; } });
}
export function apontar(id: string, x: number, y: number) {
  const a = atores.get(id);
  if (!a || reduz()) return;
  gsap.to(a.extra, { mx: x, my: y, duration: 0.6, ease: "power3.out", overwrite: "auto", onUpdate: () => { a.suja = true; } });
}

/** Ids que devem nascer já em repouso (a pasta que acabou de pousar e as vizinhas dela). */
const assentar = new Set<string>();
export const nascerPronta = (ids: string[]) => ids.forEach((i) => assentar.add(i));

const cobrir = (r: { w: number; h: number }): Janela => { const w = Math.max(innerWidth, (innerHeight * r.w) / r.h); const h = (w * r.h) / r.w; return { x: (innerWidth - w) / 2, y: (innerHeight - h) / 2, w, h }; };
function montarTela(a: Ator, j: Janela, cartao: { w: number; h: number }) {
  const tela = document.createElement("div");
  tela.className = "p3-voo";
  const canvas = document.createElement("canvas"); const papel = document.createElement("i");
  tela.append(canvas, papel); document.body.append(tela);
  const d = Math.min(dprMax(), 1.4);
  canvas.width = Math.round(innerWidth * d); canvas.height = Math.round(innerHeight * d);
  voo = { ator: a, tela, canvas, ctx: canvas.getContext("2d", { alpha: false })!, j, cartao };
  return { tela, papel };
}
/** Dirige a timeline do voo com teto de tempo: em aparelho lento ela pula para o fim em vez de se arrastar. */
const voar = (t: gsap.core.Timeline, teto: number) => new Promise<void>((ok) => {
  const id = window.setTimeout(() => t.progress(1), teto);
  t.eventCallback("onComplete", () => { window.clearTimeout(id); ok(); });
});
const recorte = (el: HTMLElement, j: Janela, k: number, raio = 22) => {
  // k = 0: recorte exato do cartão; k = 1: tela cheia
  const e = (n: number) => `${Math.max(0, n * (1 - k)).toFixed(1)}px`;
  el.style.clipPath = `inset(${e(j.y)} ${e(innerWidth - j.x - j.w)} ${e(innerHeight - j.y - j.h)} ${e(j.x)} round ${e(raio)})`;
};

/** Voo de entrada: o cartão cresce até a tela, a pasta abre de frente e a câmera mergulha na folha; então `troca` monta a página. */
export async function mergulhar(id: string, troca: () => void): Promise<void> {
  const a = atores.get(id);
  if (!a?.visual || !cena || voo || reduz()) { troca(); return; }
  a.tl?.progress(1); gsap.killTweensOf(a.extra);
  const r = a.el.getBoundingClientRect();
  const j: Janela = { x: r.left, y: r.top, w: r.width, h: r.height }, ini = { ...j }, alvo = cobrir(j);
  const { tela, papel } = montarTela(a, j, { w: a.w, h: a.h });
  a.ant = compor(a, a.pose);
  // o texto do cartão sai com a câmera, em vez de sumir
  const texto = a.el.closest(".p3-tela")?.querySelector(".p3-texto")?.cloneNode(true) as HTMLElement | undefined;
  if (texto) { Object.assign(texto.style, { left: `${r.left}px`, top: `${r.top}px`, right: "auto", bottom: "auto", width: `${r.width}px`, height: `${r.height}px`, background: "none" }); const m = document.createElement("div"); m.className = "p3 me me-v2 p3-molde"; m.dataset.vivo = ""; m.style.cssText = a.el.closest<HTMLElement>(".p3")?.style.cssText ?? ""; m.append(texto); tela.insertBefore(m, papel); }
  const k = { v: 0 };
  recorte(tela, ini, 0); quadro(0, 16);
  a.el.style.visibility = "hidden";
  const t = gsap.timeline()
    .to(k, { v: 1, duration: 0.62, ease: "power3.inOut", onUpdate: () => recorte(tela, ini, k.v) }, 0)
    .to(j, { x: alvo.x, y: alvo.y, w: alvo.w, h: alvo.h, duration: 0.72, ease: "power3.inOut" }, 0)
    .to(a.extra, { rol: 0, mx: 0, my: 0, toque: 0, duration: 0.5 }, 0)
    .to(a.pose, { centro: 1, duration: 0.5, ease: "power3.inOut" }, 0)
    .to(a.pose, { giro: 0, tomba: 0, x: 0, duration: 0.7, ease: "power3.inOut" }, 0.04)
    .to(a.pose, { abre: 1.15, duration: 0.6, ease: "power2.inOut" }, 0.14)
    .to(a.pose, { sobe: 0.9, leque: 0, duration: 0.55, ease: "power2.out" }, 0.22)
    .fromTo(a.pose, { lamina: -0.4 }, { lamina: 1.5, duration: 0.8, ease: "power1.inOut" }, 0.05)
    .to(a.pose, { mergulho: 1, duration: 0.62, ease: "power3.in" }, 0.36)
    .to(papel, { opacity: 1, duration: 0.16, ease: "none" }, 0.84);
  if (texto) t.to(texto, { opacity: 0, x: -46, duration: 0.26, ease: "power2.in" }, 0);
  await voar(t, 2200);
  troca();
  await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
  await gsap.to(tela, { opacity: 0, duration: 0.3, ease: "power2.out" });
  tela.remove(); voo = null;
  a.visual?.simbolo.dispose(); a.visual?.folha.dispose();
}

/** Voo de volta: a folha recua, a pasta fecha e pousa exatamente no cartão de onde saiu. */
export async function pousar(id: string, papel: Papel, troca: () => void): Promise<void> {
  if (!(await ligarCena()) || !cena || !mod || voo || reduz()) { troca(); return; }
  const a: Ator = { el: document.createElement("canvas"), ctx: null as unknown as CanvasRenderingContext2D, papel, visual: null, pose: { ...mod.REPOUSO, giro: 0, tomba: 0, abre: 1.15, sobe: 0.9, leque: 0, mergulho: 1, centro: 1 }, ant: { ...mod.REPOUSO }, extra: { rol: 0, mx: 0, my: 0, toque: 0 }, w: 1, h: 1, suja: false, visivel: false, entrou: true, tl: null };
  await vestir(a, papel);
  const { tela, papel: branco } = montarTela(a, { x: 0, y: 0, w: innerWidth, h: innerHeight }, { w: 3, h: 2 });
  a.ant = { ...a.pose };
  voo!.alvo = id;
  gsap.set(branco, { opacity: 1 });
  await gsap.fromTo(tela, { opacity: 0 }, { opacity: 1, duration: 0.14, ease: "none" });
  troca();
  const el = document.querySelector<HTMLElement>(`[data-palco="${CSS.escape(id)}"]`);
  const v = emVoo();
  if (!el || !v) { await gsap.to(tela, { opacity: 0, duration: 0.2 }); tela.remove(); voo = null; return; }
  const r = el.getBoundingClientRect(), fimJ: Janela = { x: r.left, y: r.top, w: r.width, h: r.height };
  v.cartao = { w: el.clientWidth, h: el.clientHeight }; Object.assign(v.j, cobrir(fimJ));
  const rol = Math.max(-0.8, Math.min(0.8, (r.top + r.height / 2 - innerHeight * 0.55) / innerHeight));
  const k = { v: 1 };
  await voar(gsap.timeline()
    .to(branco, { opacity: 0, duration: 0.14, ease: "none" }, 0.02)
    .to(a.pose, { mergulho: 0, duration: 0.55, ease: "power3.out" }, 0)
    .to(v.j, { ...fimJ, duration: 0.7, ease: "power3.inOut" }, 0.08)
    .to(k, { v: 0, duration: 0.64, ease: "power3.inOut", onUpdate: () => recorte(tela, fimJ, k.v) }, 0.14)
    .to(a.pose, { giro: mod.REPOUSO.giro, tomba: mod.REPOUSO.tomba, sobe: mod.REPOUSO.sobe, leque: mod.REPOUSO.leque, centro: 0, duration: 0.7, ease: "power3.inOut" }, 0.08)
    .to(a.pose, { abre: mod.REPOUSO.abre, duration: 0.6, ease: "back.out(1.6)" }, 0.34)
    .to(a.extra, { rol, duration: 0.6, ease: "power2.inOut" }, 0.1), 2000);
  // só tira a tela do voo quando o cartão de verdade já tem o próprio quadro
  for (let i = 0; i < 30; i++) { if (atores.get(id)?.el.dataset.pronto !== undefined) break; await new Promise((ok) => window.setTimeout(ok, 30)); }
  const pousou = el.closest<HTMLElement>("[data-3d]");
  if (pousou) pousou.dataset.vivo = "";
  await gsap.to(tela, { opacity: 0, duration: 0.14 });
  tela.remove(); voo = null;
  a.visual?.simbolo.dispose(); a.visual?.folha.dispose();
  atores.forEach((x) => { x.suja = true; }); rolou();
}
