# Tipografia inteligente 2D

Palavras, frases e elementos gráficos feitos da mesma matéria (contornos), que se transformam uns nos outros para explicar. Motor 2D próprio: não passa pelo 3D.

## Quando usar qual motor 2D
| Quero | Motor |
|---|---|
| Frase ↔ card, palavra ↔ botão, texto ↔ gráfico, narração inteira | `kinetic2d.py` |
| Letra que age: bate, dobra, ondula; colisão, líquido com gotas, chão que racha | `sequence2d.py` (`typography-engine.md`) |
| Um contorno em outro, com SVG para a web | `morph2d.py` |

## Modelo: estados e passagens
Um **estado** é uma composição em repouso. A **passagem** (`via`) diz que pedaço da origem vira que pedaço do destino. O caminho inverso é só trocar `from` e `to`.
```json
{"meta": {"fps": 30, "duration": 6.5, "resolution": [1920, 1080], "bg": "paper", "blur": 5},
 "concept": "O número três não é dito, é feito.",
 "look": {"palette": {"paper": "#f4efe6", "ink": "#1a2140", "accent": "#e2462f"},
          "type": {"title": "institucional", "num": "impacto"}, "fonts": ["pasta/de/fontes"]},
 "narration": {"words": [["três", 3.35, 3.58]]},
 "states": [
  {"id": "frase", "why": "dizer a regra", "elements": [{"id": "t", "text": "os três requisitos", "at": [960, 540], "height": 118, "words": {"três": "accent"}}],
   "accents": [{"on": "t/três", "cue": "três", "kind": "grow"}]},
  {"id": "cards", "why": "o três se parte em três",
   "via": {"window": [4.0, 5.2], "parts": [
     {"from": "t/três", "to": "c1,c2,c3", "how": "morph", "cut": "columns", "feel": "plastic"},
     {"from": "t", "to": "w1,w2", "how": "thread", "order": "random", "z": -2}]},
   "layout": [{"row": ["c1", "c2", "c3"], "box": [960, 540, 1560, 470], "gap": 120}],
   "elements": [{"id": "c1", "card": "fill", "radius": 34, "color": "accent"}, {"id": "c2", "card": "fill", "radius": 34, "color": "accent"},
                {"id": "c3", "card": "fill", "radius": 34, "color": "accent"},
                {"id": "w1", "line": [[-60, 0], [60, 0]], "at": [680, 540]}, {"id": "w2", "line": [[-60, 0], [60, 0]], "at": [1240, 540]}]}]}
```
Tempo em **segundos**, posição em pixels da cena, `at` = centro. Exemplos resolvidos em `examples/explainer/`.

### Elementos
Comuns: `id`, `at`, `color` (nome da paleta ou hex), `z`, `depth` (paralaxe: < 1 longe, > 1 perto), `rotate`.

| Tipo | Campos |
|---|---|
| `text` | `height` (altura da maiúscula) ou `fit: [w, h]` (maior corpo que cabe, linhas equilibradas); `wrap`, `align`, `anchor`, `leading`, `tracking`, `role` ou `font`, `words: {palavra: cor}`, `axes` (fonte variável), `count: {from, to, suffix, digits}` |
| `card: [w, h]` | `radius`, `stroke` (só contorno). Botão é card com `radius` = metade da altura |
| `tag: [w, h]` | etiqueta com bico |
| `line: [[x, y], …]` | `width`, `smooth`, `head` (`true` ou `"both"`) |
| `icon` | `size`; lista em `graphics2d.py icons --out folha.png` |
| `shape` | `glyph:X`, imagem ou `loops`; `height` |
| `bars: [0..1]` | `size`, `gap`, `highlight`, `accent` |
| `progress`, `donut` | valor 0..1, `size`, `track` |
| `table: [linhas, colunas]` | `size`, `width`, `header` |
| `ring` | raio, `width` |

`on: "c1"` prende o elemento ao centro de outro e escolhe a cor de maior contraste. `layout`: `row`, `column` (`step` faz escada) ou `ring`. Fluxograma e infográfico são composições destes elementos.

**Seletores:** `t` (tudo), `t/três` (palavra), `t/três:2` (segunda ocorrência), `t#0-4` (peças), `c*`, `@screen` (a tela: peça que cresce até ser o próximo fundo, ou fundo que encolhe até virar peça). Cada peça só pode ser usada por uma parte; a parte seguinte recebe o que sobrou.

