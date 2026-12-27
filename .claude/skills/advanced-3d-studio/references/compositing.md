# Composição e montagem

## Passes
EXR multicamada, 16 bits half, ZIP. Mínimo: Combined, Denoising (albedo, normal), Z, Vector, Cryptomatte objeto e material. Para ajuste de luz: um `Light Group` por fonte, e a soma dos grupos tem de reconstruir o Combined.

## Ordem no grading
1. Denoise. 2. Correções em **linear**: exposição, balanço, névoa por Z. 3. Glare com limiar acima de 1,0 e mistura de 3 a 8%. 4. Dispersão da lente ≤ 0,01. 5. View transform (AgX). 6. Curva final. 7. Grão fino (1 a 2%), sempre por último e variando por quadro.
O efeito que se nota demais está forte demais: corte pela metade.

## Compositor no Blender 5.x
Não há `scene.node_tree`. Crie um grupo `CompositorNodeTree` com `NodeGroupOutput`, atribua a `scene.compositing_node_group` e ligue `render.use_compositing`. Exemplo funcional em `worldbpy.aerial_haze`. Sem tela, `render.compositor_device = "CPU"`.

## Integração com foto ou vídeo
Case nesta ordem: perspectiva e horizonte (`reconstruct.py calibrate`), direção e dureza da sombra, nível do preto, temperatura, nitidez, grão. O original nunca é alterado: trabalhe em cópia.

## Montagem com FFmpeg
- `export_assets.py --video quadros/%04d.png --fps 24 --out final.mp4` gera H.264 `yuv420p`, CRF 15, `+faststart`, com BT.709 declarado, e confere com ffprobe.
- Cortes por concatenação de sequências; transição só quando a história pede. Fade não é morph.
- Áudio: só com material fornecido ou licença clara.

## After Effects
Sem AE instalado, entregue EXR ou PNG numerado e uma nota com fps, resolução e espaço de cor. Não afirme que existe projeto AE.
