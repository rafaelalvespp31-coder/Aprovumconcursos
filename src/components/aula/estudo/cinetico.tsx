import { Fragment } from "react";
/** Título em palavras que sobem por trás da linha na entrada. O texto continua inteiro para busca, seleção e leitor de tela. */
export function Cinetico({ children }: { children: string }) { const p = children.split(/\s+/); return <>{p.map((w, i) => <Fragment key={i}><span className="es-pal"><span data-pal="">{w}</span></span>{i < p.length - 1 ? " " : ""}</Fragment>)}</>; }
