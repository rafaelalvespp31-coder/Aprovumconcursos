# Workflow: visualização de produto

1. **Medidas**: peça desenho técnico, STEP convertido ou três fotos com régua. Sem medida, declare a escala como estimada.
2. **Marca**: use só logotipo, nome e cor fornecidos. Nada de marca inventada na embalagem; deixe a área limpa.
3. **Modelagem**: silhueta, linhas de partição, chanfros reais, folgas, rosca e espessura de parede. Vidro tem duas superfícies.
4. **Material por peça**, com amostra ou foto como alvo. Líquido: tabela de interfaces em `materials-and-shaders.md`.
5. **Luz**: `commercial_product`, `metal` ou `glass_and_liquid`. Desenhe o reflexo, depois a exposição. Painel com degradê.
6. **Lente** de 70 a 100 mm, f/8 a f/16. Rótulo reto pede câmera na altura do rótulo.
7. **Conjunto mínimo de vistas**: herói a 3/4, frente, detalhe do acabamento, traseira. Opcional: giro de 96 quadros.
8. **Verificação**: rótulo legível a 100%, sem moiré; cor da marca conferida com view transform `Standard` se a fidelidade for contratual (AgX desloca cores saturadas: avise).
9. **Entrega**: stills, giro em MP4, GLB com até 150 mil triângulos para web, `.blend`.

Ponto de partida com vidro, líquido e metal: `templates/product_template.py --turntable 96`.
