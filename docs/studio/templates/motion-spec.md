# Motion Spec — <projeto>

> Este template não traz valores padrão. Easings, durações, atrasos, stagger e distâncias são definidos pelo motion-engineer **para este projeto**, a partir da narrativa (`concept.md`), e cada escolha tem justificativa. Valores que aparecem nas skills são exemplos de sintaxe, não recomendação.

## Linguagem de movimento
<como o movimento expressa o conceito: peso, velocidade, direção, personalidade; o que nunca se move>

## Vocabulário
| Nome | Easing (GSAP) | Duração | Uso | Justificativa (ligação com o conceito) |
|---|---|---|---|---|
| <nome> | <easing> | <duração> | <onde se aplica> | <por quê> |

Rejeitados e por quê:
Stagger padrão (valor + justificativa):
Sobreposição padrão entre etapas de timeline (valor + justificativa):

## Condições do `gsap.matchMedia()`
| Condição | Media query | Tipo | Justificativa |
|---|---|---|---|
| <nome> | <query> | Faixa de layout (do `art-direction.md`) / Condição de capacidade (altura, ponteiro, movimento reduzido) | <por quê> |

Faixas de layout vêm exclusivamente do `art-direction.md`. Condições de capacidade não são breakpoints de layout.

## Scroll
- Smooth scroll: nenhum / Lenis / ScrollSmoother — justificativa:
- Capítulos com pin/scrub:

| Seção | Trigger | Start / End | Pin | Scrub | Por faixa | Movimento reduzido |
|---|---|---|---|---|---|---|

## Câmera 3D (se houver; `docs/studio/STUDIO.md`, seção 3.4)
- Enquadramentos de referência (do art-director):
- Movimentos adotados e rejeitados, com justificativa:
- Trajetória entre enquadramentos, parâmetros e sincronização:
- Interface com a cena (canais, faixas, quem escreve e quem lê):

## Transições de rota
- Técnica: View Transitions / overlay GSAP / nenhuma — justificativa:
- Elemento de continuidade:
- Duração (justificada):
- Aparência de camadas visuais usadas (overlay, véu): pendente do art-director até definida

## Interações
| Elemento | Gatilho | Resposta | Condição de capacidade |
|---|---|---|---|

## Intro / preloader
- Existe? Por quê?
- Condição de exibição:

## Movimento reduzido
<implementação que cumpre os requisitos do `ux-architecture.md`>

## Camadas de capacidade e orçamento de performance
- Camadas (cada combinação de faixa, ponteiro, WebGL e preferência deve cair em exatamente uma camada):
- Máximo de ScrollTriggers simultâneos:
- Elementos com animação contínua:

## Pendências com outros agentes
- Art-director (decisões visuais):
- Documentação técnica a verificar (APIs não confirmadas):
