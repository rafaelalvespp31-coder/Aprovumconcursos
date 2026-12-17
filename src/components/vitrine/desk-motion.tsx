"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { gsap, ScrollTrigger, SplitText } from "@/motion/gsap";
import { iniciarOfertaGL, type CenaGL } from "./oferta-gl";

/**
 * Camada de movimento da home no desktop (>= 1024px): entrada coreografada, contagem do preço, revelação dos cards por scroll,
 * botão magnético, brilho dos cards no ponteiro, cortina de transição ao ir para "Entrar" e o cartão em WebGL.
 * Sem JS, sem WebGL ou com "reduzir movimento", o HTML aparece completo e parado.
 */
export function DeskMotion() {
  const router = useRouter();
  useEffect(() => {
    const raiz = document.querySelector<HTMLElement>("main.of");
    if (!raiz) return;
    const mm = gsap.matchMedia();
    const limpezas: Array<() => void> = [];
    let vivo = true;
    let cena: CenaGL | null = null;
    const pose = { ry: 0, rx: 0, m: 0 }; // direção do olhar do cartão (animada pelo GSAP, lida pela cena)

    mm.add({ desk: "(min-width: 1024px)", mob: "(max-width: 1023px)", calmo: "(prefers-reduced-motion: reduce)" }, (ctx) => {
      const { mob, calmo } = ctx.conditions as { desk: boolean; mob: boolean; calmo: boolean };
      const mostrar = () => gsap.set(raiz.querySelectorAll("[data-g], .of-dcta"), { autoAlpha: 1, clearProps: "transform,filter" });

      // WebGL (só com movimento permitido ou, parado, uma pose estática)
      const wrap = raiz.querySelector<HTMLElement>(".of-dwrap");
      const temGL = (() => { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; } })();
      if (wrap && temGL) {
        iniciarOfertaGL(wrap, { pronto: () => wrap.classList.add("gl-on") }, pose)
          .then((c) => { if (vivo) { cena = c; limpezas.push(c.parar); } else c.parar(); })
          .catch(() => undefined); // mantém o cartão em HTML
      }

      if (calmo) { mostrar(); return; }

      // Entrada
      const dh = raiz.querySelector<HTMLElement>(".of-dh");
      let split: SplitText | null = null;
      if (dh) { split = SplitText.create(dh, { type: "lines", mask: "lines", autoSplit: true }); }
      const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
      tl.fromTo(".of-dwrap", { autoAlpha: 0, scale: 1.08 }, { autoAlpha: 1, scale: 1, duration: 1.5 }, 0)
        .fromTo(".of-dk", { autoAlpha: 0, x: -24 }, { autoAlpha: 1, x: 0, duration: 0.9 }, 0.15);
      if (split) tl.fromTo(split.lines, { yPercent: 110 }, { yPercent: 0, duration: 1.1, stagger: 0.12 }, 0.25).set(dh, { autoAlpha: 1 }, 0.25);
      else tl.fromTo(".of-dh", { autoAlpha: 0, y: 28 }, { autoAlpha: 1, y: 0, duration: 1 }, 0.25);
      tl.fromTo([".of-dl", ".of-dp", ".of-dou", ".of-dav"], { autoAlpha: 0, y: 26, filter: "blur(6px)" }, { autoAlpha: 1, y: 0, filter: "blur(0px)", duration: 0.9, stagger: 0.09 }, 0.55)
        .fromTo(".of-dcta", { autoAlpha: 0, y: 30, scale: 0.94 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.9, ease: "back.out(1.4)" }, 1.0)
        .fromTo(".of-dg li", { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.08 }, 1.2);
      const num = raiz.querySelector<HTMLElement>(".of-num");
      if (num) {
        const alvoN = Number(num.dataset.n ?? "0");
        const o = { v: 0 };
        num.textContent = "0";
        tl.to(o, { v: alvoN, duration: 1.4, ease: "power3.out", onUpdate: () => { num.textContent = String(Math.round(o.v)); } }, 0.7);
      }

      // O cartão vira personagem: sai do fluxo e voa por cima da página, apresentando cada seção
      const rail = raiz.querySelector<HTMLElement>(".of-rail");
      const cap = raiz.querySelector<HTMLElement>(".of-cap");
      if (wrap && rail) {
        raiz.classList.add("of-fly");
        const vw = () => window.innerWidth, vh = () => window.innerHeight;
        const heroX = () => { const r = rail.getBoundingClientRect(); return r.left + window.scrollX + r.width / 2 - vw() / 2; };
        const heroY = () => { const r = rail.getBoundingClientRect(); return r.top + window.scrollY + r.height / 2 - vh() / 2; };
        const larg = () => { wrap.style.width = `${rail.clientWidth}px`; };
        larg();
        gsap.set(wrap, { xPercent: -50, yPercent: -50, x: heroX, y: heroY, scale: 1, transformOrigin: "50% 50%" });
        const gatilho = (trigger: string, start: string, end: string) => ({ trigger, start, end, scrub: 0.9, invalidateOnRefresh: true, onRefreshInit: larg });
        const de = (x: () => number, y: () => number, s: number) => ({ x, y, scale: s });
        if (mob) {
          // Celular: o cartão acompanha a página. Desce do hero e pousa, pequeno, ACIMA do título de cada seção
          // (espaços .of-slot), rolando junto com ela; ao chegar à segunda seção, assume o espaço dela.
          const S = 0.4;
          const slots = Array.from(raiz.querySelectorAll<HTMLElement>(".of-slot"));
          const yTo = gsap.quickSetter(wrap, "y", "px");
          const sx = gsap.quickSetter(wrap, "scaleX");
          const sy = gsap.quickSetter(wrap, "scaleY");
          const xTo = gsap.quickSetter(wrap, "x", "px");
          const rot = gsap.quickSetter(wrap, "rotation", "deg");
          const ease = (t: number) => t * t * (3 - 2 * t);
          const lim = (t: number) => Math.max(0, Math.min(1, t));
          const cen = (el: HTMLElement) => { const r = el.getBoundingClientRect(); return r.top + r.height / 2; };
          // Rastro de luz (movimento) e luz de contorno nos cards: o personagem "deixa marca" na página ao passar
          const rastro = document.createElement("div");
          rastro.className = "of-trail";
          rastro.setAttribute("aria-hidden", "true");
          document.body.appendChild(rastro);
          limpezas.push(() => rastro.remove());
          const cards = Array.from(document.querySelectorAll<HTMLElement>(".dp-card"));
          limpezas.push(() => cards.forEach((c) => c.style.removeProperty("--lit")));
          let ultY = window.scrollY, vel = 0, tChegada = -1, sentido = 0;
          // Botão "Quero o meu plano": a esfera desce até o encaixe do botão e vira o puxador dele (arraste para a direita)
          const cta = document.querySelector<HTMLElement>(".dd-cta");
          const knob = cta?.querySelector<HTMLElement>(".dd-knob") ?? null;
          if (cta && knob) raiz.classList.add("of-knob");
          limpezas.push(() => raiz.classList.remove("of-knob"));
          const arr = { x: 0 };
          let acoplada = false, arrastando = false, x0 = 0, maxArr = 1, dicaT = 0, quando = 0;
          let skAtual = 0, xAnt = 0, arrS = 0;
          const prog = () => undefined; // as variáveis do botão são escritas no quadro (tick), junto com a esfera, para ficarem em sincronia exata
          const volta = () => gsap.to(arr, { x: 0, duration: 0.7, ease: "elastic.out(1,0.55)", onUpdate: prog, overwrite: true });
          const aoApertar = (e: PointerEvent) => {
            if (!acoplada || e.button > 0) return;
            arrastando = true; x0 = e.clientX - arr.x; gsap.killTweensOf(arr);
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); wrap.classList.add("of-grab");
          };
          const aoMover = (e: PointerEvent) => { if (!arrastando) return; arr.x = Math.max(0, Math.min(maxArr, e.clientX - x0)); prog(); };
          const aoSoltar = () => {
            if (!arrastando) return;
            arrastando = false; wrap.classList.remove("of-grab");
            const f = arr.x / maxArr;
            if (f > 0.8) {
              gsap.to(arr, { x: maxArr, duration: 0.14, ease: "power2.out", onUpdate: prog, overwrite: true, onComplete: () => { cta?.click(); gsap.delayedCall(0.5, volta); } });
            } else volta();
          };
          const semArrasto = (e: Event) => e.preventDefault();
          // o botão não responde a toque/clique: só se aciona arrastando (teclado continua funcionando)
          const semClique = (e: MouseEvent) => { if (e.detail > 0) { e.preventDefault(); e.stopImmediatePropagation(); } };
          if (cta && knob) cta.addEventListener("click", semClique, true);
          limpezas.push(() => cta?.removeEventListener("click", semClique, true));
          if (cta && knob) { cta.addEventListener("pointerdown", aoApertar); cta.addEventListener("pointermove", aoMover); cta.addEventListener("pointerup", aoSoltar); cta.addEventListener("pointercancel", aoSoltar); }
          limpezas.push(() => { cta?.removeEventListener("pointerdown", aoApertar); cta?.removeEventListener("pointermove", aoMover); cta?.removeEventListener("pointerup", aoSoltar); cta?.removeEventListener("pointercancel", aoSoltar); });
          wrap.addEventListener("dragstart", semArrasto); wrap.addEventListener("pointerdown", aoApertar); wrap.addEventListener("pointermove", aoMover);
          wrap.addEventListener("pointerup", aoSoltar); wrap.addEventListener("pointercancel", aoSoltar);
          limpezas.push(() => { wrap.removeEventListener("dragstart", semArrasto); wrap.removeEventListener("pointerdown", aoApertar); wrap.removeEventListener("pointermove", aoMover); wrap.removeEventListener("pointerup", aoSoltar); wrap.removeEventListener("pointercancel", aoSoltar); wrap.style.pointerEvents = ""; });
          const tick = () => {
            const V = vh(), W = vw();
            const hero = cen(rail);
            const s1 = slots[0] ? cen(slots[0]) : hero;
            const s2 = slots[1] ? cen(slots[1]) : s1;
            // hero -> espaço da 1ª seção (acima do título, centralizado)
            const t1 = ease(lim((V - s1) / (V * 0.55)));
            const baseY = hero + (s1 - hero) * t1;
            // A esfera fica presa ao espaço da 2ª seção (sobe junto com a página) e ESPERA. Só quando o topo da seção já está
            // fechando (espaço a 12% da altura) ela se solta e DESCE pela tela, acompanhando a rolagem, até pousar no espaço da
            // 3ª seção, no instante em que ele alcança 42% da altura (p = 0 preso, p = 1 pousado)
            const d0 = V * 0.12, yL = V * 0.42;
            const D = Math.max(s2 - s1, 1);
            const p = lim((d0 - s1) / Math.max(d0 + D - yL, 1));
            const latX = W / 2 - 20 - 44, dockX = W / 2 - 34;
            const sy0 = window.scrollY;
            vel += ((sy0 - ultY) - vel) * 0.25; ultY = sy0;
            const entra = ease(lim(p / 0.1)), pousa = ease(lim((p - 0.86) / 0.14));
            const x = p >= 1 ? latX : dockX * entra + (latX - dockX * entra) * pousa;
            const f = p >= 1 ? 0.86 : (1 - 0.38 * entra) + (0.86 - (1 - 0.38 * entra)) * pousa;
            let y = p <= 0 ? baseY : p < 1 ? d0 + (yL - d0) * ease(p) : s2;
            // 2ª descida: com o topo da 3ª seção fechando, a esfera se solta e desce até o encaixe do botão, acompanhando a rolagem
            const arrPrev = arrS;
            arrS = arrastando ? arrS + (arr.x - arrS) * 0.45 : arr.x;
            let xOff = x, fAtual = f, descendo = false;
            acoplada = false;
            if (cta && knob && p >= 1) {
              const kr = knob.getBoundingClientRect(), cr = cta.getBoundingClientRect();
              const kcx0 = kr.left + kr.width / 2 - arrPrev, kcy = kr.top + kr.height / 2;
              const noFim = kcy - (document.documentElement.scrollHeight - V - window.scrollY);
              const d1 = V * 0.1, yL2 = Math.max(V * 0.6, noFim + 2);
              const q = lim((d1 - s2) / Math.max(d1 + (kcy - s2) - yL2, 1));
              const fK = (kr.width * 1.12) / (1.1145 * wrap.offsetHeight * S);
              if (q > 0) {
                descendo = q < 1;
                const e2 = ease(q);
                y = q < 1 ? d1 + (yL2 - d1) * e2 : kcy;
                xOff = x + (kcx0 - W / 2 - x) * e2;
                fAtual = f + (fK - f) * e2;
                if (q >= 1) {
                  acoplada = true; maxArr = Math.max(cr.right - cr.left - kr.width - 16, 1);
                  xOff += arrS;
                  if (!arrastando && !dicaT) dicaT = performance.now();
                  if (!arrastando && performance.now() - dicaT > 1500 && performance.now() - quando > 4200 && arr.x === 0) { quando = performance.now(); gsap.fromTo(arr, { x: 0 }, { x: 18, duration: 0.32, yoyo: true, repeat: 1, ease: "power2.out", onUpdate: prog }); }
                }
              }
            }
            if (!acoplada) dicaT = 0;
            if (cta) { cta.style.setProperty("--dd-x", `${arrS.toFixed(2)}px`); cta.style.setProperty("--dd-p", Math.max(0, Math.min(1, arrS / maxArr)).toFixed(3)); }
            { const alvo = Math.max(-8, Math.min(8, (arrS - xAnt) * 0.45)); xAnt = arrS; skAtual += (alvo - skAtual) * 0.3; cta?.style.setProperty("--dd-sk", `${skAtual.toFixed(2)}deg`); }
            wrap.style.pointerEvents = acoplada ? "auto" : "";
            wrap.classList.toggle("of-docada", acoplada);
            // pouso com mola curta
            const agora = performance.now() / 1000;
            if (p >= 1 && sentido <= 0) { tChegada = agora; }
            if (p < 1) tChegada = -1;
            sentido = p >= 1 ? 1 : 0;
            if (tChegada > 0) { const t = agora - tChegada; y += Math.sin(t * 15) * Math.exp(-t * 6.5) * 7; }
            const esticar = Math.min(Math.abs(vel) * 0.006, 0.14);
            const k = (1 + (S - 1) * t1) * fAtual;
            xTo(xOff); yTo(y - V / 2); rot(0);
            sx(k * (1 - esticar * 0.5)); sy(k * (1 + esticar));
            wrap.classList.toggle("of-dock", (p > 0 && p < 1) || descendo);
            // rastro: vem de cima quando se desce, de baixo quando se sobe
            const rd = 0.3715 * 1.5 * wrap.offsetHeight * S * k / S;
            const h = Math.min(Math.abs(vel) * 9, 180) * ((p > 0 && p < 1) || descendo ? 1 : 0);
            rastro.style.opacity = String(Math.min(Math.abs(vel) / 22, 1) * (h > 1 ? 0.9 : 0));
            rastro.style.height = `${h}px`;
            rastro.style.transform = `translate(${W / 2 + x}px, ${vel >= 0 ? y - h - rd * 0.3 : y + rd * 0.3}px)`;
            rastro.dataset.dir = vel >= 0 ? "d" : "u";
            // luz de contorno nos cards, conforme o personagem passa por eles
            const ativo = p > 0 && p < 1;
            cards.forEach((c) => {
              const r = c.getBoundingClientRect();
              const dist = (r.top + r.height / 2 - y) / 120;
              const lit = ativo ? Math.exp(-dist * dist) : 0;
              c.style.setProperty("--lit", lit.toFixed(2));
            });
          };
          gsap.ticker.add(tick);
          limpezas.push(() => gsap.ticker.remove(tick));
          window.addEventListener("resize", larg);
          limpezas.push(() => window.removeEventListener("resize", larg));
          tick();
        } else {
        // 1) hero -> direita, ao chegar nos cards
        gsap.fromTo(wrap, de(heroX, heroY, 1), { ...de(() => vw() * 0.28, () => 0, 0.6), ease: "none", immediateRender: false, scrollTrigger: gatilho(".dp-cards", "top 92%", "top 22%") });
        // 2) direita -> esquerda, ao chegar no dia de estudo
        gsap.fromTo(wrap, de(() => vw() * 0.28, () => 0, 0.6), { ...de(() => -vw() * 0.28, () => 0, 0.58), ease: "none", immediateRender: false, scrollTrigger: gatilho(".dd", "top 92%", "top 22%") });
        // O cartão "olha" para o conteúdo: gira em direção ao texto de cada seção (pose lida pela cena WebGL)
        const olhar = (trigger: string, de: { ry: number; rx: number }, para: { ry: number; rx: number }, start: string, end: string) =>
          gsap.fromTo(pose, de, { ...para, ease: "none", immediateRender: false, scrollTrigger: { trigger, start, end, scrub: 0.9 } });
        olhar(".dp-cards", { ry: 0, rx: 0 }, { ry: -0.34, rx: 0.04 }, "top 92%", "top 22%");
        olhar(".dd", { ry: -0.34, rx: 0.04 }, { ry: 0.12, rx: 0 }, "top 92%", "top 22%");
        }
        // Ao descer para a seção do meio, o card PCMG se transforma na esfera da Aprovum
        gsap.fromTo(pose, { m: 0 }, { m: 1, ease: "none", immediateRender: false, scrollTrigger: { trigger: ".dp-cards", start: mob ? "top 88%" : "top 75%", end: mob ? "top 36%" : "top 25%", scrub: 0.9 } });
        // Flutuação contínua leve
        gsap.to(wrap.querySelector(".of-gl, .of-dcard"), { y: -9, duration: 2.6, ease: "sine.inOut", yoyo: true, repeat: -1 });
        // Legenda por seção
        const secoes: Array<[string, string]> = [[".of-dtxt", "PCMG · Oferta"], [".dp-cards", "PCMG · O que vem no curso"], [".dd", "APROVUM · Seu dia de estudo"]];
        secoes.forEach(([sel, txt]) => {
          ScrollTrigger.create({ trigger: sel, start: "top 55%", end: "bottom 55%", onToggle: (st) => {
            if (!st.isActive || !cap || cap.textContent === txt) return;
            gsap.timeline().to(cap, { autoAlpha: 0, duration: 0.18, ease: "power2.in" }).add(() => { cap.textContent = txt; }).to(cap, { autoAlpha: 1, duration: 0.35, ease: "power3.out" });
          } });
        });
      }
      ScrollTrigger.create({ trigger: raiz, start: "top top", end: "bottom bottom", onUpdate: (st) => cena?.rolar(st.progress, st.getVelocity()) });

      // Cards: entrada em lote ao rolar
      ScrollTrigger.batch(".dp-card", {
        start: "top 88%", once: true,
        onEnter: (els) => gsap.fromTo(els, { autoAlpha: 0, y: 64, rotateX: -8 }, { autoAlpha: 1, y: 0, rotateX: 0, duration: 1, ease: "power3.out", stagger: 0.12, clearProps: "rotateX" }),
      });
      gsap.fromTo(".dp-h > *", { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.9, ease: "power3.out", stagger: 0.1, scrollTrigger: { trigger: ".dp-cards", start: "top 85%", once: true } });

      // Brilho que segue o ponteiro em cada card
      const cards = Array.from(raiz.querySelectorAll<HTMLElement>(".dp-card"));
      const brilho = (el: HTMLElement) => (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty("--mx", `${e.clientX - r.left}px`);
        el.style.setProperty("--my", `${e.clientY - r.top}px`);
      };
      cards.forEach((el) => { const f = brilho(el); el.addEventListener("pointermove", f, { passive: true }); limpezas.push(() => el.removeEventListener("pointermove", f)); });

      // Botão magnético (só ponteiro fino)
      const cta = raiz.querySelector<HTMLElement>(".of-dcta");
      if (cta && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
        const xTo = gsap.quickTo(cta, "x", { duration: 0.6, ease: "elastic.out(1, 0.5)" });
        const yTo = gsap.quickTo(cta, "y", { duration: 0.6, ease: "elastic.out(1, 0.5)" });
        const mov = (e: PointerEvent) => {
          const r = cta.getBoundingClientRect();
          const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
          const perto = Math.abs(dx) < r.width / 2 + 60 && Math.abs(dy) < r.height / 2 + 60;
          xTo(perto ? dx * 0.12 : 0); yTo(perto ? dy * 0.22 : 0);
        };
        window.addEventListener("pointermove", mov, { passive: true });
        limpezas.push(() => window.removeEventListener("pointermove", mov));
      }

      return () => { split?.revert(); raiz.classList.remove("of-fly"); wrap?.style.removeProperty("width"); };
    });

    // Cortina de transição ao ir para /entrar (Ctrl/Cmd+clique abre em nova aba normalmente)
    const link = raiz.querySelector<HTMLAnchorElement>('.of-rodape a[href="/entrar"]');
    if (link) {
      const pre = () => router.prefetch("/entrar");
      const clique = (e: MouseEvent) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        if (!window.matchMedia("(min-width: 1024px) and (prefers-reduced-motion: no-preference)").matches) return;
        e.preventDefault();
        const cortina = document.createElement("div");
        cortina.className = "dp-cortina";
        cortina.setAttribute("aria-hidden", "true");
        document.body.appendChild(cortina);
        gsap.fromTo(cortina, { yPercent: 100 }, { yPercent: 0, duration: 0.55, ease: "power3.inOut", onComplete: () => router.push("/entrar") });
      };
      link.addEventListener("pointerenter", pre); link.addEventListener("focus", pre); link.addEventListener("click", clique);
      limpezas.push(() => { link.removeEventListener("pointerenter", pre); link.removeEventListener("focus", pre); link.removeEventListener("click", clique); });
    }

    // Rede de segurança: se algo travar, nada fica escondido
    const seguro = window.setTimeout(() => gsap.set(raiz.querySelectorAll("[data-g], .of-dcta"), { autoAlpha: 1 }), 5000);
    return () => { vivo = false; window.clearTimeout(seguro); mm.revert(); limpezas.forEach((f) => f()); document.querySelector(".dp-cortina")?.remove(); };
  }, [router]);
  return null;
}
