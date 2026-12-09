import { OFFERS, installmentOf } from "./offers";
import { sortear, type Rand } from "../mentor/variar";

/** Valores sempre vêm da tabela oficial de planos (nada digitado à mão aqui). */
const brl = (cents: number) => `R$ ${(cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Mensagens de convite aos planos pagos para quem usa a conta gratuita. Sem urgência falsa. */
export function mensagensPlanos(): Array<{ title: string; body: string }> {
  const o = OFFERS.vitalicio;
  const p = installmentOf("vitalicio");
  const parc = p ? `${p.count}x de ${p.value}` : o.price;
  return [
    { title: "Sua aprovação merece mais", body: `${o.label}: ${o.price} à vista ou ${parc}. Acesso para sempre, sem limites diários. Toque para assinar.` },
    { title: "Pague uma vez, estude para sempre", body: `${o.label} por ${o.price}, ${o.per}. Sem mensalidade até a sua posse.` },
    { title: "Jogue com 5 vidas", body: `No plano pago o Modo Jogo tem 5 vidas, e não 2. Assine o ${o.label} em ${parc}.` },
    { title: "Cabe no seu bolso", body: `${o.label}: ${parc} (${o.price} à vista). Estudo organizado com Mentor IA, questões e simulados.` },
  ];
}

export const mensagemPlanos = (rand: Rand = Math.random) => sortear(mensagensPlanos(), rand);
