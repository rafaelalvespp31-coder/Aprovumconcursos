/* eslint-disable */
// @ts-nocheck
import gsap from "gsap";

/**
 * Camada de imersão da landing: cursor com inércia, botões magnéticos, brasas/poeira reativas,
 * paralaxe de profundidade, luz que segue o ponteiro, ondas de clique e distorção por velocidade.
 * Tudo respeita prefers-reduced-motion e só liga cursor/magnetismo em ponteiro fino (mouse).
 */
export function initFx(root, { TK, L, getVelocity }) {
  const reduce = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const fine = matchMedia("(hover:hover) and (pointer:fine)").matches;
  const made = [];
  const mk = (tag, cls, parent = root) => { const e = document.createElement(tag); e.className = cls; e.setAttribute("aria-hidden", "true"); parent.appendChild(e); made.push(e); return e; };
  const P = { x: innerWidth / 2, y: innerHeight / 2, nx: 0, ny: 0, vx: 0, vy: 0, down: false };

  L(window, "pointermove", (e) => {
    P.vx = e.clientX - P.x; P.vy = e.clientY - P.y; P.x = e.clientX; P.y = e.clientY;
    P.nx = (e.clientX / innerWidth - .5) * 2; P.ny = (e.clientY / innerHeight - .5) * 2;
  }, { passive: true });

  /* ---- luz que segue o ponteiro (spotlight global) ---- */
  const spot = mk("div", "fx-spot");
  const spotQ = { x: gsap.quickTo(spot, "x", { duration: .6, ease: "power3" }), y: gsap.quickTo(spot, "y", { duration: .6, ease: "power3" }) };
  L(window, "pointermove", (e) => { spotQ.x(e.clientX); spotQ.y(e.clientY); }, { passive: true });

  /* ---- cursor ---- */
  if (fine && !reduce) {
    const ring = mk("div", "fx-ring"), dot = mk("div", "fx-dot"), lab = mk("span", "fx-lab", ring);
    root.classList.add("fx-cur"); ring.classList.add("out"); dot.classList.add("out");
    const rx = gsap.quickTo(ring, "x", { duration: .35, ease: "power3" }), ry = gsap.quickTo(ring, "y", { duration: .35, ease: "power3" });
    const dx = gsap.quickTo(dot, "x", { duration: .08 }), dy = gsap.quickTo(dot, "y", { duration: .08 });
    L(window, "pointermove", (e) => { ring.classList.remove("out"); dot.classList.remove("out"); rx(e.clientX); ry(e.clientY); dx(e.clientX); dy(e.clientY); }, { passive: true });
    const HOT = "a,button,[role=button],label,.card,.opts button,summary";
    const TXT = "input,textarea,select";
    L(document, "pointerover", (e) => {
      const t = e.target.closest && e.target.closest(`${HOT},${TXT}`);
      ring.classList.toggle("hot", !!t && !t.matches(TXT));
      ring.classList.toggle("txt", !!t && t.matches(TXT));
      const card = e.target.closest && e.target.closest(".card");
      lab.textContent = t && t.matches("a,button,[role=button]") ? (t.dataset.cur || "") : "";
      ring.classList.toggle("oncard", !!card && !(t && t.matches("a,button,[role=button]")));
    });
    L(document, "pointerleave", () => ring.classList.add("out"));
    L(document, "pointerenter", () => ring.classList.remove("out"));
    L(window, "pointerdown", () => ring.classList.add("dn"));
    L(window, "pointerup", () => ring.classList.remove("dn"));
  }

  /* ---- ondas de clique ---- */
  if (!reduce) {
    L(window, "pointerdown", (e) => {
      const w = mk("i", "fx-wave");
      w.style.left = e.clientX + "px"; w.style.top = e.clientY + "px";
      gsap.fromTo(w, { scale: .2, opacity: .9 }, { scale: 1, opacity: 0, duration: .9, ease: "expo.out", onComplete: () => { w.remove(); } });
    }, { passive: true });
  }

  /* ---- botões magnéticos ---- */
  if (fine && !reduce) {
    const MAG = ".cta,.nav-r a:not(#navgo),.nav-r button:not(#navgo),.more,.login-botao,.login-botao-sec,.gbtns button,.mic,.lg-create";
    const bind = (el) => {
      if (el._mag) return; el._mag = 1;
      const qx = gsap.quickTo(el, "x", { duration: .45, ease: "power3" }), qy = gsap.quickTo(el, "y", { duration: .45, ease: "power3" });
      const mv = (e) => {
        const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const d = Math.hypot(e.clientX - cx, e.clientY - cy), R = Math.max(r.width, r.height) * .9;
        if (d < R) { const k = (1 - d / R) * .38; qx((e.clientX - cx) * k); qy((e.clientY - cy) * k); } else { qx(0); qy(0); }
      };
      L(window, "pointermove", mv, { passive: true });
      L(el, "pointerleave", () => { qx(0); qy(0); });
    };
    root.querySelectorAll(MAG).forEach(bind);
  }

  /* ---- paralaxe de profundidade nas mídias de fundo ---- */
  const bgs = [...root.querySelectorAll(".scene .bg")];
  if (!reduce) {
    bgs.forEach((b) => { b.classList.add("fx-breathe"); b.style.willChange = "translate,scale"; });
    const st = { x: 0, y: 0 };
    TK(() => {
      st.x += (P.nx - st.x) * .06; st.y += (P.ny - st.y) * .06;
      bgs.forEach((b) => { b.style.translate = `${(-st.x * 14).toFixed(2)}px ${(-st.y * 9).toFixed(2)}px`; });
      root.style.setProperty("--px", st.x.toFixed(3)); root.style.setProperty("--py", st.y.toFixed(3));
    });
  }

  /* ---- distorção/respiro por velocidade de rolagem ---- */
  const vel = mk("div", "fx-vel");
  let vsm = 0;
  TK(() => {
    const v = Math.min(Math.abs(getVelocity()) / 60, 1);
    vsm += (v - vsm) * .12;
    vel.style.opacity = (vsm * .85).toFixed(3);
    root.style.setProperty("--vel", vsm.toFixed(3));
  });

  return () => { made.forEach((e) => e.remove()); root.classList.remove("fx-cur"); bgs.forEach((b) => { b.style.translate = ""; b.classList.remove("fx-breathe"); }); };
}
