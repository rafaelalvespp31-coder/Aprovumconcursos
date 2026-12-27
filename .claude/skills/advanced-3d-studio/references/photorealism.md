# Fotorrealismo

Padrão exigido: a imagem resiste a um close e a uma volta completa. Esta página diz o que separa "3D bom" de "foto", na ordem de impacto.

## Ordem de impacto
1. **Luz com lógica.** Uma fonte dominante, rebatida e oclusão corretas. Metade do realismo.
2. **Escala e proporção** medidas. Porta 2,05 m; degrau 0,17 m; tijolo 5,5 × 11 × 23 cm.
3. **Geometria com volume**: pedra que mergulha na argamassa, telha com espessura, folha dobrada.
4. **Rugosidade variável** e imperfeição com causa: escorrido sob o capeamento, limo na face que não vê o sol, terra no pé da parede, desgaste onde a mão toca.
5. **Quebra de repetição** em orientação, tom e escala.
6. **Câmera real**: altura humana (1,6 m), lente plausível, exposição com alguma alta-luz estourada.

## Protocolo adaptativo
| Perfil (`blender_diagnostics.py`) | O que manter | O que cortar primeiro |
|---|---|---|
| BASIC | luz, proporção, micro-imperfeição | resolução, duração, blur por amostra |
| STANDARD | + SSS e vidro completos | displacement adaptativo |
| HIGH | + volume e cáusticas localizadas | nada visível |
| MAXIMUM | + 4K, geometria de folha e fibra | nada |
Corte resolução e duração, nunca a física da luz. Um still correto em 1080p vale mais que um vídeo 4K com cara de jogo.

## Proibido como resultado final
Visual genérico de videogame; superfície perfeitamente limpa; vegetação clonada; textura borrada; plano com foto no lugar de volume; luz sem origem; objeto que se desfaz visto de trás.

## Master e interativo
| | CINEMATIC MASTER | INTERACTIVE WORLD |
|---|---|---|
| Onde | Blender + Cycles | viewer Three.js |
| Geometria | pedra com 14 segmentos, folha modelada | LOD0 a LOD2 por setor, folha em cartão |
| Luz | path tracing | iluminação global assada + sol dinâmico |
| Arquivo | `.blend`, EXR | GLB meshopt, KTX2 |

Os dois saem da **mesma definição paramétrica** (`world_def.py`), em níveis diferentes. O interativo nunca é gravado por cima do master, e o master nunca é simplificado para caber no navegador.

## Conteúdo inferido
Partindo de imagem, só parte do mundo é observada. Todo objeto leva `observed`, `inferred` ou `generated` no manifesto (`reconstruct.py provenance`), e o relatório diz quais lados foram construídos por coerência.

## Armadilhas que já custaram um render
- Rocha com Voronoi puro parece bola de golfe: distorça o domínio antes.
- Cipreste em poucos cartões grandes parece alcachofra: muitos e pequenos.
- Madeira com mancha isotrópica parece couro de vaca: toda variação segue o veio.
- Telha com rotação de sinal trocado parece escama eriçada: confira a inclinação de perto.
- Pedra branca demais: calcário real tem base color 0,35 a 0,55.
