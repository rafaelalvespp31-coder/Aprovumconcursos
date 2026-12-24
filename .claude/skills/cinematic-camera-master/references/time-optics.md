# Tempo, óptica e limites

## Dois relógios
`time` do `Track` é o relógio da **cena**; o quadro é o relógio da **câmera**. `speed([(t, ritmo)...], t)` integra a curva. A câmera pode seguir enquanto a cena quase para (labs c5 e c8).

Coreografia típica: calma 1× → aceleração 1,3 a 1,8× → freada em 0,3 a 0,6 s → lento 0,03 a 0,08× por 1,2 a 1,8 s → retomada em 0,4 a 0,6 s → saída no trecho rápido. A retomada é mais curta que o trecho lento.

| Origem da câmera lenta | Quando | Diga |
|---|---|---|
| **Renderizada**: cena avaliada em frações de quadro | 3D e procedural; sem limite de lentidão, sem artefato | "renderizada" |
| **Captada** em 120, 240 qps ou mais | filmagem; limite = qps ÷ qps de saída | "captada" |
| **Sintetizada** por fluxo óptico (`retime.py`) | só há 24 a 60 qps | "sintetizada", com o percentual |

### Limite medido do fluxo óptico (`tests/retime_test.py`, 4× mais lento, contra a verdade a 96 qps)
| Movimento do objeto | Fluxo | Mistura | Repetição |
|---|---|---|---|
| 1,3% da largura por quadro | **44,7 dB** | 32,9 | 30,0 |
| 8% da largura por quadro | 23,8 dB | 20,6 | 19,6 |

Portanto: até ~1,5% da largura por quadro, use fluxo; acima disso, com oclusão, água, fumaça ou desfoque forte, não desacelere: reduza menos, mude o corte ou refaça a captação. Desfoque gravado não desaparece ao desacelerar.

Freeze: congele a cena, não a câmera. Impact hold: 2 a 5 quadros a 0,03×, não quadro repetido. Fonte com taxa variável: converta antes (`ffmpeg -vf fps=`).

## Lentes (quadro cheio, 36 mm)
| Focal | Efeito | Uso |
|---|---|---|
| 14–20 mm | espaço exagerado, bordas esticam | FPV, interior; nunca rosto ou produto perto |
| 24–35 mm | presença natural com contexto | travelling, viagem |
| 40–60 mm | neutra | padrão |
| 85–135 mm | fundo comprimido, separação | produto, retrato, peso |
| Macro | plano de foco muito fino | detalhe; abertura escala com a distância |

A compressão vem da **distância**, não da lente: a lente longa só obriga a ficar longe.
Fisheye, anamórfico, aberração, *breathing*: só como escolha de linguagem declarada e nunca sobre texto. O motor não tem simulador dessas aberrações; hoje só sairiam com nós de composição feitos para a cena.

Profundidade de campo: `rig.dof`. Foco a menos de 2× a focal não existe em lente comum (`possivel_com_lente_real: false`): é câmera virtual, e assim deve ser descrita.

## O que `qc.py` acusa
| Aviso | Causa e correção |
|---|---|
| declarado mas não medido / medido mas não declarado | nome errado ou movimento acidental: corrija o plano ou a declaração |
| tranco | velocidade muda > 25% do pico num quadro: suavize ou declare o evento |
| partida ou parada mecânica | falta rampa: chave de velocidade 0 nas pontas |
| velocidade uniforme | sem intenção: dê pico e freada |
| panorâmica rápida demais | trepida: reduza velocidade antes da curva, abra a lente ou faça whip declarado |
| assunto termina fora de foco | puxe `focus` para o assunto |
| travessia não declarada | desvie ou abra a geometria |
| câmera lenta sem origem | declare `slow_motion` |

Ele não julga beleza, gosto nem se o movimento emociona. Isso exige olhar os quadros.

## Limites deste ambiente
Sem GPU: 5 a 15 s por quadro em Cycles a 960×540. Sem super-resolução nem interpolação neural instaladas. Não há captura 360° real nem estabilização testada em filmagem do cliente. Áudio é medido, não ouvido.
