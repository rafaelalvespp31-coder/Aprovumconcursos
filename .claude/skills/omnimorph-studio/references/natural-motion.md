# Movimento natural

Movimento convincente tem **causa, massa e fim**. O motor é `scripts/motion.py`, usado por todos os outros; a conferência é `scripts/motion_audit.py`. Os dois medem defeito. Se o gesto é bonito e intencional, quem decide é você, vendo a prévia **em movimento**.

## Decidir, nesta ordem
1. **O que move?** Gravidade, empurrão, vento, vontade própria. Sem resposta, não anime.
2. **De que é feito?** Declare `feel` no material. Isso escolhe curva, mola, atraso entre partes e alongamento.
3. **Quem lidera e quem segue?** Uma frente principal; o resto chega depois, nunca todos juntos.
4. **Como termina?** Pedra para. Madeira vibra curto. Gelatina balança. Tecido chega por último.
5. **Quanto dura?** Veja "Tempo". Só então ajuste `ease` à mão, por exceção.

## `feel`: comportamento por material
```json
"materials": {"gold": {"color": [0.95,0.55,0.15], "metallic": 1, "feel": "metal"}, "cloth": {"color": [0.6,0.1,0.1], "feel": "fabric"}}
```
Herança: `move.feel` > `peça.feel` > `material.feel` > tipo da superfície (`sand`, `water`, `wood`, `metal`, `snow`). Em peças de vários estágios, cada passagem se move como a matéria **aonde chega**. `python motion.py` imprime a tabela medida.

| `feel` | Caráter |
|---|---|
| `stone` `metal` `glass` | demora a sair, chega firme, não oscila, não estica |
| `wood` `plastic` | rígido com vibração curta |
| `rubber` | mola rápida, alonga na velocidade e achata no impacto |
| `gel` | mola lenta, passa do ponto e balança |
| `flesh` | peso com leve acomodação; padrão para criatura |
| `fabric` `paper` | leves, muito atraso entre as partes, assentam por último |
| `water` `mercury` `honey` | onda com amortecimento; mercúrio pesado; mel sem retorno |
| `sand` `smoke` | saem logo e se arrastam até parar; atraso grande |

As molas vêm da equação integrada (massa, rigidez, amortecimento) em Hz reais: a borracha treme no mesmo ritmo em um vídeo de 2 ou de 10 s. Todas têm velocidade e aceleração contínuas e terminam **exatamente** no lugar.

## `ease`: exceções
| Valor | Uso |
|---|---|
| `"strike"` | chega em velocidade máxima, para bater |
| `"drop"` (+ `bounce` 0–1) | queda livre com quiques em `e²`; só a altura quica. `letters` e atores 2D |
| `{"hz": 2.5, "zeta": 0.3}` | mola sob medida |
| `[x1, y1, x2, y2]` | cubic-bezier, igual ao do CSS e do After Effects |
| `quint` `smoothstep` `in` `out` `in-out` `linear` | `quint` é a padrão. `smoothstep`, `in`, `out` e `linear` têm degrau de aceleração: servem a máquina, corte ou entrada já em movimento |

`overshoot` manual vence a mola do `feel`.

## Colisão de verdade: `letters[].physics`
```json
{"id": "L", "text": "PESO", "material": "gold", "height": 1.5, "depth": 0.5, "at": [0,0,0.76], "facing": "front",
 "physics": {"window": [0.13, 0.62], "kick": [0.5,1.2,0.4], "spin": 80, "delay": 0.12, "return": [0.64, 0.9]}}
```
Corpo rígido (Bullet): massa pela densidade do material, centro de massa do sólido, atrito, torque, quique, letra contra letra e contra o chão. `floor`, `gravity`, `walls: [{"at","size"}]` e `seed` opcionais. `return` levanta cada letra de volta à pose exata; `reverse: true` passa a fita ao contrário, e destroços se montam na palavra. 1 unidade = 1 m: para parecer gigante, reduza `gravity`. Exemplo: `examples/typography/peso-queda.plan.json`.

## Câmera
A trajetória passa por todos os quadros-chave com velocidade e aceleração contínuas; ela só para onde dois quadros-chave seguidos são iguais. Portanto: **menos chaves, mais longe umas das outras**. O ritmo vem da distância entre elas dividida pelo tempo.
- `meta.handheld`: respiração de operador em graus (0,15 discreto; 0,5 documental). Zero em marca e em emenda.
- `impacts`: tranco com queda em ~0,3 s.
- Chicote pode existir: acelera, borra, freia. `motion_blur` 0,5 é o obturador de 180°.

## Tempo
| Situação | Referência |
|---|---|
| Queda | `t = sqrt(2h/9,8)`: 1 m em 0,45 s, 3 m em 0,78 s. O auditor confere |
| Escala | gigante cai devagar: tempo cresce com `sqrt(escala)` |
| Letra que se forma | 0,8 a 1,6 s |
| Reação a um golpe | começa em até 1 quadro; assenta em 0,3 a 0,8 s |
| Repouso para ler | 0,6 s no início, 1 s no fim |
| Lento demais | se nada muda por 1 s e não há o que ler, encurte |

**Taxa:** 24 e 25 cinema e TV; 30 web; 50 e 60 interface, esporte, câmera lenta. Mais quadros não consertam curva ruim, e 60 com desfoque baixo parece vídeo. Mude `meta.fps`: tudo é função do tempo, nada precisa ser refeito. Entre 1,2% e 7% da tela por quadro, use desfoque; acima de 7%, o olho perde a forma.

## Tipografia
Letra dobra só se o material dobra. Metal gira, bate e cai; borracha estica; tecido ondula. Palavra que precisa ser lida fica íntegra em pelo menos dois momentos: antes e depois. Marca não estica.

## Auditar
```bash
python scripts/motion_audit.py plano.json              # antes do render, segundos
python scripts/motion_audit.py plano.json --fix novo.json --curves curvas.png
python scripts/audit_frames.py quadros --sheet folha.jpg   # depois: cintilação, quadro repetido, salto; vale para vídeo de IA
# desenho animado em 12 por segundo: acrescente --on-twos
```
| Aviso | Significa | Faça |
|---|---|---|
| muda de velocidade de repente | salto fora de impacto declarado | janela mais longa; procure `clip` ou troca de estágio |
| treme | vai e volta quadro a quadro | em `volumes`, suba `res`; em filmagem, `--grow` |
| velocidade constante | robótico | `feel` |
| rápido demais | acima de 7% da tela por quadro, sem contar a câmera | janela mais longa, ou `motion_why` na peça com o motivo |
| mesma curva no mesmo instante | tudo anda junto | materiais e janelas diferentes |
| câmera muda de ritmo | trecho 4 vezes mais rápido que o vizinho | redistribua `t` |
| letras se atravessam | interpenetração | `physics`, ou mude o arco |
| queda fora do tempo real | gravidade errada | janela, ou assuma a escala |

`--fix` só faz o que não muda a ideia: liga desfoque, alarga janelas (duas vezes no máximo), troca curva constante. Coreografia é decisão sua.

**Não mede:** beleza, intenção, equilíbrio de pose, colisão entre peças que não sejam letras do mesmo grupo, `infinite_zoom` e `particles.py` (audite os quadros). Formas que trocam de malha são seguidas pelos extremos, então um tremor interno pode escapar.

## Aprovar
Nota de 0 a 5 em cada item; nenhum abaixo de 3, média 4: naturalidade, suavidade, coerência física, continuidade, intenção, qualidade cinematográfica, estabilidade entre quadros. "Sem avisos" é condição para avaliar, não a aprovação.
