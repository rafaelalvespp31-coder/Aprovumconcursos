# Letra ou logotipo → objeto, animal, símbolo

Exemplo resolvido: `examples/3d/s-to-dragon.plan.json`.

1. **Obtenha a forma real.** Fonte exata (`fc-list`) ou o SVG/PNG do cliente. Sem o arquivo do logotipo, esta é a única pergunta a fazer.
2. **Analise:** `analyze_shapes.py glyph:X destino.png --font F --overlay a.png`. Veja quantos traços, onde estão as pontas livres (círculo branco = u=0) e os furos.
3. **Encontre a leitura.** Olhe a letra girada, espelhada e em perspectiva, e pergunte o que ela já é:
   - S: serpente, pescoço, estrada, rio · A: montanha, tenda, compasso · C, G: garra, lua, onda · O: olho, sol, roda, planeta · Y, T: árvore, pássaro, martelo · M, W: serra, asas, coroa · I, L: torre, perna, farol.
   São pontos de partida: a melhor leitura vem do desenho específico da fonte.
4. **Escolha a rota:**
   - destino com corpo ou galhos, em 3D → `strand`: um traço principal vira a coluna; os demais viram membros; o que falta brota.
   - plano → `contour` com `morph2d.py`.
   - destino maciço ou malha pronta → `volumes`.
   - objeto de engenharia → `mechanical`: os traços viram chassis.
5. **Repouso:** ao menos 0,6 s de letra parada, frontal. Legibilidade antes de espetáculo.
6. **Trave a identidade:** curva, espessura e cor intactas até a antecipação. Compare o quadro 0 com `audit_frames.py --source glyph:X --font F`.
7. **Construa em camadas:** coluna → apoio → volume → superfície → extremidades → vida. Prévia a cada camada.
8. **Volta à marca:** se a peça termina no logotipo, projete a volta com outro ritmo (mais curta e decidida); o último quadro é o arquivo original.

**Palavra inteira:** em 2D, `typography-to-illustration.md`. Em 3D, uma protagonista; as vizinhas reagem (tombam, abrem espaço, viram chão).
