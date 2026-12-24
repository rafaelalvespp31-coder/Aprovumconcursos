# Híbrido: 2D, 3D, tipografia e VFX na mesma peça

1. **Por que mudar de linguagem?** A troca de dimensão precisa significar algo (o desenho acorda, a ideia vira produto). Senão, escolha uma.
2. **Mapa de camadas:** para cada trecho, o que é 2D, o que é 3D, o que é filmado, e **quem manda na câmera**. Só um manda.
3. **Rotas testadas aqui:**
   | De → para | Como |
   |---|---|
   | 2D → 3D | último quadro do 2D = primeiro still do 3D com câmera frontal, lente 85 mm ou mais, mesma cor. O volume se revela quando a câmera sai do eixo (`2d-to-3d.md`) |
   | 3D → 2D | o inverso: câmera volta ao eixo, luz achata, e o 2D assume |
   | Filmagem + 3D | `track_plane.py --pose` → `morph3d.py` com `look.plate` e superfície `catcher` |
   | Filmagem + 2D | `track_plane.py` direto |
   | Quadros de qualquer motor dentro de outro mundo | pasta de quadros em `infinite_zoom.py` |
   | Traço + volume + grãos + texto | um só plano `morph3d.py` com `rig`, `volumes`, `grains`, `surfaces` |
4. **Transformação múltipla:** no máximo um método principal por fase. Sobreponha a cauda de um com o começo do outro.
5. **Unidade:** grão, contraste e temperatura iguais no final. Aplique a mesma correção a todos os trechos no `ffmpeg` (`eq`, `noise`), não um por um.
6. **Emendas:** `references/continuity-engine.md`.
