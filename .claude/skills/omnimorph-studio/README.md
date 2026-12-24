# OMNIMORPH STUDIO

Skill do Claude Code para transformar um elemento visual em outro com direção de arte e motores executáveis. As instruções de operação estão em `SKILL.md`; este arquivo é para quem mantém a skill.

## Usar
No Claude Code: `/omnimorph-studio transforme a letra S em um dragão`, ou só peça a transformação.

Dependências: Python 3 com `numpy` e `Pillow` (2D e partículas); `bpy` ou Blender (3D); `ffmpeg` (vídeo).

## Reproduzir o exemplo
```bash
python3 -m venv --system-site-packages venv && venv/bin/pip install numpy pillow bpy
P=.claude/skills/omnimorph-studio
venv/bin/python $P/scripts/strand_morph.py $P/examples/s-to-dragon.plan.json --out quadros --scale 0.5 --samples 16
ffmpeg -framerate 24 -i quadros/%05d.png -pix_fmt yuv420p -crf 16 dragao.mp4
```
O plano aponta para a fonte Inter Bold em `/usr/share/fonts/opentype/inter/`; ajuste `rig.font` se ela estiver em outro lugar.

## O que existe de fato
| Motor do briefing | Implementação |
|---|---|
| Morph 2D | `scripts/morph2d.py` |
| Morph 3D | `scripts/strand_morph.py` (formas feitas de traços); receita volumétrica para o resto |
| Particle morph | `scripts/particles.py` |
| Liquid, mechanical, environment | receitas técnicas em `references/` e `workflows/`, sem motor empacotado |

Limites conhecidos: a letra 3D reproduz de 92% a 98% da silhueta original (medido em S, Y, A, O, R, T, K, M, e, & da Inter Bold), com quina em ângulo reto dentro de um mesmo traço levemente arredondada (B, M); o motor 3D não tem desfoque de movimento, as formas maciças (rosto, carro) não são o caso dele, e After Effects, Cinema 4D, Houdini e Unreal entram só como orientação, sem teste nesta skill.

## Contrato com o futuro OMNIMORPH MOTION ENGINE
O plano JSON é a interface. O Studio decide **o que vira o quê** (`concept`, `correspondences`, `identity`, `method`, `rig`, `look`). O Motion Engine poderá assumir `phases`, `camera`, `impacts` e, nos strands, `window`, `stagger`, `overshoot`, `squash`, `bulge` e `life`, sem tocar no resto. Tempos sempre normalizados em 0..1 sobre `meta.duration`.
