# Motor tipográfico

A letra é o personagem. Antes de animar, olhe o desenho específico daquela fonte: onde afina, onde corta, que vão ela abre.

## Qual motor
| Quero | Motor |
|---|---|
| Letra → letra, fonte → fonte, letra → desenho e volta | `morph2d.py` (um par) ou `sequence2d.py` (vários, com câmera) |
| Letras que batem, empurram, escrevem, ondulam | `sequence2d.py` |
| Letra → corpo 3D | `morph3d.py`, `rig` (`3d-animation.md`) |
| Texto na parede, no chão, na paisagem, na filmagem | `spatial-typography.md` |
| Texto ↔ grãos | `particles.py`, ou `grains` em 3D |

## `sequence2d.py`: reação em cadeia
Exemplo resolvido: `examples/typography/lago-rios.scene.json` (LAGO vira RIOS; o L vira jacaré, a cauda acerta o A, o A vira ave que mergulha no G…).
```bash
python3 scripts/sequence2d.py cena.json --check                 # mede em pixels se cada golpe encosta
python3 scripts/sequence2d.py cena.json --out quadros [--scale .5] [--frames 0,40,80]
```
```json
{"meta": {"fps": 24, "duration": 10, "resolution": [1920, 1080], "bg": "#f3ead7", "on_twos": false, "blur": 3},
 "font": "Inter-Bold.otf", "style": {"mode": "fill"},
 "actors": [{"id": "L", "stages": [{"shape": "glyph:L", "at": [640, 760], "height": 300, "color": "#13203f"},
                                   {"shape": {"loops": [[[0,0],[9,2]]], "smooth": 2}, "at": [484, 700], "height": 164, "color": "#1f7a4d"}],
             "moves": [{"window": [0.14, 0.24], "direction": "right", "stagger": 0.35, "overshoot": 0.1, "arc": [0, -40]}],
             "acts": [{"type": "bend", "window": [0.27, 0.42], "pivot": [95, 15], "length": 275, "keys": [[0,0],[0.4,-120],[0.56,-10],[1,0]]}]}],
 "hits": [{"t": 0.352, "by": "L", "on": "A", "push": [60, -20], "spin": 12, "squash": 0.2}],
 "camera": [{"t": 0, "center": [960, 540], "zoom": 1, "why": "ler a palavra"}]}
```
- **Forma** (`shape`): `glyph:X`, imagem, `{"loops": [...]}` (contorno desenhado por você), `{"ribbon": [...], "width": [...]}` (fita com espessura) ou `{"points": [...]}`. `font` por estágio permite fonte → fonte.
- **Palavra** no lugar da forma: `{"word": "LAGO", "letter": 0, "at": [1140, 595], "height": 330}`. Tamanho, base e kerning saem da fonte; `at` é o centro da palavra e `height` a altura das maiúsculas. Use em toda letra que se lê junto de outra. Vale também em `rig` (`target`/`source` com `word`, `letter`, `x`, `z`).
- **Movimento** (`moves`): um a menos que `stages`. `"ease": "strike"` chega em velocidade máxima: use quando o ator vai bater em algo. `feel` e as outras curvas: `natural-motion.md`.
- **Atuação** (`acts`): `bend` (dobra a partir de um pivô: cauda, pescoço, haste), `squash`, `spin`, `wave`, `hop`, `draw` (traço que se escreve, trim path). O recuo de quem apanha é gerado pelos `hits`.
- **Golpe** (`hits`): escolha primeiro o instante, depois acerte a trajetória até `--check` dar `ok` nos dois testes: longe 6 quadros antes, encostado no impacto. Golpe que não encosta é a falha mais visível desta técnica.
- **Estilo:** `fill`, `outline` (`stroke`, `tint`) ou `sketch` (`jitter`: traço que respira); `meta.on_twos` anima em 12 desenhos por segundo.

## Leitura da palavra
1. **Uma protagonista por vez.** As vizinhas são chão, alvo ou plateia.
2. Repouso: 0,6 s na origem, 0,8 s no destino; palavras acima de 8 letras, 1,2 s.
3. O kerning original vale até a antecipação e volta exato no fim. Na palavra final, a posição de cada letra sai da fonte (`word` + `letter`), não do olho.
4. Nunca passe por uma letra errada: se o meio de A → R parecer P, o público lê P. Olhe os quadros do meio.
5. Acento, cedilha e pingo são parte da letra: diga para onde vão.

## Caráter da fonte → caráter do movimento
| Fonte | Matéria e gesto que ela sugere |
|---|---|
| Serifada | pedra, metal, folha; serifas viram garras, folhas, pés; tempo solene |
| Sem serifa | placa, borracha, tubo; corte seco e geometria |
| Condensada | mola, persiana, grade; estica na vertical |
| Display, decorativa | já é ilustração: mova só o detalhe que a define |
| Manuscrita, script | tinta, fio; **sempre** revelada pelo gesto (`draw`), nunca por contorno |
| Experimental, personalizada | o defeito dela é o ponto de partida |
| Minimalista, futurista | uma ação, precisão, linha que desloca |
| Retrô | rolo, mimeógrafo, `on_twos`, cor chapada |
| Ilustrada | personagem: olho e postura antes de deslocamento |

## Limites medidos
- Traços 3D (`rig`) × silhueta real da Inter Bold: 0,95 a 0,98 de sobreposição em S, Y, A, O, R, T, K, M, F, E, L, B, N; 0,91 a 0,93 em e, Z, &; **0,83 no 4** (triângulo fechado com quina: use `volumes`, `letters` ou 2D). `letters` e `surfaces` usam o contorno inteiro e não têm essa perda.
- Letra manuscrita ligada entra como uma forma só. Para animar letra a letra, separe em imagens.
- Logotipo: o arquivo vetorial oficial fecha o último quadro. O motor cobre o movimento.
