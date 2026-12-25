"use client";
/* eslint-disable @next/next/no-img-element -- foto do próprio aluno (arquivo local ou link temporário) */

import { useEffect, useRef, useState, useTransition, type PointerEvent } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import type { RespostaFoto } from "@/app/(app)/perfil/foto-actions";

export interface AcoesFoto { salvar: (f: FormData) => Promise<RespostaFoto>; remover: () => Promise<RespostaFoto> }
const L = 960, A = 888, TIPOS = "image/jpeg,image/png,image/webp";

/** Troca da foto do crachá: escolher, enquadrar (arrastar, pinça ou controle) e usar. O recorte sai do aparelho já no tamanho final. */
export function EditorFoto({ arquivo, atual, acoes, escolher, fechar, pronto }: { arquivo: File | null; atual: string | null; acoes: AcoesFoto; escolher: (f: File) => void; fechar: () => void; pronto: (url: string | null) => void }) {
  const caixa = useRef<HTMLDivElement>(null), quadro = useRef<HTMLDivElement>(null), img = useRef<HTMLImageElement>(null);
  const [url, setUrl] = useState<string | null>(null), [nat, setNat] = useState<{ w: number; h: number } | null>(null), [v, setV] = useState({ x: 0, y: 0, k: 1 }), [erro, setErro] = useState<string | null>(null), [ocupado, vai] = useTransition();
  useEffect(() => {
    if (!arquivo) return;
    const u = URL.createObjectURL(arquivo);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- o endereço do arquivo só existe no navegador e precisa ser liberado na saída
    setUrl(u); setNat(null); setErro(null); setV({ x: 0, y: 0, k: 1 }); return () => URL.revokeObjectURL(u);
  }, [arquivo]);
  useEffect(() => {
    const foco = document.activeElement as HTMLElement | null; caixa.current?.focus({ preventScroll: true });
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") fechar(); if (e.key !== "Tab" || !caixa.current) return; const f = [...caixa.current.querySelectorAll<HTMLElement>("button:not(:disabled),input:not([type=file])")], a = f[0], z = f.at(-1); if (e.shiftKey && (document.activeElement === a || document.activeElement === caixa.current)) { e.preventDefault(); z?.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a?.focus(); } };
    document.addEventListener("keydown", esc); return () => { document.removeEventListener("keydown", esc); foco?.focus({ preventScroll: true }); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao abrir e fechar
  }, []);

  // x e y em frações do quadro; a foto sempre cobre o quadro inteiro
  const medida = nat && (() => { const s = Math.max(1 / nat.w, A / L / nat.h); return { w: nat.w * s, h: (nat.h * s * L) / A }; })();
  const prende = (n: { x: number; y: number; k: number }) => { if (!medida) return n; const k = Math.max(1, Math.min(4, n.k)), mx = (medida.w * k - 1) / 2, my = (medida.h * k - 1) / 2; return { k, x: Math.max(-mx, Math.min(mx, n.x)), y: Math.max(-my, Math.min(my, n.y)) }; };
  const dedos = useRef(new Map<number, { x: number; y: number }>());
  const baixo = (e: PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
  const move = (e: PointerEvent) => {
    const d = dedos.current, a = d.get(e.pointerId); if (!a || !quadro.current) return; const r = quadro.current.getBoundingClientRect(), outro = [...d].find(([i]) => i !== e.pointerId)?.[1], n = { x: e.clientX, y: e.clientY }; d.set(e.pointerId, n);
    const dx = (n.x - a.x) / r.width / (outro ? 2 : 1), dy = (n.y - a.y) / r.height / (outro ? 2 : 1), f = outro ? Math.hypot(n.x - outro.x, n.y - outro.y) / Math.max(1, Math.hypot(a.x - outro.x, a.y - outro.y)) : 1;
    setV((o) => prende({ x: o.x * f + dx, y: o.y * f + dy, k: o.k * f }));
  };
  const solta = (e: PointerEvent) => { dedos.current.delete(e.pointerId); };

  const usar = () => vai(async () => {
    const i = img.current; if (!i || !medida) return;
    const c = document.createElement("canvas"); c.width = L; c.height = A; const g = c.getContext("2d"); if (!g) return setErro("Este navegador não conseguiu recortar a foto.");
    const w = medida.w * v.k * L, h = medida.h * v.k * A; g.fillStyle = "#0c0c0e"; g.fillRect(0, 0, L, A); g.imageSmoothingQuality = "high"; g.drawImage(i, L / 2 + v.x * L - w / 2, A / 2 + v.y * A - h / 2, w, h);
    const b = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.92)); if (!b) return setErro("Este navegador não conseguiu recortar a foto.");
    const f = new FormData(); f.set("foto", new File([b], "foto.jpg", { type: "image/jpeg" }));
    try { const r = await acoes.salvar(f); if (!r.ok) return setErro(r.error); pronto(r.url); } catch { setErro("Sem conexão. Tente de novo."); }
  });
  const remover = () => vai(async () => { try { const r = await acoes.remover(); if (!r.ok) return setErro(r.error); pronto(null); } catch { setErro("Sem conexão. Tente de novo."); } });

  return (
    <div className="pf-foto-f" onClick={(e) => e.target === e.currentTarget && !ocupado && fechar()}>
      <div ref={caixa} className="pf-foto-c" role="dialog" aria-modal="true" aria-label="Foto do crachá" tabIndex={-1} data-testid="editor-foto">
        <h2>{arquivo ? "Enquadre seu rosto" : "Sua foto"}</h2>
        <div ref={quadro} className="pf-foto-q" data-mexe={arquivo ? "" : undefined} {...(arquivo ? { onPointerDown: baixo, onPointerMove: move, onPointerUp: solta, onPointerCancel: solta } : {})}>
          {arquivo ? url && <img ref={img} src={url} alt="Prévia da foto escolhida" draggable={false} onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })} onError={() => setErro("Não consegui abrir essa imagem. Use JPG, PNG ou WEBP.")} style={medida ? { width: `${medida.w * v.k * 100}%`, height: `${medida.h * v.k * 100}%`, left: `${(0.5 + v.x) * 100}%`, top: `${(0.5 + v.y) * 100}%` } : { opacity: 0 }} /> : atual && <img src={atual} alt="Sua foto atual" style={{ width: "100%", height: "100%", left: "50%", top: "50%" }} />}
        </div>
        {arquivo && <label className="pf-foto-z"><span>Aproximar</span><input type="range" min={1} max={4} step={0.01} value={v.k} onChange={(e) => { const k = Number(e.target.value); setV((o) => prende({ x: (o.x * k) / o.k, y: (o.y * k) / o.k, k })); }} /></label>}
        <p role={erro ? "alert" : undefined} data-alerta={erro ? "" : undefined}>{erro ?? "A foto aparece só no seu crachá."}</p>
        <div className="pf-foto-a">
          {arquivo ? <button type="button" className="pf-bt" onClick={usar} disabled={ocupado || !medida}>{ocupado ? "Salvando…" : "Usar esta foto"}</button> : <button type="button" className="pf-bt pf-bt-c" onClick={remover} disabled={ocupado}><Trash2 aria-hidden />{ocupado ? "Removendo…" : "Voltar ao avatar"}</button>}
          <SeletorFoto className="pf-bt pf-bt-c" escolher={escolher} desligado={ocupado}><ImagePlus aria-hidden />Escolher outra</SeletorFoto>
          <button type="button" className="pf-foto-x" onClick={fechar} disabled={ocupado}>Cancelar</button>
        </div>
      </div>
    </div>
  );
}

/** Botão que abre as fotos do aparelho. No iPhone, a lista de tipos faz o sistema entregar JPG mesmo quando a foto é HEIC. */
export function SeletorFoto({ escolher, className, children, desligado, rotulo, testid }: { escolher: (f: File) => void; className?: string; children: React.ReactNode; desligado?: boolean; rotulo?: string; testid?: string }) {
  const i = useRef<HTMLInputElement>(null);
  return <><button type="button" className={className} disabled={desligado} aria-label={rotulo} data-testid={testid} onClick={() => i.current?.click()}>{children}</button><input ref={i} type="file" accept={TIPOS} hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) escolher(f); }} /></>;
}
