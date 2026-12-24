# Controle de qualidade

## Protocolo
1. `validate_plan.py` antes de executar.
2. `--check` e prévia de 6 a 8 quadros: início, antecipação, **o pior momento do meio**, assentamento, fim.
3. `audit_frames.py --sheet` no resultado; abra a folha com Read.
4. Veja em tamanho real o primeiro, o do meio e o último.
5. Preencha `templates/visual-audit-template.md`, corrija e repita. No máximo 3 ciclos; depois, entregue com a pendência declarada.

## Critérios (0 a 5; aprova com média ≥ 4 e nenhum abaixo de 3)
| Critério | 5 | Reprova |
|---|---|---|
| Fidelidade à origem | primeiro quadro igual à referência | letra ou marca alterada |
| Reconhecimento do destino | nomeável só pela silhueta | precisa de legenda |
| Fluidez | toda parte rastreável | salto, congelamento, dissolve |
| Geometria | sem furo, vinco ou cruzamento visível | autointerseção em destaque |
| Materiais | reagem à luz, transição com lógica | plástico genérico, textura nadando |
| Física | peso e apoio claros | flutua, desliza |
| Luz | volume e contato | sujeito some no fundo |
| Câmera | cada movimento revela algo | ação fora do quadro |
| Composição | todo quadro da folha se sustenta | corte acidental |
| Render | limpo na resolução final | ruído, cintilação, estouro |

Logotipo ou texto: **fidelidade tem de ser 5**.

## Diagnóstico
| Sintoma | Causa provável | Correção |
|---|---|---|
| Vincos radiais em curva interna | raio maior que o raio de curvatura, ou caminho facetado | suavize o caminho, reduza o raio, mais pontos |
| Objeto encolhe ao girar | interpolação linear de posição | interpole direção e comprimento |
| Pés flutuam | pernas depois do corpo; pé sem `ground` | antecipe a janela das pernas |
| Parte aparece antes da hora | geometria degenerada ou membrana sem trilho | escala por progresso do trilho; oculte tamanho zero |
| Destino irreconhecível até o fim | todos os marcos chegam juntos | antecipe a parte mais característica |
| Meio confuso | muitas frentes simultâneas | uma onda principal, o resto atrasado |
| Parece dissolve | material muda sem a forma | forma primeiro, material atrás da frente |
| Metal cinza e morto | nada para refletir | luz de área longa |
| Textura nada | UV recalculada por quadro | coordenada material fixa ou triplanar |
| Cintilação | poucas amostras | mais amostras, ou reduzir brilhos pequenos |

## Limites da medição
`audit_frames.py` não julga beleza, anatomia ou reconhecimento. "Sem pendências" significa ausência de defeito mensurável, e nada além disso. O `iou` só é calculado sobre fundo uniforme; em cena com chão ou luz no fundo a comparação é a olho. Ele cai com sombra e perspectiva: use para comparar versões e confirme a olho.
