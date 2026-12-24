# Transformação de ambiente

Motor: `morph3d.py` com `blocks` (cidade, muro, plantação), `surfaces` (terreno, água), `volumes` (massas únicas) e `grains` (ar). Cobre ambientes estilizados ou construídos com muitas peças. Vegetação e arquitetura realistas: monte em Blender ou Unreal com malhas do usuário, ou use quadros-chave com vídeo por IA. Viagem entre lugares: `world-to-world.md`.

1. **Âncora:** algo não muda (horizonte, um rio, uma árvore, a posição do sol). Sem âncora, o espectador acha que cortou.
2. **Mapa de massas**, por profundidade: montanha ↔ arranha-céu, rio ↔ avenida, floresta ↔ quarteirão, nuvem ↔ nave. A silhueta do horizonte é o contorno que se transforma.
3. **Agente e frente:** o que espalha a mudança? Onda de luz, maré, raiz, sombra, estação do ano. Ela tem origem, velocidade e direção.
4. **Atraso por distância:** `atraso = distância à origem / velocidade`, mais variação pequena por elemento. Em `blocks`: `front` e `stagger`.
5. **Construir é sequência:** fundação → estrutura → fachada → luz → gente. Desconstruir: pele → estrutura → chão → vegetação. Escalar um prédio de zero a cem não é construir.
6. **Atmosfera** muda por último e unifica: cor do céu, névoa, partículas do ar, sombra.
7. **Escala humana** sempre visível (pessoa, pássaro, poste).
8. **Câmera:** crane ou fly-through **junto com a frente**, um pouco atrás dela.

**Economia:** três camadas (fundo pintado, meio instanciado, frente modelada). Só a camada por onde a frente passa precisa de detalhe.

**Para o universo ou o micro:** a passagem usa um elemento autossimilar (olho ↔ planeta, cidade à noite ↔ galáxia, folha ↔ delta de rio).
