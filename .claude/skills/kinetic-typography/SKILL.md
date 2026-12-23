---
name: kinetic-typography
description: Tipografia cinética para VÍDEO — palavras que executam o próprio sentido, metamorfose de letras, texto 3D, tipografia procedural, legendas dinâmicas e tempo de leitura. Use quando houver texto em cena, título, legenda ou palavra-chave num vídeo. Para tipografia do site, use premium-typography.
---

# Kinetic Typography

A palavra **faz** o que diz. "LEMBRAR" se apaga e volta a crescer; "ERRO" é "ACERTO" visto de outro lado. Se o movimento serviria a qualquer palavra, é enfeite.

## Do sentido ao movimento
1. A palavra que carrega a frase (uma só). 2. Seu verbo ou propriedade. 3. Qual parte da letra pode executá-lo: contorno, contraforma, haste, peso, espaço, linha de base, superfície. 4. Estado final **sempre** legível e parado.

## Técnicas disponíveis
| Técnica | Como |
|---|---|
| Letra como campo de simulação | `glyphs.mask()` define onde o fenômeno vive (reação-difusão, fluido, partículas) |
| Metamorfose de contorno | `glyphs.outlines()` + reamostragem por arco |
| Texto no espaço 3D | quadriláteros projetados pela câmera (lab 08) ou texto do Blender com extrusão |
| Fonte variável | `font-variation-settings` por quadro em HTML; fontes em `@fontsource-variable/*` |
| Letra feita de peças | rasterizar em grade e distribuir objetos (lab 06) |

## Legibilidade (não negociável)
- Tempo parado mínimo: `0,3 s + 0,06 s × caracteres`, e nunca menos de 0,8 s. Título de uma palavra: 1 s.
- Corpo mínimo em 1080×1920: 56 px para legenda, 40 px para apoio. Em 1920×1080: 44 e 30.
- Contraste ≥ 4,5:1 contra o **pior** quadro do fundo, não a média.
- Legenda: até 2 linhas, ~32 caracteres por linha, quebra por sentido, sem palavra órfã.
- Área segura vertical: livre 220 px no topo e 420 px na base; 120 px à direita.
- Confira o ajuste do texto **medindo** (`measureText`), não supondo.

## Direção
No máximo duas famílias, com papéis distintos. Confirme acentos do português na fonte. Kerning óptico em títulos; algarismos tabulares em contagens. Sombra ou contorno só se o contraste não se resolver por composição.
