# Materiais e luz

## Material também se transforma
Trocar a cor com um degradê uniforme é o dissolve dos materiais. Escolha uma lógica:

| Lógica | Como se vê | Bom para |
|---|---|---|
| **Migração** | o material da origem recua para bordas, placas e chifres | metal → ser vivo |
| **Brotamento** | unidades do novo material nascem uma a uma atrás da frente | escamas, penas, folhas, tijolos |
| **Erosão** | a casca lasca e revela o de baixo | pedra, tinta, ferrugem |
| **Mudança de fase** | rugosidade e transmissão mudam antes da cor | gelo, vidro, metal líquido |
| **Oxidação ou calor** | frente emissiva estreita, material novo atrás | metal, brasa, energia |

Ordem crível: **forma → rugosidade e relevo → cor → detalhe fino**. Emissão na frente de onda: estreita e discreta.

Transparência (`transmission`) pede `meta.bounces` 8 ou mais e algo atrás para refratar. Índice em `look.ior`.

O fundo de estúdio é uma parede curva atrás da cena. Se a câmera passar de uns 40° para o lado, use `look.floor.wrap: 270` (graus): ele dá a volta e a borda não aparece.

## Valores de partida (PBR)
| Material | metallic | roughness | Observação |
|---|---|---|---|
| Ouro acetinado | 1 | 0,25–0,35 | cor linear ~(0,83 0,52 0,17) |
| Cromo | 1 | 0,02–0,08 | só existe se houver o que refletir |
| Escama | 0,2–0,4 | 0,3–0,4 | `coat` 0,5; variação por escama; fresta escura |
| Pele, membrana | 0 | 0,45–0,6 | translucidez ou subsurface; contraluz obrigatória |
| Vidro | 0 | 0–0,05 | transmission 1, IOR 1,45–1,52; fundo com contraste |
| Líquido | 0 | 0–0,1 | água IOR 1,33; mercúrio é metal |
| Pedra | 0 | 0,7–0,9 | relevo em duas escalas |
| Concreto | 0 | 0,75–0,9 | poros e manchas; quina levemente gasta |
| Asfalto | 0 | 0,7–0,85 | luz rasante revela o grão; molhado: 0,1–0,3 |
| Madeira | 0 | 0,45–0,65 | veio na direção da peça, topo diferente da face |
| Areia, neve | 0 | 0,85–1 | relevo na escala da mão, sem quina viva |
| Gelo | 0 | 0,05–0,2 | transmission 0,8–1, levemente azul, fissura interna |
| Plástico premium | 0 | 0,3–0,5 | `coat` leve, borda chanfrada |

Cores de base são **lineares** no plano. Preto absoluto e branco puro não existem em matéria real: use 0,02 a 0,8.

## Luz
Defina o papel de cada luz antes da potência:
1. **Principal** lateral-alta: modela volume. De frente, achata.
2. **Recorte** longo e estreito: desenha a borda no metal. Faixas são melhores que pontos.
3. **Contraluz**: separa do fundo e atravessa membranas.
4. **Preenchimento**: ambiente fraco; sombra que respira.
5. **Chão**: sombra de contato. Sem ela, tudo flutua.

Metal reflete o ambiente: metal feio quase sempre é ambiente vazio. Use áreas grandes, não mais potência.

A luz pode acompanhar a virada (fria na origem, quente quando a vida entra), desde que o quadro de repouso da marca mantenha a cor real.

Render com AgX (padrão do motor) evita estouro. Para cor exata de marca, use `Standard` no plano que mostra o logotipo e confira o hex no PNG.
