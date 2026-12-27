# Reconstrução

## Escolher a ferramenta

Decida por elemento, não pela peça inteira. Várias podem alimentar a mesma composição como camadas.

| Natureza | Ferramenta | Neste ambiente |
|---|---|---|
| Tipografia, formas, interface, infográfico | HTML/SVG + GSAP | Roda e é medido |
| Morph de contornos | SVG + MorphSVG (parte do pacote `gsap`) | Roda |
| Distorção, líquido, glitch, displacement, partículas densas | Canvas 2D ou WebGL com shader | Roda; WebGL por software, mais lento |
| Objeto 3D, câmera em perspectiva, materiais | Three.js | Roda por software: teste um quadro antes da peça toda |
| 3D fotorrealista, simulação, volumetria | Blender | Verifique `command -v blender` ou o pacote `bpy`; costuma faltar |
| Imagem real, fogo, fumaça, pessoa | Material original, fornecido, ou gerado | Gerar custa créditos em serviço externo: peça autorização antes |
| Corte, junção, codificação | FFmpeg | Roda |
| Experiência interativa no site | Mesmo código, no componente do projeto | Roda |
| After Effects, Cinema 4D, Cavalry, Rive, DaVinci, Premiere | Só no computador da pessoa | Pode-se entregar script ou guia com os valores medidos, sempre declarando que não foi testado |

Bibliotecas vão para `composition/vendor/`, baixadas com `npm pack <pacote>` em uma pasta temporária. Não instale nada no projeto da pessoa. A página não deve buscar nada na rede durante o render.

## Contrato com o renderizador

`window.frame(t)` desenha o instante `t` e nada mais. O renderizador visita os quadros em paralelo e fora de ordem, e acusa quando a mesma visita dá imagem diferente. Portanto:

- GSAP: uma linha do tempo pausada, `tl.totalTime(t, true)`, com `gsap.config({ force3D: false })` por precaução. Não use `will-change`: a camada guarda o texto já rasterizado e o quadro passa a depender do caminho percorrido (o renderizador o neutraliza). Nada em `onUpdate` que acumule estado.
- Canvas e WebGL: calcule tudo a partir de `t`. Three.js: crie o renderer com `preserveDrawingBuffer: true` e desenhe dentro de `frame`.
- Aleatório: gerador com semente fixa, criado uma vez.
- Partículas e física: posição como função fechada de `t`, ou simulação pré-calculada em tabela por quadro.
- Vídeo como textura: extraia os quadros em imagens. `video.currentTime` não é exato.

## Dos números para o código

- `gsap` traz a curva pronta; `css` serve para Web Animations e CSS. Quando `ease` é `cubic-bezier`, use CustomEase com o texto sugerido.
- `track.py` mede o centro da **tinta**, que não coincide com o centro da caixa do texto (acento, descendente e espaço da fonte deslocam). Posicione, renderize um quadro, meça o render com a mesma caixa e aplique a diferença. Alguns pixels de erro aqui derrubam a composição inteira.
- `origem na esquerda` vira `transform-origin: 0 50%`. Se for máscara, use `clip-path: inset()` no pai.
- Zoom de câmera é medido em escala multiplicativa. Para um zoom longo, anime o logaritmo: `scale = Math.exp(gsap.utils.interpolate(0, Math.log(alvo), ease(p)))`. Interpolar a escala direto acelera no lugar errado.
- Câmera: aplique ao contêiner do mundo, com origem no ponto indicado. O que é fixo na tela fica fora dele.
- Paralaxe: um contêiner por profundidade, cada um com seu fator, medido por `track.py` em um ponto de cada plano.

## Receitas

**Texto por letra.** Separe em `span` por unidade, com kerning preservado medindo a posição de cada letra no texto inteiro. Stagger é o intervalo medido entre inícios, não a duração dividida.

**Entrada por máscara.** Pai com `overflow: hidden` e altura da linha, filho com translação. Dê folga vertical para acentos e descendentes.

**Morph.** Vetorize as duas formas com `assets.py vector`. Mesmo número de subcaminhos dos dois lados; ajuste `shapeIndex` até os pontos corresponderem. Confira contra os quadros intermediários registrados, não só início e fim.

**Objeto que vira cenário.** Um único mundo, com a cena seguinte já montada em escala dentro do objeto. A câmera avança até ele preencher o quadro; a troca de resolução acontece quando nada mais do anterior é visível.

**Líquido.** Contorno por ruído com semente, ou blur seguido de limiar no alfa (`feGaussianBlur` e `feColorMatrix`) para as formas se fundirem.

**Glitch.** Reproduza os quadros um a um a partir da folha densa: tabela de deslocamentos por quadro, não aleatório.

**Borrão de movimento.** `--samples` no render, que borra tudo na proporção da velocidade real. Oito amostras bastam para movimento moderado; se aparecerem cópias separadas, aumente. Se a própria referência mostra cópias separadas, conte-as: esse é o número de amostras do original.

**Desfoque de profundidade.** Meça em qual plano está o foco em cada trecho e anime `filter: blur()` por camada, ou profundidade de campo no Three.js.

**Luz e material em 3D.** Comece pela direção da sombra e do brilho especular na referência, depois cor e intensidade, por fim rugosidade. Compare um quadro parado antes de animar.

**Grão, vinheta, aberração, brilho.** São da peça se existem na referência; entram por último, sobre tudo. Meça com recorte em 100% de um trecho liso.

## Assets

Ordem de preferência: arquivo original da pessoa, vetorização, recorte com transparência, recriação, substituto declarado. `cutout` e `vector` exigem fundo liso; `plate` recupera o fundo quando os elementos se movem sobre ele. Extração herda compressão e resolução da referência: para logotipo, peça sempre o original.

## Conferência antes do render completo

1. Três quadros de cada cena com `--from` e `--to`.
2. Todos os quadros das transições.
3. Só então a peça inteira.
