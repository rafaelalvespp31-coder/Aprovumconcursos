# Modelagem

## Escolha a técnica pelo que a câmera vai ver

| Objeto | Rota | Observação |
|---|---|---|
| Produto, máquina, arquitetura | Hard surface: base limpa, boolean, bevel, weighted normal | medidas reais em metros antes de qualquer detalhe |
| Corpo, animal, planta | Forma por dados (escaneamento, MRI, atlas CC0) ou escultura por campos/SDF, depois retopo | não tente "acertar" anatomia com ruído |
| Repetição (telhas, folhas, pedras) | Geometry Nodes ou numpy + instâncias | variação por peça: giro, escala, inclinação, tom |
| Relevo de superfície < 2 mm | normal/bump | > 2 mm e visível em silhueta: geometria ou displacement |
| Objeto distante | LOD com menos triângulos e a mesma silhueta | nunca plano com foto, se a câmera puder girar |

## Hard surface
- Boolean: cutter com espessura maior que o alvo, solver `EXACT` para faces coplanares. Depois aplique, `merge by distance` 0,0001 m, e confira com `validate_scene.py` (bordas abertas, normais).
- Bevel antes do Subdivision: 2 a 3 segmentos, largura entre 0,3% e 1% da menor dimensão. **Nenhuma aresta viva real existe**: sem chanfro não há brilho de borda, e o objeto parece CG.
- `Weighted Normal` depois do bevel elimina o sombreamento "inchado" em faces planas.
- Folgas entre peças (0,3 a 1 mm em produto) vendem a escala mais do que textura.

## Orgânico, escultura e anatomia
1. Procure geometria medida com licença aberta. O córtex do benchmark vem da superfície pial de uma ressonância CC0 (`3d-projects/the-living-brain/scripts/00_fetch_reference.sh`): sulcos reais, sem invenção.
2. Sem dados: blocagem com metaballs ou SDF em `scipy.ndimage`, extração por `skimage.measure.marching_cubes`, suavização de Taubin (preserva volume; a laplaciana encolhe).
3. Detalhe em três frequências, nesta ordem: massas, dobras, poros. Aprove cada uma em clay antes da próxima (`render_scene.py --clay`).
4. Vasos, raízes e galhos: cresça uma **árvore de nós compartilhados** (space colonization ou caminho mínimo) e suavize os nós da árvore. Suavizar cada polilinha separada abre buracos nas bifurcações. Afine o raio pela lei de Murray (r³ = Σ rᵢ³) e termine em ponta que mergulha na superfície, nunca em toco.
5. Declare o que é medido, o que é licença artística e o que foi inferido.

## Retopologia e subdivisão
- Malha que deforma: quads, loops em volta de olhos, boca e articulações, polos fora das dobras. Malha estática só precisa de sombreamento limpo.
- Quadriflow (`bpy.ops.object.quadriflow_remesh`) exige malha fechada; rode voxel remesh antes.
- `Subdivision`: **desligue `use_limit_surface`** em malha densa ou com vértices de alta valência. No benchmark, ligado consumiu 8,7 GB e derrubou o processo; desligado, 0,5 GB em 0,4 s.
- Low poly para tempo real: decimate por erro, normal map assada do high, silhueta conferida contra o céu.

## Displacement
- Grande escala: vértices deslocados em numpy, previsível e exportável. Fina: `Displacement` no material com `displacement_method = "BOTH"`.
- Displacement adaptativo (dicing) multiplica memória; estime com um border render antes.

## Procedural e Geometry Nodes
- `worldlib.py` gera alvenaria (`courses`, `stones`), telhas, árvores por space colonization, rochas, capim e texturas PBR em numpy, tudo com semente. `worldbpy.scatter()` instancia por Geometry Nodes com atributos `rot`, `scl` e `tone`.
- Repetição aparece por três sinais: mesma orientação, mesmo tom e mesma escala. Quebre os três.
- Semente fixa sempre; ruído com `dtype` e ordem de sorteio iguais em todos os LODs, para que a mesma pedra continue sendo a mesma pedra.

## Cabelo, pelo e tecido
- Pelo: objeto `Curves` + `Principled Hair` (melanina, rugosidade radial 0,2 a 0,4). Três camadas: subpelo, guarda, soltos. 1 a 3% de fios fora do lugar.
- Tecido: malha com densidade uniforme (~5 mm em close), simulação, e só depois espessura (`Solidify` 0,5 a 2 mm) e subdivisão. Costura e bainha são geometria.

## Tipografia 3D
Curva de texto com `bevel_resolution` ≥ 4 e chanfro de 2 a 6% da altura da letra. Converta em malha só no fim. Ajuste o kerning na frente e confira a 45 graus, onde a extrusão fecha os espaços. `create_scene.py` com `{"object": {"type": "text"}}` já entrega chanfro, material e luz.

## Prova de aceitação
Clay em cinco vistas (`inspect_views.py`): geral, close, lateral, traseira e em movimento. Um portão sem piso no topo passou por todas as vistas do chão e só apareceu na câmera aérea. **Se o usuário pode voar, inspecione de cima.**
