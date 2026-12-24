---
name: lighting-materials
description: Projeto de luz e materiais para VÍDEO — três pontos, contraluz, softbox, volume, reflexos, vidro, liquid glass, frosted, metal, tecido e líquido, em Cycles ou GLSL. Use ao iluminar uma cena 3D, criar vidro convincente ou quando a imagem parecer plana, plástica ou estourada.
---

# Lighting & Materials

Cada cena tem um projeto de luz escrito: **de onde vem, por que está ali, o que ela esconde**. Não reaproveite o mesmo arranjo entre vídeos.

## Luz
1. Comece no preto. Acenda **uma** luz e ache a forma do objeto.
2. Contraluz ou recorte separa do fundo; preenchimento fraco (1:4 a 1:8 em relação à principal) só se faltar informação.
3. Tamanho da fonte define a dureza; distância define a queda. Ajuste isso antes da potência.
4. Temperaturas opostas (quente e fria) dão profundidade; mais de duas viram enfeite.
5. Emissão só onde há causa (lâmpada, tela, calor). Glow não corrige luz ruim.
6. AgX dessatura altas luzes: cor saturada pede **menos** intensidade, não mais.

## Materiais que respondem à luz
| Material | O que o torna crível |
|---|---|
| Vidro / líquido | algo para refratar **atrás** dele; bordas escuras (campo claro) ou claras (campo escuro); absorção volumétrica para cor; IOR real (água 1,33; vidro 1,5; diamante 2,417) |
| Metal | não tem cor própria: desenhe **cartões** de luz para ele refletir |
| Tecido | micro-dobras vindas de simulação; brilho anisotrópico; espessura |
| Preto brilhante | só existe pelo reflexo do contorno |
| Papel | rugosidade ~0,8 e leve granulação |

Em Cycles, vidro exige `max_bounces` ≥ 10; com menos, fica preto.

## Vidro em interface (GLSL) — lab 09
Transparência com blur não é vidro. Ordem que funciona:
1. Forma por SDF; fusão por mínimo suave. 2. Perfil de **altura** arredondado na borda. 3. Normal pelo gradiente da altura. 4. `refract()` por Snell deslocando a leitura do fundo; IOR levemente diferente por canal (±0,02). 5. Fresnel + reflexo de céu + um especular. 6. Sombra projetada e cáustica fina na borda oposta à luz.

Texto sob o vidro continua legível: refração forte só na borda (~46 px em 1080), miolo quase plano. Fosco apenas quando o conteúdo de trás não importa.

## Conferência
Exposição em `audit.py`; histograma sem estouro involuntário; o objeto se separa do fundo em miniatura de 200 px; nenhuma borda de cartão de luz ou plano de fundo visível.
