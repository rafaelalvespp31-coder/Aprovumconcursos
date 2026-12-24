# Plano e storyboard

O plano JSON é a fonte única. O storyboard legível, quando pedido, sai dele. Tempos normalizados em 0..1.

```json
{
 "meta": {"title": "", "origin": "", "destination": "", "style": [""], "fps": 24, "duration": 6, "resolution": [1280, 720], "samples": 32, "motion_blur": 0.5},
 "concept": "por que esta origem contém este destino",
 "method": {"primary": "contour|sequence2d|strand|volumetric|liquid|spatial|blocks|particles|mechanical|environment|infinite-zoom", "secondary": [], "why": "",
            "rejected": [{"method": "", "why": ""}]},
 "identity": {"preserve": ["o que não muda, e até quando"], "allowed_changes": [""]},
 "correspondences": [{"from": "parte da origem", "to": "parte do destino", "why": "geometria ou sentido"}],
 "phases": [{"name": "", "start": 0, "end": 0.12, "what": "que geometria muda e como", "driver": "que força"}],
 "camera": [{"t": 0, "pos": [0, -10, 1.6], "target": [0, 0, 1.5], "lens": 60, "fstop": 8, "roll": 0, "move": "", "why": ""}],
 "materials": {"nome": {"color": [0.5, 0.5, 0.5], "roughness": 0.5, "feel": "stone|metal|rubber|fabric|water|sand|..."}},
 "impacts": [{"t": 0.6, "amount": 0.02, "why": ""}],
 "look": {"exposure": 0, "world": [0.03, 0.036, 0.05], "floor": {"color": [0.03, 0.033, 0.04], "roughness": 0.4},
          "lights": [{"pos": [-5, -6, 6], "power": 600, "size": [3, 3], "color": [1, 0.93, 0.82], "role": "principal"}]},
 "rig": "traços: references/3d-animation.md. Também: volumes, grains, surfaces, blocks, letters, projections. Remova o que não usar"
}
```
Remova `rig` se não o usar: o validador espera um objeto nesse campo. Cenas 2D (`sequence2d.py`) e viagens de escala (`infinite_zoom.py`) têm formato próprio e conferem a si mesmas com `--check`; o conceito e as correspondências continuam obrigatórios na sua resposta.

## Prancha legível (uma linha por quadro-chave, 6 a 10)
| # | t | Quadro (o que se vê) | O que está mudando, em qual parte | Força | Câmera e lente | Material e luz | Som |
|---|---|---|---|---|---|---|---|
| 1 | 0,00 | | | | | | |

Se houver motor, troque a descrição pelos **stills de prévia** reais.
