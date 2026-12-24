# OMNIMORPH MOTION ENGINE

Segunda skill do par. O **OMNIMORPH STUDIO** cria a transformação; esta a transforma em filme: quadros-chave, câmera, timing, física e continuidade entre planos, com som.

## Instalar
Coloque `omnimorph-motion-engine` e `omnimorph-studio` (2.3.0 ou mais nova) **lado a lado** em `~/.claude/skills/` ou em `.claude/skills/` do projeto.

| Para | Instale |
|---|---|
| Tudo em 2D | `pip install numpy pillow` |
| Cenas com colisão ou chão que racha | `pip install pymunk` |
| 3D | `pip install bpy` |
| Som, MP4 e vídeo como fonte | `ffmpeg` |

`python3 scripts/selftest.py` confere a instalação 2D. Os exemplos usam a fonte Inter em `/usr/share/fonts/opentype/inter/`; troque `font` se ela estiver em outro lugar.

## Ver funcionando
```bash
cd omnimorph-motion-engine
python3 examples/make_track.py                                  # cria as trilhas dos exemplos
python3 scripts/engine.py check  examples/travessia.motion.json
python3 scripts/engine.py render examples/travessia.motion.json --out /tmp/tv --scale .5 --mp4 /tmp/travessia.mp4
python3 scripts/engine.py desk   examples/travessia.motion.json --frames /tmp/tv --out /tmp/mesa.html
```
- `travessia`: quatro cenas 2D do Studio num filme só (match, dive, cover), em 108 bpm.
- `queda-do-s`: um S plano cai, quica e vira o S de ouro em 3D, que vira dragão; o relógio quase para enquanto a câmera dá a volta. Precisa de `bpy`; em 4 núcleos sem GPU, conte com dezenas de minutos.

## Peças
| Arquivo | Faz |
|---|---|
| `scripts/engine.py` | comandos, auditoria, render em paralelo e retomável |
| `scripts/channels.py` | curvas, mola, voo, impulso; detector de trancos |
| `scripts/shots.py` | planos, relógio, camadas, câmera; ponte com cada motor do Studio |
| `scripts/joins.py` | emendas e seus contratos |
| `scripts/beats.py` | andamento e batidas |
| `scripts/desk.py`, `desk.html` | mesa de animação no navegador |
| `scripts/selftest.py` | 26 provas, 16 delas de filmes errados que precisam ser reprovados |

`engine.py bake` exporta todos os canais quadro a quadro em JSON, com a folha de tempos (batidas, contatos, emendas): serve para sonorizar ou levar o movimento a outro programa.
