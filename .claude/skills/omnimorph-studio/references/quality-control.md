# Controle de qualidade

## Protocolo
1. `validate_plan.py` antes de executar.
2. `motion_audit.py` (velocidade, aceleração, tremor, câmera), `--check` e prévia de 6 a 8 quadros: início, antecipação, **o pior momento do meio**, assentamento, fim.
3. `audit_frames.py --sheet` no resultado; abra a folha com Read.
4. Veja em tamanho real o primeiro, o do meio e o último.
5. Preencha `templates/visual-audit.md`, corrija e repita. No máximo 3 ciclos; depois, entregue com a pendência declarada.

## Critérios (0 a 5; aprova com média ≥ 4 e nenhum abaixo de 3)
| Critério | 5 | Reprova |
|---|---|---|
| Fidelidade à origem | primeiro quadro igual à referência | letra ou marca alterada |
| Reconhecimento do destino | nomeável só pela silhueta | precisa de legenda |
| Fluidez | toda parte rastreável | salto, congelamento, dissolve |
| Movimento | cada material se move ao seu modo, com causa e assentamento | tudo com a mesma curva, parada seca, tremor |
| Geometria | sem furo, vinco ou cruzamento visível | autointerseção em destaque |
| Materiais | reagem à luz, transição com lógica | plástico genérico, textura nadando |
| Física | peso e apoio claros | flutua, desliza |
| Luz | volume e contato | sujeito some no fundo |
| Câmera | cada movimento revela algo | ação fora do quadro |
| Composição | todo quadro da folha se sustenta | corte acidental |
| Render | limpo na resolução final | ruído, cintilação, estouro |

Logotipo ou texto: **fidelidade tem de ser 5**.

Animação concluída não é animação aprovada: o arquivo existir não conta como evidência.

## Tipografia explicativa 2D
`kinetic_audit.py filme.json --matrix matriz.md` mede; você confirma na folha.
| Medido | Reprova |
|---|---|
| Leitura | tempo menor que o necessário, texto < 2% da altura, contraste < 4,5:1 (3:1 se grande), fora da margem |
| Correspondência | peça sem par; menos de 35% da matéria continua, sem `via.why` |
| Saltos | algo muda de uma vez no começo, no fim **ou no meio** da passagem; o auditor corta o intervalo entre dois quadros em 64 para separar salto de movimento rápido |
| Movimento | tranco; peça a mais de 7,5% da tela por quadro sem `fast_why` |
| Sincronia | ancorado a mais de 0,4 s antes ou 0,35 s depois da palavra |
| Repetição | cena ≥ 45% igual à vizinha ou 58% a outra, sem `repeat_why` |

`audit_frames.py` nesse tipo de filme acusa "quadros congelados" (é a pausa de leitura) e "cintilação" (peças rápidas): confira os quadros citados em vez de forçar zero.

Só a olho: a imagem explica a frase? O meio da passagem é um bom desenho? A cena surpreende e ainda se entende?

## Texto no ambiente: integrado ou adesivo?
`morph3d.py plano.json --check` mede, no instante de leitura, quadro, altura em pixels, ângulo, compressão e peças por haste. O resto é a olho, com o quadro em tamanho real:
| Verificar | Integrado | Adesivo |
|---|---|---|
| Perspectiva | bordas do texto fogem para o mesmo ponto que as da superfície | texto mais frontal que a parede |
| Relevo | contorno acompanha a irregularidade | borda reta sobre pedra |
| Luz | mesmo lado claro que objetos vizinhos | brilho uniforme |
| Contato | sombra escura e fina na base | halo ou nenhuma |
| Reflexo e cor | recebe a cor do entorno e a devolve | cor pura |
| Oclusão | o que está na frente passa na frente | texto por cima de tudo |
| Câmera | desliza zero em relação a uma mancha vizinha | "nada" ou treme sozinho |
| Escala | textura do material tem o mesmo tamanho dentro e fora | grão maior ou menor |
| Foco e grão | igual ao do plano onde está | nítido demais |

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
| Golpe não convence | não encosta, ou chega freando | `sequence2d --check`; `"ease": "strike"` |
| Emenda percebida | velocidade diferente dos dois lados | `continuity-engine.md` |
| Texto treme na filmagem | poucos pontos no plano | `--grow`, outro quadrilátero |
| Cintilação | poucas amostras | mais amostras, ou reduzir brilhos pequenos |

## Limites da medição
`audit_frames.py` não julga beleza, anatomia ou reconhecimento. "Sem pendências" significa ausência de defeito mensurável, e nada além disso. O `iou` só é calculado sobre fundo uniforme; em cena com chão ou luz no fundo a comparação é a olho. Ele cai com sombra e perspectiva: use para comparar versões e confirme a olho.
