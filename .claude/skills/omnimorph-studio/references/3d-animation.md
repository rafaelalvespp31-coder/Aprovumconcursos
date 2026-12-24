# Morph 3D

## Motor de traços: `scripts/strand_morph.py`
```bash
PY=venv/bin/python   # com bpy; ou: blender -b --python strand_morph.py -- <argumentos>
$PY scripts/strand_morph.py plano.json --check                                  # malha inválida, saltos, chão
$PY scripts/strand_morph.py plano.json --out stills --frames 0,60,110,191 --scale .35 --samples 8
$PY scripts/strand_morph.py plano.json --out quadros --shard 0/4 --threads 1    # um processo por núcleo; retoma sozinho
$PY scripts/strand_morph.py plano.json --blend estado.blend --frames 120        # abrir e retocar no Blender
ffmpeg -framerate 24 -i quadros/%05d.png -pix_fmt yuv420p -crf 16 video.mp4
```
Referência medida (4 CPUs, sem GPU, 220 mil vértices): 7 s por quadro em 384×216 com 8 amostras, 1 thread. Estime o total com uma prévia antes de lançar o render. Quadros existentes são pulados: após mudar o plano, use outra pasta.

**Eixos:** X direita, Z cima, câmera em Y negativo. A letra fica no plano XZ, com a base em z=0.

### `rig.strands[]`
A ordem importa: o pai vem antes do filho.

| Campo | Significado |
|---|---|
| `id`, `rings`, `sides` | nome e resolução (corpo com escamas ~1100×180; membro 60×24) |
| `source` | nasce de um traço real: `shape` (`glyph:S` ou imagem), `stroke` (índice, ver `analyze_shapes --overlay`), `start` (`left/right/top/bottom`: ponta onde u=0), `height`, `depth`, `square` (12 = seção quase retangular), `x`, `y` |
| `attach` | brota de outro: `to`, `u` (posição no pai), `n` (−1 ventre a 1 dorso), `b` (lateral) |
| `path` | linha central final. Com `source`: absoluta. Com `attach`: relativa à raiz |
| `fold` | forma recolhida de onde o membro se desdobra |
| `radius` | `[u, dorsal, ventral, lateral]` por seção. **É aqui que se esculpe anatomia** |
| `landmarks` | `[[u_origem, u_destino], ...]`: as correspondências, em números |
| `window`, `stagger`, `direction`, `overshoot`, `anchor` | janela 0..1, atraso ao longo do traço, sentido, ultrapassagem, ponto que guia a posição |
| `mirror`, `repeat` | par simétrico em Y; fileira (`count`, `u`, `size`, `delay`) para cristas e dentes |
| `ground` | altura do pé: o membro se comprime ou estica para tocar o chão |
| `squash`, `bulge`, `life` | antecipação, onda de volume, movimento contínuo após a forma pronta |
| `material_from`, `material`, `tip` | material de partida, de chegada e da ponta (garra) |
| `surface` | `type: scales`, `around`, `height`, `min_pitch`, `window`, `stagger`, `belly` (0,72 = placas ventrais com o material da origem; 2 = sem placas), `mask` |
| `ref` | vetor que define o dorso; mude se o traço correr paralelo a Y |

`rig.membranes[]` estica pele entre trilhos (`rails`), que podem ser trechos de outro traço (`u: [0.42, 0.6]`). `rig.eyes[]` põe olhos com fenda. `rig.materials` traz `color` linear, `metallic`, `roughness`, `coat`, `accent` e `glow`.

### Método para anatomia convincente
1. Consulte referência real: onde está a massa, onde dobra, o que é fino. Não esculpa de memória genérica.
2. Marque os `landmarks` e só depois desenhe `path` e `radius`.
3. Silhueta primeiro: rode com `surface` desligada. Se não for reconhecível em preto, escama não salva.
4. Cabeça maior que o natural (10 a 20%): é onde o olho pousa.
5. Adjacências: cotovelo e joelho dobram em sentidos opostos; membro grosso na raiz.
6. **Apoio antes de altura:** a janela das pernas começa antes da subida do corpo.
7. Superfície por último, sempre atrás da frente de onda.

### Fidelidade da letra
O motor respeita o corte real dos terminais, mas arredonda quinas internas ao traço (B, M, logotipos angulosos). Marca com quinas vivas: quadros de repouso com o vetor extrudado original, e o rig só a partir da antecipação. Renderize o quadro 0 e compare antes de seguir.

### Quando não serve
Rosto humano, carro, produto maciço: use a receita volumétrica ou mecânica.

## Malhas prontas (GLB, OBJ, FBX)
- **Mesma topologia:** shape keys, ou `morphTargets` no three.js.
- **Topologias diferentes:** envolva uma na outra (Shrinkwrap com marcos, ou NICP) até ter a mesma malha; ou vá pelo volumétrico.
- Morph target linear encolhe rotações: acima de ~40° use osso ou alvo intermediário.

## Outras ferramentas
Confirme versão e instalação, e consulte a documentação oficial antes de escrever código.

| Ferramenta | Melhor uso |
|---|---|
| Blender | padrão local; Geometry Nodes para substituição progressiva; Cycles funciona sem GPU |
| Three.js / WebGL | interativo ou na página: `morphTargets`, vertex shader, raymarching de SDF. No app, siga `immersive-webgl` |
| Houdini | VDB morph, FLIP, RBD com restrições: melhor para volumétrico, líquido e fratura |
| Cinema 4D | MoGraph e campos: motion graphics e mecânico leve |
| Unreal | ambiente em tempo real, Niagara para partículas |
| After Effects | composição, morph de máscara, acabamento |

Se a ferramenta só existe no computador do usuário, entregue um script para ela, diga que **não foi executado** e o que verificar.

## Vídeo a partir do navegador
Em cena three.js, faça o tempo ser parâmetro (`render(t)`), não relógio. Capture quadro a quadro com Playwright e junte com ffmpeg. Gravação em tempo real perde quadros.
