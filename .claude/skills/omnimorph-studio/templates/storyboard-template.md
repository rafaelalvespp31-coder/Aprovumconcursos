# Plano e storyboard

O plano JSON é a fonte única. O storyboard legível, quando pedido, sai dele. Tempos normalizados em 0..1.

```json
{
 "meta": {"title": "", "origin": "", "destination": "", "style": [""], "fps": 24, "duration": 6, "resolution": [1280, 720], "samples": 32},
 "concept": "por que esta origem contém este destino",
 "method": {"primary": "contour|strand|volumetric|liquid|particles|mechanical|environment", "secondary": [], "why": "",
            "rejected": [{"method": "", "why": ""}]},
 "identity": {"preserve": ["o que não muda, e até quando"], "allowed_changes": [""]},
 "correspondences": [{"from": "parte da origem", "to": "parte do destino", "why": "geometria ou sentido"}],
 "phases": [{"name": "", "start": 0, "end": 0.12, "what": "que geometria muda e como", "driver": "que força"}],
 "camera": [{"t": 0, "pos": [0, -10, 1.6], "target": [0, 0, 1.5], "lens": 60, "fstop": 8, "roll": 0, "move": "", "why": ""}],
 "impacts": [{"t": 0.6, "amount": 0.02, "why": ""}],
 "look": {"exposure": 0, "world": [0.03, 0.036, 0.05], "floor": {"color": [0.03, 0.033, 0.04], "roughness": 0.4},
          "lights": [{"pos": [-5, -6, 6], "power": 600, "size": [3, 3], "color": [1, 0.93, 0.82], "role": "principal"}]},
 "rig": "somente para strand_morph.py: ver references/3d-animation.md; nos outros métodos, remova"
}
```
Remova `rig` se não usar o motor 3D: o validador espera um objeto nesse campo.

## Prancha legível (uma linha por quadro-chave, 6 a 10)
| # | t | Quadro (o que se vê) | O que está mudando, em qual parte | Força | Câmera e lente | Material e luz | Som |
|---|---|---|---|---|---|---|---|
| 1 | 0,00 | | | | | | |

Se houver motor, troque a descrição pelos **stills de prévia** reais.
