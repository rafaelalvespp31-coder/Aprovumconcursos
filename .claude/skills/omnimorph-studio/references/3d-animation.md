# Morph 3D

`scripts/morph3d.py` lê um plano e junta na mesma cena, com a mesma câmera e luz, o que ele pedir: `rig` (traços), `volumes` (massas e líquidos), `grains` (grãos) e tipografia espacial (`surfaces`, `blocks`, `letters`, `projections`: ver `spatial-typography.md`). Materiais em `materials` no topo do plano (ou em `rig.materials`); fonte em `font` (ou `rig.font`).

`meta.motion_blur` (obturador, 0,5 = 180°) liga o desfoque real de câmera e de objeto. Em `volumes` a malha é refeita a cada quadro, então ali só a câmera borra.

## Rodar
```bash
PY=venv/bin/python   # com bpy; ou: blender -b --python morph3d.py -- <argumentos>
$PY scripts/morph3d.py plano.json --check                                  # malha inválida, saltos, chão
$PY scripts/morph3d.py plano.json --out stills --frames 0,60,110,191 --scale .35 --samples 8
$PY scripts/morph3d.py plano.json --out quadros --shard 0/4 --threads 1    # um processo por núcleo; retoma sozinho
$PY scripts/morph3d.py plano.json --blend estado.blend --frames 120        # abrir e retocar no Blender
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
| `target` | destino que também é traço de uma forma (`shape`, `stroke`, `start`, `height`, `x`, `y`…) ou curva livre (`path`, `radius`); `source` aceita os mesmos dois formatos. Serve para letra → letra e fio → letra |
| `attach` | brota de outro: `to`, `u` (posição no pai), `n` (−1 ventre a 1 dorso), `b` (lateral) |
| `path` | linha central final. Com `source`: absoluta. Com `attach`: relativa à raiz |
| `fold` | forma recolhida de onde o membro se desdobra |
| `radius` | `[u, dorsal, ventral, lateral]` por seção. **É aqui que se esculpe anatomia** |
| `landmarks` | `[[u_origem, u_destino], ...]`: as correspondências, em números |
| `thicken` | expoente do engrossamento: 1 acompanha o movimento; 6 a 10 mantém o fio fino até quase chegar, para fios que cruzam a lente |
| `window`, `stagger`, `direction`, `overshoot`, `feel`, `ease`, `anchor` | janela 0..1, atraso ao longo do traço, sentido, ultrapassagem, ponto que guia a posição |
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
O motor corta traços nas quinas vivas e respeita o corte real dos terminais, mas não é o vetor original (números em `typography-engine.md`). Marca: quadros de repouso com `letters` ou o vetor extrudado, e o rig só a partir da antecipação. Renderize o quadro 0 e compare antes de seguir.

## Volumes: `volumes[]`
Massas de qualquer topologia, líquidos, malhas externas, quantos estágios quiser. **O volume é conservado por construção**: nada murcha no meio.
```json
{"id": "v", "res": 96,
 "stages": [{"shape": "glyph:A", "height": 3, "depth": 0.7, "at": [0,0,1.6], "bevel": 0.05, "material": "laca"},
            {"sphere": 1.1, "at": [0,0,1.6], "material": "mercurio"},
            {"mesh": "busto.glb", "height": 3, "at": [0,0,1.6], "material": "bronze"}],
 "moves": [{"window": [0.1, 0.45], "front": "down", "stagger": 0.5, "liquid": {"ripple": 0.05, "drops": 6, "reach": 0.8}},
           {"window": [0.5, 0.9], "front": "up", "stagger": 0.4}]}
```
`profile`: `extrude` ou `inflate` (almofadado, a partir da silhueta). `front`: de que lado a mudança avança. Malhas: OBJ, STL, PLY, FBX, GLB. Detalhe menor que `altura / res` some; `res` 128 custa bem mais que 96. Textura fina não migra: use material uniforme.

## Grãos: `grains[]`
Origem fora do quadro: `"box": [[…],[…]], "soft": true` dá uma nuvem densa no meio e rala na borda. Caixa comum visível parece um cubo parado no ar.

`source` e `target` em `shape`, `box` ou `sphere`; `count`, `size`, `window`, `stagger`, `front`, `swirl`, `gravity`, `drift`, `fade`, `vanish`, `material_from`, `material`. Caminho em forma fechada, sem colisão. Sem `target`, são poeira do ambiente.

## Malhas prontas (GLB, OBJ, FBX)
- **Mesma topologia:** shape keys, ou `morphTargets` no three.js.
- **Topologias diferentes:** `volumes` (perde textura), ou envolva uma na outra (Shrinkwrap com marcos, ou NICP) até ter a mesma malha.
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
