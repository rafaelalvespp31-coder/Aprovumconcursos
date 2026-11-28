import { redirect } from "next/navigation";

/** A visão "Geral" foi retirada: quem chega aqui (Mentor, card Concursos) vai direto para o dia de estudo. */
export default function MeuPlanoDeEstudoPage() {
  redirect("/meu-plano-de-estudo/meu-dia");
}
