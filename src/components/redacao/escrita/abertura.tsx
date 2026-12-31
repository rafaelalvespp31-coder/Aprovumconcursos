"use client";
import { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { gsap } from "@/motion/gsap";
import { tocar } from "./som";

/**
 * A abertura: um caderno fechado em perspectiva, a câmera orbita e mergulha no "A" em relevo, a capa e a primeira folha viram, a frase passa
 * pela lente e a câmera assenta de frente. A página que aparece é a própria folha de escrita (o editor de verdade recebe a mesma câmera), por
 * isso não existe troca no fim. Um toque, rolagem ou tecla conclui na hora. Só transform e opacity.
 */
const D = "/redacao/abertura", P = 1150, VISTA = "aprovum-abertura-redacao";
const PALAVRAS = [{ img: "l1", r: 1115 / 131, cortes: [0, 0.3377, 1] }, { img: "l2", r: 1117 / 144, cortes: [0, 0.628, 1] }, { img: "l3", r: 1120 / 178, cortes: [0, 0.4371, 0.5857, 0.6438, 1] }];
const TIRAS = 6;
const Tira = ({ n }: { n: number }) => <div className="fa-tira" data-tira=""><i /><i data-verso="" />{n > 1 && <Tira n={n - 1} />}</div>;

export function Abertura({ folha, aoFim }: { folha: () => HTMLElement | null; aoFim: () => void }) {
  const raiz = useRef<HTMLDivElement>(null), fim = useRef({ aoFim, folha }); useLayoutEffect(() => { fim.current = { aoFim, folha }; });
  useLayoutEffect(() => {
    const f = fim.current.folha(), r = raiz.current; if (!f || !r) return; const html = document.documentElement, reduz = matchMedia("(prefers-reduced-motion: reduce)").matches, leve = html.dataset.nivel === "performance" || html.hasAttribute("data-leve");
    let vista = false; try { vista = sessionStorage.getItem(VISTA) === "1"; } catch { /* modo privado: vê a abertura */ }
    f.dataset.pronta = ""; if (reduz) { fim.current.aoFim(); return; } scrollTo({ top: 0, behavior: "instant" });
    const q = f.getBoundingClientRect(), W = q.width, y0 = q.top, H = Math.max(320, innerHeight - y0), ox = W / 2, oy = innerHeight / 2 - y0, livro = r.querySelector<HTMLElement>(".fa-livro")!, curta = vista || leve;
    Object.assign(livro.style, { left: `${q.left}px`, top: `${y0}px`, width: `${W}px`, height: `${H}px`, transformOrigin: `${ox}px ${oy}px` }); f.style.transformOrigin = `${ox}px ${oy}px`; f.style.clipPath = `inset(-40px -60px calc(100% - ${H}px) -60px)`; f.style.willChange = "transform";
    let feito = false;
    // uma câmera só para o caderno e para a folha real
    const c = curta ? { rx: 34, rz: -5, x: 0, y: 26, z: -430 } : { rx: 57, rz: -24, x: W * 0.06, y: H * 0.05, z: -820 };
    const filmar = () => { if (feito) return; const t = `perspective(${P}px) translate3d(${c.x}px,${c.y}px,${c.z}px) rotateX(${c.rx}deg) rotateZ(${c.rz}deg)`; livro.style.transform = t; f.style.transform = t; };
    const acabar = () => { if (feito) return; feito = true; tl.kill(); try { sessionStorage.setItem(VISTA, "1"); } catch { /* modo privado */ } f.style.transform = f.style.transformOrigin = f.style.clipPath = f.style.willChange = ""; delete html.dataset.abrindo; largar(); fim.current.aoFim(); };
    html.dataset.abrindo = ""; filmar(); const $ = (s: string) => r.querySelectorAll<HTMLElement>(s);
    const tl = gsap.timeline({ defaults: { ease: "power2.inOut" }, onUpdate: filmar, onComplete: acabar, paused: true });
    if (curta) { gsap.set($(".fa-capa, .fa-leaf, .fa-frase"), { display: "none" }); tl.to(c, { rx: 0, rz: 0, x: 0, y: 0, z: 0, duration: 0.95, ease: "power3.inOut" }, 0).to($(".fa-ceu"), { opacity: 0, duration: 0.4 }, 0.5); }
    else {
      const k = Math.min(1, W / 390);
      gsap.set($(".fa-peca"), { opacity: 0 });
      tl.to(c, { rz: -7, duration: 1.15, ease: "sine.inOut" }, 0).to(c, { z: -120, y: -H * 0.02, x: 0, duration: 1.0, ease: "power2.in" }, 0) // dolly com órbita até o símbolo
        .to(c, { z: -520, rx: 46, y: H * 0.04, duration: 0.85, ease: "power2.out" }, 1.0) // recua para o caderno abrir
        .call(() => tocar("folha"), [], 0.95).to($(".fa-capa"), { rotateY: -174, duration: 1.05, ease: "power2.inOut" }, 0.92).to($(".fa-capa .fa-luz"), { opacity: 0.55, duration: 0.5 }, 0.95)
        .call(() => tocar("folha"), [], 1.4).to($("[data-tira]"), { rotateY: (i) => (i ? -13 : -92), duration: 0.45, ease: "sine.in", stagger: 0.03 }, 1.34).to($("[data-tira]"), { rotateY: (i) => (i ? 0 : -173), duration: 0.5, ease: "sine.out", stagger: 0.03 }, 1.79)
        // a frase levanta da página, cada pedaço num plano
        .set($(".fa-peca"), { opacity: 1 }, 1.9).fromTo($(".fa-peca"), { z: 0, rotateX: 0, y: 34 * k, opacity: 0 }, { z: 120, rotateX: -46, y: 0, opacity: 1, duration: 0.7, ease: "back.out(1.5)", stagger: 0.045 }, 1.9)
        // mergulho: a câmera passa por dentro da frase e assenta de frente
        .to(c, { rx: 0, rz: 0, duration: 1.15, ease: "power3.inOut" }, 2.95).to(c, { z: 0, y: 0, duration: 1.15, ease: "power3.inOut" }, 2.95).to(c, { rz: -3, duration: 1.1, ease: "sine.out" }, 1.85)
        .to($(".fa-peca"), { z: (i) => 760 + (i % 3) * 90, rotateX: 0, x: (i) => (i % 2 ? 1 : -1) * W * 0.34, duration: 0.95, ease: "power3.in", stagger: 0.018 }, 2.97).to($(".fa-peca"), { opacity: 0, duration: 0.3, ease: "power1.in", stagger: 0.018 }, 3.5).to($(".fa-ceu, .fa-pular"), { opacity: 0, duration: 0.5 }, 3.35);
    }
    const pular = () => { if (tl.progress() < 0.9) tl.timeScale(curta ? 3 : 5); }, ev = ["pointerdown", "wheel", "keydown", "touchmove"] as const; ev.forEach((e) => addEventListener(e, pular, { passive: true })); const largar = () => ev.forEach((e) => removeEventListener(e, pular));
    // só começa com as imagens decodificadas (ou logo em seguida, se a rede demorar)
    let vivo = true; const imgs = curta ? [] : [...r.querySelectorAll("img")].map((i) => i.decode().catch(() => {})); void Promise.race([Promise.all(imgs), new Promise((o) => setTimeout(o, 900))]).then(() => { if (vivo) requestAnimationFrame(() => tl.play()); });
    const guarda = setTimeout(acabar, 9000); return () => { vivo = false; clearTimeout(guarda); tl.kill(); if (!feito) { feito = true; f.style.transform = f.style.transformOrigin = f.style.clipPath = f.style.willChange = ""; delete html.dataset.abrindo; } largar(); };
  }, []);
  return createPortal(
    <div ref={raiz} className="fa" data-testid="redacao-abertura">
      <div className="fa-ceu" aria-hidden />
      <div className="fa-livro" aria-hidden>
        <div className="fa-leaf"><Tira n={TIRAS} /></div>
        <div className="fa-capa"><div className="fa-frente"><span className="fa-lombada" /><p><b>Caderno de redação</b></p>
          {/* eslint-disable-next-line @next/next/no-img-element -- o símbolo e a sombra de contato dele */}
          <img src={`${D}/a.webp`} alt="" className="fa-a-sombra" /><img src={`${D}/a.webp`} alt="" className="fa-a" /><span className="fa-elastico" /></div><div className="fa-dentro" /><div className="fa-luz" /></div>
        <div className="fa-frase">{PALAVRAS.map((p) => <div key={p.img} className="fa-linha" style={{ aspectRatio: String(p.r) }}>{p.cortes.slice(0, -1).map((a, i) => { const b = p.cortes[i + 1]!, l = b - a; return <div key={i} className="fa-peca" style={{ left: `${a * 100}%`, width: `${l * 100}%` }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- pedaço da frase em relevo */}
          <img src={`${D}/${p.img}.webp`} alt="" style={{ width: `${100 / l}%`, marginLeft: `${(-a / l) * 100}%` }} /></div>; })}</div>)}</div>
      </div>
      <p className="sr-only">Seu futuro começa pela escrita.</p>
      <span className="fa-pular" aria-hidden>Toque para pular</span>
    </div>, document.body);
}
