# Materiais e shaders

Presets prontos em `presets/material_presets.json` (`common.make_material(nome, overrides, scale)`): human_skin, animal_hide, clear_glass, crystal, chrome, gold, silver, rubber, plastic, wood, fabric, water, organic_tissue, ceramic, stone. São ponto de partida: ajuste contra referência, na luz da cena.

## Regras físicas
- Base color de dielétrico entre 0,03 e 0,80 linear. Carvão ~0,04, concreto ~0,30, neve ~0,80. Fora disso a iluminação global fica errada.
- `metallic` é 0 ou 1. Valor intermediário só em transição (ferrugem, tinta gasta).
- Rugosidade nunca constante: a variação de rugosidade é o que faz a superfície parecer tocada. Amplitude típica ±0,05 a ±0,15.
- IOR: água 1,333; vidro 1,50; cristal ao chumbo 1,55; pele 1,40; plástico 1,46 a 1,58; esmalte 1,52.
- Metais: `ShaderNodeBsdfMetallic` com `PHYSICAL_CONDUCTOR` (n, k medidos) quando a cor vem do metal; `F82` quando vem de referência visual.

## Micro-imperfeição em quatro camadas
1. **Tom**: variação larga de 5 a 10%. 2. **Rugosidade**: manchas de toque e limpeza. 3. **Relevo**: poro, veio, riscos com direção. 4. **Depósito**: poeira em faces para cima, sujeira em cavidades, desgaste em arestas (`Geometry > Pointiness` ou `Bevel` como máscara).
Riscos e poeira pequenos demais viram ruído do render: mantenha acima de 1,5 pixel na distância da câmera.

## Vidro e líquido aninhados
O Cycles não tem prioridade de dielétricos. Cada interface recebe o **IOR relativo** dos dois meios, e cada uma existe uma única vez:

| Interface | IOR | Normal aponta para |
|---|---|---|
| ar → cristal (casca externa) | 1,55 | fora |
| cristal → líquido (casca interna molhada) | 1,55 / 1,333 = 1,163 | **líquido** (invertida) |
| cristal → ar interno (casca interna seca) | 1,55 | ar interno (invertida) |
| líquido → ar (superfície) | 1,333 | ar |
| líquido → tecido submerso | especular com IOR / 1,333 | fora do tecido |

A casca interna é uma malha só: uma máscara pela altura do líquido troca o IOR entre seco e molhado. Não deixe líquido e vidro sobrepostos nem com folga de ar.
Absorção (`Volume Absorption`) dá a cor do meio; tinta no BSDF deixa o vidro com cara de plástico. Vidro sem absorção nem imperfeição parece uma bolha de sabão: acrescente marcas de dedo na rugosidade, poeira e alguns riscos.

## Subsurface
- `subsurface_method`: `RANDOM_WALK_SKIN` para pele em close; `BURLEY` atrás de vidro (cerca de 1,7 vez mais rápido no benchmark e sem o tom esverdeado que o random walk deu no tecido).
- Escala do raio em metros: pele ~(0,0037; 0,0014; 0,0007). Um objeto modelado 10 vezes maior precisa do raio 10 vezes maior.

## Custo
LOD por tipo de raio: `Light Path > Diffuse Depth > 0` troca o shader completo por um difuso simples. Economizou 20% sem diferença visível.

## Pele, tecido vivo, pelo
Pele: três escalas de relevo (poro, linha, ruga), rugosidade 0,35 a 0,55 menor na zona T, saturação mais alta onde o sangue passa (orelha, nariz, nós dos dedos). Tecido úmido: `coat_weight` 0,3 a 0,8 com rugosidade 0,05 a 0,12 e relevo próprio no coat.

## Texturas
- Cor em sRGB; rugosidade, metal, normal e altura em `Non-Color`. **PNG de 16 bits abre como linear no bpy**: defina o espaço de cor à mão.
- Densidade: ao menos 1 texel por pixel no close final. A 50 cm, com lente de 50 mm em 1080p, isso pede ~4000 px por metro.
- Padrão que se repete na tela: amostre duas vezes com giro e escala diferentes e misture por ruído de baixa frequência (o terreno do viewer faz isso).
- Escaneadas (Poly Haven, ambientCG) são CC0 e superam o procedural em close. Se a rede permitir, prefira; anote origem e licença em `assets/SOURCES.md`.

## API do Blender 5.x
`Material.use_nodes` está obsoleto (a árvore já existe). A saída do Noise é `Factor`. Use o auxiliar `common.Nodes`, que resolve soquetes por nome e falha com mensagem clara.