### Passagens (`from` e `to`)
| `how` | O que acontece | Serve para |
|---|---|---|
| `morph` | contorno em contorno. De N para M, o lado menor é recortado em N peças que se encaixam sem fresta. `cut`: `voronoi`, `columns`, `rows`, `fan` | frase ↔ card, palavra ↔ gráfico, letra ↔ ícone |
| `thread` | a letra se desenrola nos próprios traços, pela curvatura, e eles viram linha | texto ↔ seta, diagrama, contorno de botão |
| `fold` | papel que se dobra. `crease`: `arrow`, `corner`, `half`, `gate`, `strip` | card ↔ seta, card ↔ etiqueta |
| `tween` | o mesmo elemento muda de medida, valor ou lugar | barra que cresce, card que se move |
| `via.through` | a câmera entra pelo vão ou pela forma: `mode` `hole`, `shape`, `core` (menor ilha) | troca de mundo sem corte |

Modificadores: `order` (`left right up down center edges random reading near`), `stagger`, `flow` (0 a peça vai inteira, 1 vai em onda), `arc`, `alternate`, `orbit`, `spin`, `blend` e `shine` (peças se fundem como líquido), `z`, `feel` ou `ease` (`natural-motion.md`), `win: [0..1]` dentro da passagem, ou `cue` + `dur` + `lag`.

### Entradas e saídas (só `to`, ou só `from`)
`trim` (escrito pelo traço), `rise`, `slice` (`angle`), `unfold` (`side` ou `axis`), `grow`, `iris`, `wipe` (`angle`), `type`, `count`, `assemble` (cacos), `travel`. `unit`: `piece`, `word`, `line`, `all`. Prefira passagem: entrada é para o que **não** existia antes. Elemento com o mesmo `id` nos dois estados continua em cena sozinho.

### Câmera, ênfase
- `cam` no estado: `center`, `zoom`, `roll`, ou `on` + `fill`. `cam_to`: para onde ela deriva até o fim do estado. `via.follow: n` acompanha a parte n. Pan, zoom, giro, chicote (passagem curta), rastreio, paralaxe e travessia saem daí.
- `accents`: `{"on": "t/três", "cue": "três", "kind": "grow|tilt|hop|shake|wave"}`.

## Tipografia escolhida pelo tom
`role` aponta para `look.type`, que aceita um arquivo, `Família:Peso` ou um tom: `impacto institucional texto editorial editorial-texto tecnico humano caderno leve`. O motor usa a primeira fonte instalada que tenha **todas** as letras do texto (acentos inclusive). `python3 scripts/graphics2d.py fonts --dir pasta` mostra o que há. Lê TTF, OTF e WOFF2.
- Duas famílias por filme; três é o teto. Até quatro corpos por tela.
- Manuscrita ligada entra letra a letra; use `trim` ou `wipe`, não `slice`.
- Deforme durante a passagem, nunca no repouso: ali o desenho é o da fonte.

## Conferir
```bash
python3 scripts/kinetic_audit.py filme.json --matrix matriz.md   # leitura, contraste, correspondência, salto, movimento, sincronia, repetição
python3 scripts/kinetic2d.py filme.json --sheet folha.png        # 5 instantes de cada passagem: olhe todos
python3 scripts/kinetic2d.py filme.json --out quadros --shard 0/4   # um processo por núcleo
```
O auditor não julga se a imagem explica a frase. Teste: tape a narração e veja se a passagem ainda diz a relação (dividir, faltar, crescer, entrar).

## Limites
- Peças de cores diferentes que se cruzam trocam de ordem no meio da passagem. Se o auditor acusar salto ali, fixe quem fica por cima com `z`.
- Interpretar a narração é trabalho seu; `narrate.py` acha relações por padrões do português e erra em ironia, metáfora e frase longa.
- Sem áudio, os tempos são estimados por sílabas. O motor não gera voz nem mistura som.
- Fonte variável: aceita `axes`, mas nenhuma estava instalada para testar. Peso leve → pesado entre arquivos funciona como `morph`.
- `thread` parte dos traços extraídos do desenho: em letra decorativa muito irregular, use `morph`.
- Frase de mais de ~80 letras em uma passagem fica confusa: transforme a palavra-chave e deixe o resto sair.
