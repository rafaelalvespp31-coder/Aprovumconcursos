import type { PointerEvent as PE } from "react";

/** Inclinação 3D + brilho que seguem o dedo/mouse (só variáveis CSS, sem re-render). Use com onPointerMove / onPointerLeave / onPointerCancel. */
export function inclinar(e: PE<HTMLElement>, forca = 1) {
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width;
  const y = (e.clientY - r.top) / r.height;
  el.style.setProperty("--ry", `${((x - 0.5) * 6 * forca).toFixed(2)}deg`);
  el.style.setProperty("--rx", `${((0.5 - y) * 4.5 * forca).toFixed(2)}deg`);
  el.style.setProperty("--gx", `${(x * 100).toFixed(1)}%`);
  el.style.setProperty("--gy", `${(y * 100).toFixed(1)}%`);
  el.dataset.inclina = "";
}

export function soltar(e: PE<HTMLElement>) {
  const el = e.currentTarget;
  ["--ry", "--rx", "--gx", "--gy"].forEach((p) => el.style.removeProperty(p));
  delete el.dataset.inclina;
}

/** Onda vermelha que nasce no ponto tocado. */
export function onda(e: PE<HTMLElement>) {
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  const o = document.createElement("span");
  o.className = "bv-onda";
  o.style.left = `${e.clientX - r.left}px`;
  o.style.top = `${e.clientY - r.top}px`;
  o.addEventListener("animationend", () => o.remove());
  el.appendChild(o);
}
