"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { gsap, ScrollTrigger, SplitText } from "@/motion/gsap";
import { iniciarOfertaGL, type CenaGL } from "./oferta-gl";
import { iniciarDerretimento, type Derretimento } from "./melt-gl";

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
          // Derretimento (WebGL próprio, fixo sobre a página): só existe com WebGL e movimento permitido
          let melt: Derretimento | null = null;
          if (temGL) iniciarDerretimento().then((d) => { if (vivo) { melt = d; limpezas.push(d.parar); } else d.parar(); }).catch(() => undefined);
          let escondido = false;
          const opac = gsap.quickSetter(wrap, "opacity");
          const tick = () => {
            const V = vh(), W = vw();
            const hero = cen(rail);
            const s1 = slots[0] ? cen(slots[0]) : hero;
            const s2 = slots[1] ? cen(slots[1]) : s1;
            // hero -> espaço da 1ª seção (acima do título, centralizado)
            const t1 = ease(lim((V - s1) / (V * 0.55)));
            const baseY = hero + (s1 - hero) * t1;
            // progresso do escorrimento: a cabeça da gota fica a 55% da altura da tela e desce pelo documento na velocidade da rolagem
            const hy = V * 0.42;
            const D = Math.max(s2 - s1, 1);
            const p = lim((hy - s1) / D);
            const fim = p >= 1;
            const latX = W / 2 - 20 - 44;
            const H0 = wrap.offsetHeight;
            const Q1 = 1.5 * H0 * S, Q2 = Q1 * 0.86;
            const emMeio = p > 0 && p < 1;
            // retângulos dos cards na tela: o fio os contorna (mesma regra do shader)
            const cardR: [number, number, number, number][] = emMeio ? Array.from(document.querySelectorAll(".dp-card")).slice(0, 3).map((c) => { const r = c.getBoundingClientRect(); return [r.top, r.bottom, r.left, r.right] as [number, number, number, number]; }) : [];
            let headX = W / 2 + latX;
            if (cardR.length) {
              const sm = (a: number, b: number, v: number) => { const t = lim((v - a) / (b - a)); return t * t * (3 - 2 * t); };
              let x = cardR[0]![3] - 16;
              cardR.forEach((c, i) => {
                const par = i % 2;
                const xa = par ? c[2] + 16 : c[3] - 16, xb = par ? c[3] - 16 : c[2] + 16, xo = par ? c[3] + 7 : c[2] - 7;
                const s0 = sm(c[0] - 40, c[0] + 6, hy);
                x += (xa - x) * s0;
                x += (xb - x) * sm(c[0] + 10, c[1] - 14, hy) * s0;
                x += (xo - x) * sm(c[1] - 16, c[1] + 6, hy);
              });
              headX = x + (W / 2 + latX - x) * sm(0.8, 1, p);
            }
            if (melt) melt.atualizar(emMeio ? { p, s1: [W / 2, s1], s2: [W / 2 + latX, s2], cabeca: [headX, hy], R: 0.3715 * Q1, R2: 0.3715 * Q2, Q1, Q2, rolagem: window.scrollY, cards: cardR } : null);
            // sem WebGL de derretimento: troca simples, com um fade curto, entre as duas esferas
            const semMelt = !melt;
            const oculto = melt ? emMeio : false;
            if (oculto !== escondido) { escondido = oculto; opac(oculto ? 0 : 1); }
            const y = semMelt ? (p < 0.5 ? baseY : s2) : fim ? s2 : baseY;
            xTo(fim || (semMelt && p >= 0.5) ? latX : 0);
            yTo(y - V / 2);
            rot(0);
            const k = (1 + (S - 1) * t1) * (fim || (semMelt && p >= 0.5) ? 0.86 : 1);
            sx(k); sy(k);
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
        gsap.fromTo(pose, { m: 0 }, { m: 1, ease: "none", immediateRender: false, scrollTrigger: { trigger: ".dp-cards", start: mob ? "top 92%" : "top 75%", end: mob ? "top 55%" : "top 25%", scrub: 0.9 } });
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
