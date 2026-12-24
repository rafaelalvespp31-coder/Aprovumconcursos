# Vidro e Liquid Glass

Transparência não é vidro. `background: rgb(255 255 255 / .1)` com blur é plástico leitoso. O olho lê vidro quando cinco pistas concordam: **fundo transformado, superfície, borda, espessura e sombra**, todas sob a mesma luz.

## Quando usar
Use em peças que flutuam sobre conteúdo variado. Se o fundo for liso, use superfície sólida. Não use em blocos de leitura, tabelas ou cards repetidos em lista.

## Anatomia do vidro fosco
| Pista | CSS | Ajuste |
|---|---|---|
| Difusão | `backdrop-filter: blur()` | 12–28 px; o fundo vira massa de cor, não some |
| Saturação | `saturate()` | 1.3–1.8, compensa o tint que lava a cor |
| Tint | cor translúcida | garante contraste; é ele que sustenta o texto, não o blur |
| Reflexo de superfície | gradiente suave do lado da luz | ≤ 20% no ponto mais forte |
| Aresta | borda em gradiente via máscara | forte no lado da luz, some no meio, leve no oposto |
| Espessura | sombras internas claras e escuras | 1–2 px nítidos + um halo difuso |
| Separação | sombra externa dupla | contato + ambiente |

Classe pronta: `.m-glass` em `assets/materials.css`. Uma borda uniforme `1px solid rgb(255 255 255 / .2)` é o que mais denuncia vidro falso: luz real não ilumina os quatro lados por igual.

### Vidro dentro de vidro
Elemento com `backdrop-filter`, `filter`, `opacity < 1`, `mask`, `clip-path` ou `mix-blend-mode` vira *backdrop root*: os filhos só enxergam o que está dentro dele, e o vidro interno para de desfocar a página. Por isso `.m-glass` aplica o filtro num pseudo-elemento, deixando o elemento livre. O mesmo vale para ancestrais: um fade com `opacity` no pai apaga o efeito durante a animação.

## Liquid Glass
Além do vidro fosco, a peça se comporta como **lente**:

- **Refração concentrada na borda.** O centro quase não distorce; o anel curva o fundo para dentro.
- **Menos blur.** De 0 a 4 px. Blur alto esconde a refração.
- **Aresta de intensidade variável** e um segundo reflexo, mais fraco, no lado oposto.
- **Espessura** por sombra interna no lado contrário à luz.
- **Fluidez** nas mudanças: a mesma superfície se move, cresce e se funde, em vez de aparecer e sumir.

### Escolha da técnica
| Técnica | Entrega | Limite |
|---|---|---|
| CSS só | aresta, brilho, espessura | não distorce o fundo |
| `backdrop-filter: url(#lente)` com `feDisplacementMap` | desloca pixels reais do DOM atrás | validado só em Chromium; o mapa depende do tamanho |
| `filter: url()` numa cópia do fundo | distorção com suporte mais amplo | precisa duplicar e alinhar o fundo |
| WebGL | melhor lente, dispersão, fusão | só refrata o que está no canvas; custo e fallback próprios |

`assets/liquid-lens.js` gera o mapa de deslocamento a partir de largura, altura, raio e largura do chanfro, usando a lei de Snell sobre um perfil convexo para distribuir a curvatura. Continua sendo uma aproximação 2D.

```js
import { attachLens } from "./liquid-lens.js";
const detach = attachLens(element, { bezel: 26, strength: 44, blur: 1 });
// no cleanup do componente: detach();
```
Em React, chame dentro de `useEffect` e retorne `detach`. O elemento precisa ter a classe `m-glass m-liquid`. O módulo só ativa em Chromium, porque `@supports` pode aceitar `url()` num navegador que não o desenha, e nesse caso perderíamos também o blur.

Detalhes que quebram a lente:
- `color-interpolation-filters="sRGB"` é obrigatório: sem ele o cinza neutro do mapa desloca tudo.
- Cinza médio (128) significa "sem deslocamento"; R controla x, G controla y.
- O mapa precisa ter o tamanho exato do elemento. O módulo observa a largura e a altura e regenera.
- O deslocamento máximo é `strength / 2`. Mantenha-o abaixo de `bezel`; quanto maior a razão entre os dois, mais a imagem dobra e surgem laços nos cantos.
- Não anime tamanho com a lente ligada. Anime `transform`, ou desligue durante a transição.

### Peças sobrepostas e fusão
Camadas de vidro sobrepostas precisam de diferença clara de tint ou de tamanho; duas iguais viram névoa. Para fundir formas (efeito gota), use `feGaussianBlur` + `feColorMatrix` sobre **formas chapadas**, nunca sobre o texto.

## Legibilidade
- O vidro segue a **cena**, não só o tema: tint claro sobre foto escura vira cinza turvo. Use `.m-on-dark` no contêiner de cena sempre escura.
- Meça o contraste com o fundo mais desfavorável que pode passar atrás. AA: 4.5:1 no texto normal, 3:1 em texto grande e ícones essenciais.
- Falhou? Aumente o tint. Não use `text-shadow` para compensar.
- Em lente clara, limite o conteúdo a ícones e rótulos curtos.

## Fallbacks obrigatórios
- Sem suporte a `backdrop-filter`, ou com `html[data-leve]` no Aprovum: tint quase opaco.
- `prefers-reduced-transparency: reduce`: superfície opaca (suporte parcial entre navegadores).
- `prefers-contrast: more`: opaco e com borda sólida.
- `forced-colors: active`: borda de sistema.

## Performance
- O custo cresce com área × raio de blur. Um header e um menu, sim; vinte cards, não.
- Prefira peças pequenas para a lente e, em geral, até três visíveis.
- Não anime o raio do blur: faça crossfade de opacidade na camada do pseudo-elemento.
- Teste rolando a página com o vidro na tela, em celular mediano.
