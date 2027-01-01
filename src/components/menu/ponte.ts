import { useSyncExternalStore } from "react";

/** O que o menu inferior (que desenha o vidro) e o Mentor flutuante (que tem as novidades) precisam saber um do outro. */
export interface Ponte { /** o menu inferior está visível */ menu: boolean; /** novidades não vistas */ n: number; /** card de novidades aberto */ aberto: boolean; /** menu radial do botão central aberto */ radial: boolean; /** altura do conteúdo do card, em px */ h: number }
const INICIO: Ponte = { menu: false, n: 0, aberto: false, radial: false, h: 0 };
let agora = INICIO; const ouvintes = new Set<() => void>();
export const lerPonte = () => agora;
export function porPonte(p: Partial<Ponte>) { const novo = { ...agora, ...p }; if ((Object.keys(novo) as Array<keyof Ponte>).every((k) => novo[k] === agora[k])) return; agora = novo; ouvintes.forEach((f) => f()); }
export const ouvirPonte = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };
/** pede ao Mentor flutuante que abra numa área; `false` = ele não está nesta tela */
export const ABRIR_MENTOR = "aprovum:abrir-mentor";
export const abrirMentor = (aba: string) => !window.dispatchEvent(new CustomEvent(ABRIR_MENTOR, { detail: aba, cancelable: true }));
export const usePonte = () => useSyncExternalStore(ouvirPonte, lerPonte, () => INICIO);
