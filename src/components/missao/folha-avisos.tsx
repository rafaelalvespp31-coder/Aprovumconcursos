"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Bell, BellOff, X } from "lucide-react";
import { usePush } from "@/components/push/use-push";
import { GuiaInstalar } from "@/components/push/guia-instalar";

/** Folha do sininho: o aluno escolhe se quer (ou não) receber notificações neste aparelho. */
export function FolhaAvisos({ aoFechar, push }: { aoFechar: () => void; push: ReturnType<typeof usePush> }) {
  const { estado, msg, busy, ligar, desligar } = push;
  const fechar = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    fechar.current?.focus();
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") aoFechar(); };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [aoFechar]);
  const ligado = estado === "ligado";
  // no <body>: precisa ficar acima do menu inferior e do Mentor, que ficam fora desta página
  return createPortal(
    <div className="hm-aviso-fundo" onClick={(e) => { if (e.target === e.currentTarget) aoFechar(); }}>
      <div className="hm-aviso" role="dialog" aria-modal="true" aria-labelledby="hm-aviso-t">
        <button ref={fechar} type="button" className="hm-aviso-x" onClick={aoFechar} aria-label="Fechar"><X aria-hidden /></button>
        <span className="hm-aviso-ico" aria-hidden>{ligado ? <Bell /> : <BellOff />}</span>
        <h2 id="hm-aviso-t">Notificações</h2>
        <p>Lembretes de revisão, concursos novos e novidades da APROVUM, mesmo com o app fechado. Você decide se quer receber.</p>
        {estado === "carregando" && <p className="hm-aviso-nota">Verificando este aparelho…</p>}
        {estado === "ios-instalar" && (<><p className="hm-aviso-nota">No iPhone, as notificações só funcionam com o app instalado na Tela de Início.</p><GuiaInstalar className="hm-aviso-guia" /></>)}
        {estado === "sem-suporte" && <p className="hm-aviso-nota">Este navegador não aceita notificações.</p>}
        {estado === "bloqueado" && <p className="hm-aviso-nota">Estão bloqueadas neste aparelho. Libere nas configurações do navegador ou do app para a APROVUM e volte aqui.</p>}
        {(estado === "desligado" || ligado) && (
          <div className="hm-aviso-acoes">
            {!ligado && <button type="button" className="hm-aviso-sim" onClick={ligar} disabled={busy}><Bell aria-hidden />{busy ? "Aguarde…" : "Quero receber"}</button>}
            {ligado && <p className="hm-aviso-ok">Notificações ativas neste aparelho.</p>}
            {ligado && <button type="button" className="hm-aviso-nao" onClick={desligar} disabled={busy}>{busy ? "Aguarde…" : "Desativar"}</button>}
            {!ligado && <button type="button" className="hm-aviso-nao" onClick={aoFechar}>Agora não</button>}
          </div>
        )}
        {msg && <p className="hm-aviso-nota" role="status">{msg}</p>}
      </div>
    </div>,
    document.body,
  );
}
