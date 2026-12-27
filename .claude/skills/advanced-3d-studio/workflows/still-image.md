# Workflow: imagem estática

1. **Pedido em uma frase**: assunto, intenção, formato, uso. Falta algo que muda o resultado? Pergunte uma vez; o resto, decida e registre.
2. **Diagnóstico**: `python3 $A3D/scripts/blender_diagnostics.py`. Use o perfil para resolução e amostras.
3. **Projeto**: pasta própria. Assunto simples: `a3d create_scene.py spec.json --out 3d-projects/<slug>`. Assunto próprio: copie `templates/scene_template.py` para `<projeto>/scripts/`.
4. **Forma** em clay: `a3d render_scene.py cena.blend --clay --samples 16 --res 640x360 --out renders/preview/clay.png`. Olhe. Ajuste proporção e silhueta antes de qualquer material.
5. **Câmera**: teste duas lentes e três alturas em clay; escolha uma e diga por quê.
6. **Luz** ainda em clay: uma principal, preenchimento, contorno se preciso.
7. **Materiais**: preset, depois micro-imperfeições. Recorte de teste a 100% com `--border 0.4,0.4,0.6,0.6`.
8. **Controle**: `validate_scene.py`, render de teste, `inspect_render.py`, leitura da imagem, correção da maior falha. Mínimo de duas voltas.
9. **Final**: preset `product_still`, `glass_still`, `skin_still` ou `volumetric_still`, PNG 16 bits e EXR se houver composição.
10. **Entrega**: `renders/final/`, `.blend` com `export_assets.py --formats blend`, e o relatório do que foi verificado.

Critério de saída: a imagem ampliada a 100% resiste em três pontos sorteados, e alguém consegue dizer de onde vem a luz.
