# Animação 2D

Texto que vira card, gráfico, botão ou ícone, e narração inteira: `kinetic2d.py` (`intelligent-typography-2d.md`). Várias letras ou personagens que interagem, com câmera e golpes: `sequence2d.py` (`typography-engine.md`). O motor abaixo cobre um par.

## Colisão, líquido e chão em `sequence2d.py`
```json
{"world": {"floor": 823, "gravity": 2600, "walls": [80, 1840]},
 "actors": [{"id": "T", "feel": "wood", "physics": {"window": [0.3, 0.64], "return": [0.65, 0.9], "lift": 60}}],
 "ground": {"y": 760, "thickness": 56, "chunk": 62, "color": "#8a5a3c", "soil": "#4a2c1e", "breaks": [{"by": "R", "crack": [0.08, 0.2], "burst": 330}]},
 "liquids": [{"members": ["a", "b"], "window": [0.1, 0.93], "blend": 46, "shine": 0.75,
              "drops": [{"from": "a", "to": "b", "window": [0.2, 0.5], "count": 4, "size": [22, 42], "height": 260}]}]}
```
- **Colisão** (pede `pymunk`): contorno real da letra, com furos. `window` é quando ela fica solta; quem leva pancada antes solta na hora. `kick` e `spin` dão o impulso; `return` a devolve à pose exata. `"push"` empurra seguindo a própria animação; `"static"` é obstáculo.
- **Chão:** `breaks[].by` é o ator que o rompe subindo. Lascas são corpos rígidos: batem nas letras e se apoiam nelas.
- **Líquido:** tensão superficial imitada por fusão das silhuetas, com área conservada. Bom para letra que derrete em outra; não escorre por superfície nem respinga por colisão.
- `sequence2d.py cena.json --check` mostra a invasão máxima entre corpos (reprova acima de 2%) e campos que o motor não usa.
- Exemplos: `examples/2d/tombo`, `lua-mar`, `raiz`.

## Motor: `morph2d.py`
```bash
python3 scripts/morph2d.py glyph:A peixe.png --font F.otf --out quadros2d --seconds 3 \
  --colors "#1d2a6b,#e2671c" --bg "#ffffff" --stagger 0.35 --direction right --svg caminhos.json
```
Aceita `glyph:TEXTO` ou imagem (PNG com alfa, ou fundo uniforme). Saída: PNG numerado, métricas e, com `--svg`, os dois `path` com o mesmo número de vértices.

Como trabalha: extrai contornos com subpixel, casa cada ponto de A com um de B (posição relativa e tangente, testando vários inícios) e move com atraso ao longo da direção pedida. Buraco ou parte sem par abre ou fecha em um ponto da borda vizinha.

Leitura do resultado:
- `custo_de_correspondencia` acima de ~0,3: pares ruins. Gire, espelhe ou use forma-ponte.
- `area_minima_relativa` abaixo de 0,6: a forma murcha no meio.
- Quinas exatas são levemente arredondadas pela máscara. **Para marca, os quadros de repouso devem usar o vetor original**; o motor cobre só o movimento.

## Na web
- `caminhos.json` interpola ponto a ponto. Com GSAP, o `MorphSVGPlugin` também aceita os dois `path`; confira a disponibilidade na versão instalada e siga a skill `gsap-motion`.
- Preserve `fill-rule="evenodd"`.
- `prefers-reduced-motion`: mostre o estado final.

## Princípios aplicados ao morph
- **Antecipação:** 2 a 6 quadros na direção contrária.
- **Arco:** pontas percorrem curvas. Reta uniforme denuncia interpolação.
- **Sobreposição:** a ponta lidera, a massa segue, o detalhe chega por último.
- **Exagero no meio:** o quadro intermediário precisa ser um desenho bom por si. Pare em t = 0,5 e julgue como ilustração.
- **Pose legível:** 0,6 s ou mais de repouso na origem e 0,8 s no destino.

## Traço, preenchimento e palavra
- Traço em preenchimento: a linha engrossa até as bordas se tocarem, e então a cor inunda.
- Palavra: escolha **a letra protagonista**. As outras servem de matéria, chão ou espectadoras. Todas virando algo ao mesmo tempo não têm foco.
- Cartoon e anime: 12 desenhos por segundo ("em 2") e um ou dois quadros de smear na velocidade máxima. Suavidade a 60 fps destrói esse estilo.
