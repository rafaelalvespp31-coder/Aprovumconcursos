# Iluminação e render

Presets de luz em `presets/lighting_presets.json` (`common.make_light_rig(nome, alvo, raio)`): commercial_product, human_portrait, anatomy, architecture, cinematic_environment, macro, glass_and_liquid, metal, character, night.

## Método
1. Decida **de onde vem a luz na história** (janela, sol, painel). 2. Uma luz principal. 3. Meça o preenchimento em stops (retrato 2:1 a 4:1; dramático 8:1). 4. Contorno só onde a silhueta se perde. 5. Exposição pela câmera, não multiplicando todas as luzes.
- Tamanho aparente da fonte define a dureza. Sol: 0,53 grau.
- Temperatura por Kelvin (`common.kelvin`): principal e preenchimento separados por 800 a 2000 K.

## Superfícies que espelham
Você ilumina o **reflexo**, não o objeto. Numa esfera espelhada, a fonte aparece na bissetriz entre câmera e luz: painel perto da câmera vira mancha branca no centro. Ponha painéis dos lados e atrás, com borda em degradê (`soften_light`), e use bandeiras pretas para desenhar o contorno. Vidro claro: fundo iluminado com bordas escuras; vidro em fundo escuro: bordas claras.
O estúdio precisa envolver a cena (domo completo). Um plano de fundo aparece como retângulo na vista lateral e dentro da refração.

## Exterior
- Céu físico (`ShaderNodeTexSky`, `MULTIPLE_SCATTERING`) sem disco + lâmpada `SUN` separada: controla ruído e permite assar sol e céu em separado.
- Perspectiva aérea: névoa pela profundidade no compositor (`worldbpy.aerial_haze`), com a cor lida do próprio céu perto do horizonte. Volume real custa de 3 a 10 vezes mais; reserve para raios visíveis.

## Cycles
| Situação | Preset | Notas |
|---|---|---|
| forma | clay_preview | 16 a 32 spp |
| aprovar material | lookdev | 64 spp, metade da resolução |
| vidro e líquido | glass_still | transmissão ≥ 12, cáusticas refrativas, clamp indireto 10 |
| pele | skin_still | sem clamp direto |
| volume | volumetric_still | passo pequeno só no volume |
| animação sem GPU | animation_cpu | 24 a 64 spp + OIDN, meça antes |

- Denoise com passes de albedo e normal (OIDN `ACCURATE`). Textura fina que some indica poucas amostras, não denoise fraco.
- Animação: semente por quadro (`use_animated_seed`) ou o ruído fica "grudado" na tela.
- Vagalumes: clamp **indireto** entre 3 e 10. Clamp direto apaga brilhos legítimos.
- `render_scene.py --estimate` renderiza três quadros reduzidos e extrapola. Prazo só depois dessa medida.
- Memória: 1 milhão de triângulos ≈ 0,2 a 0,3 GB com BVH; textura 4K em 8 bits ≈ 64 MB.

## Sem GPU e sem tela
O compositor tenta abrir EGL e aborta: use `scene.render.compositor_device = "CPU"` (os presets já fazem isso). EEVEE precisa de contexto gráfico; use Cycles também nas prévias.

## Gerenciamento de cor
AgX com look `Medium High Contrast` é o padrão. EXR sai linear, sem look: aplique na montagem. Para casar com o three.js, veja `engine-b/viewer/materials.js`: o cinza médio está em 0,606 na escala logarítmica do three e em 0,4 na do Blender, então o pivô do contraste muda.

## Poça de luz ao lado do produto
Painel lateral baixo e alto como uma porta ilumina o chão ao lado do assunto e abre uma mancha branca no quadro. Reduzir `spread` não resolve: concentra a luz. Passe `stage=` a `make_light_rig()`: os painéis abaixo de 25 graus deixam de iluminar o cenário por light linking (`receiver_collection` com `EXCLUDE`) e continuam desenhando o contorno do vidro.
