# Workflow: criação de ambiente

Exemplo completo e executável: `3d-projects/hilltop-courtyard/` (master no Blender e versão navegável).

1. **Definição única** em `world_def.py`: relevo como função, construções por gramática, objetos, instâncias, colisores e lugares. Master e web leem o mesmo arquivo.
2. **Escala e história**: quem construiu, com que material, o que o tempo fez. As imperfeições saem daí.
3. **Relevo**: função contínua com caminhos cavados e platôs sob as construções; pesos de grama, terra e rocha por inclinação e umidade.
4. **Arquitetura** com volume: fiadas, aduelas, espessura de parede, batentes. Confira o que existe atrás e em cima.
5. **Vegetação** por regra ecológica (inclinação, distância do caminho, manchas), com variação por instância.
6. **Texturas**: `01_textures.py` (procedurais) ou escaneadas CC0.
7. **Luz**: céu físico + sol; névoa por profundidade; exposição pela fachada iluminada.
8. **Seis vistas**: geral, altura dos olhos, pátio, close, lateral, traseira. Corrija e repita.
9. **Versão interativa**: `workflows/interactive-world.md`.
