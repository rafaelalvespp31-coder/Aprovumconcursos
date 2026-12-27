# Workflow: imagem para mundo

Entrada: uma ou mais imagens. Saída: `CINEMATIC MASTER` e `INTERACTIVE WORLD`. Profundidade aplicada em plano não é mundo.

1. **Abra a imagem** com a ferramenta de leitura. Copie para `assets/reference/` e não altere o original. Sem imagem, pare e peça.
2. **Ferramentas**: `python $A3D/scripts/reconstruct.py status`. Etapa sem modelo usa a rota incluída ou para com mensagem. Nunca simule saída de modelo.
3. **Grafo de cena** (`config/scene_graph.json`): por objeto, `id`, classe, polígono na imagem, medida provável, material, `provenance`, `evidence` e `regions`. Agrupe repetições como uma peça com instâncias.
4. **Câmera**: marque linhas de duas direções perpendiculares e uma medida conhecida (porta, degrau, pessoa); `reconstruct.py calibrate`. `reconstruct.py ground` posiciona em metros o que toca o chão. Sobreponha a câmera à foto e confira.
5. **Geometria por objeto**, com volume completo, na ordem: estrutura, elementos grandes, objetos, vegetação, detalhe. Várias fotos com sobreposição: COLMAP. Captura densa e uso só visual: gaussian splatting, que não dá malha, colisão nem relight limpos.
6. **Materiais**: classe pelo olhar, cor corrigida pela luz estimada, imperfeições da própria foto.
7. **Luz**: direção do sol pela sombra de um objeto vertical, dureza pela penumbra, céu pelo preenchimento.
8. **Prova de fidelidade**: render na câmera calibrada, lado a lado e em diferença com a foto. Só depois expanda.
9. **Regiões ocultas**: mesma gramática construtiva, mesmos materiais e desgaste. Marque `inferred` (há indício) ou `generated` (não há).
10. **Conferência**: `reconstruct.py provenance config/scene_graph.json`, cinco vistas e, no relatório, a lista do que não estava na foto.
11. **Versão navegável**: `interactive-world.md`.

Rosto, texto ilegível e interior não visto não podem ser recuperados: diga que são inventados ou deixe de fora.
