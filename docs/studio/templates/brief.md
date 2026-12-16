# Brief — <nome do projeto>

> Copie este arquivo para `docs/studio/projects/<slug>/brief.md` e preencha.
> Campos marcados com **(obrigatório)** precisam estar preenchidos antes de o creative-director definir o conceito.
> Se uma informação ainda não existir, escreva `A DEFINIR` em vez de apagar o campo: isso deixa a lacuna visível.

---

## 1. Nome da marca (obrigatório)
> O estúdio não cria nomes de marcas. O nome deve vir do cliente.
- Nome:
- Grafia/uso correto (caixa, acentos, assinatura):
- Logo e identidade existentes (sim/não, onde estão):

## 2. Segmento de mercado (obrigatório)
- Segmento:
- Posição no mercado (entrada, premium, luxo, nicho):
- Principais concorrentes:

## 3. Público-alvo (obrigatório · bloqueante)
- Perfil principal (quem é, faixa etária, contexto):
- Público secundário:
- O que esse público valoriza e o que rejeita:
- Contexto de acesso (desktop/mobile, momento, intenção):

## 4. Objetivo principal do site (obrigatório · bloqueante)
- Objetivo (ex.: lançar produto, posicionar marca, gerar contatos):
- Como saberemos que funcionou (métrica):

## 5. Ação que queremos que o visitante execute (obrigatório · bloqueante)
- Ação principal (ex.: agendar visita, solicitar proposta, comprar):
- Ações secundárias:
- Para onde essa ação leva (formulário, e-mail, WhatsApp, loja, página externa):

## 6. Produtos ou serviços (obrigatório)
- Lista do que será apresentado:
- Destaque principal (o produto/serviço "herói"):
- Informações técnicas que precisam aparecer:

## 7. Personalidade da marca (obrigatório)
- 3 a 5 adjetivos:
- Tom de voz (ex.: contido, ousado, técnico, poético):
- A marca é / a marca NÃO é:

## 8. Referências visuais (obrigatório)
- Referências que o cliente admira (link ou descrição) e **por quê**:
- Anti-referências (o que o site definitivamente NÃO deve parecer):

> As referências servem para extrair princípios; o estúdio não copia sites existentes.

## 9. Funcionalidades necessárias (obrigatório)
- [ ] Páginas/rotas previstas:
- [ ] Formulário(s):
- [ ] Idiomas:
- [ ] CMS / edição de conteúdo pelo cliente:
- [ ] Integrações (agenda, CRM, e-commerce, mapas):
- [ ] Elementos 3D / vídeo:
- [ ] Outras:

## 10. Restrições técnicas (obrigatório)
- Hospedagem / domínio:
- Prazo:
- Orçamento para assets (fotografia, modelagem 3D, fontes):
- Requisitos de acessibilidade ou legais (LGPD, cookies):
- Navegadores/dispositivos prioritários:
- Outras limitações:

---

## Conteúdo disponível (opcional)
- Textos:
- Imagens / vídeos / modelos 3D (com licença):

## Observações (opcional)

---

## Guia de validação para o creative-director

Antes de definir qualquer conceito, o creative-director executa a **Etapa 0** (ver `.claude/agents/creative-director.md`):

1. **Classificar** cada um dos 10 campos obrigatórios como COMPLETO, PARCIAL ou AUSENTE (`A DEFINIR` conta como AUSENTE). Na dúvida entre PARCIAL e COMPLETO, classificar como PARCIAL.
2. **Campos bloqueantes:** 3 (público-alvo), 4 (objetivo principal) e 5 (ação desejada).

   | Status de qualquer campo bloqueante | Resultado |
   |---|---|
   | AUSENTE | Bloqueia |
   | PARCIAL | Bloqueia |
   | COMPLETO (os três) | Permite avançar |

   O creative-director não pode decidir sozinho que uma informação parcial é suficiente.
3. **Brief bloqueado** → a resposta contém somente, nesta ordem: tabela de validação, campos incompletos, perguntas objetivas ao cliente e uma seção final curta **"Próximo passo"**. **Não** registra hipóteses, conceito nem plano de delegação.
4. **Brief liberado** (os três bloqueantes COMPLETOS) → somente então os campos não bloqueantes AUSENTES ou PARCIAIS viram hipóteses de trabalho marcadas como `HIPÓTESE — validar com o cliente`, e essas validações complementares entram no passo 0 do plano de delegação.
5. **Nome da marca ausente** → perguntar ao cliente. O estúdio não cria nomes; com brief liberado, usar o marcador `[NOME DA MARCA]`.
6. **Perguntas ao cliente:** para cada lacuna, formular uma pergunta objetiva e fechada sempre que possível (ex.: "A ação principal é agendar test drive ou solicitar proposta?").
7. **Nunca** completar lacunas silenciosamente nem apresentar hipóteses como fatos do brief.

Formato da tabela de validação (no início do `concept.md`):

| # | Campo | Status | Observação / hipótese |
|---|---|---|---|
| 1 | Nome da marca | | |
| 2 | Segmento de mercado | | |
| 3 | Público-alvo | | |
| 4 | Objetivo principal | | |
| 5 | Ação desejada | | |
| 6 | Produtos ou serviços | | |
| 7 | Personalidade da marca | | |
| 8 | Referências visuais | | |
| 9 | Funcionalidades | | |
| 10 | Restrições técnicas | | |
