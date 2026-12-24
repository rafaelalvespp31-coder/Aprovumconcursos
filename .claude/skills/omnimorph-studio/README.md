# OMNIMORPH STUDIO

Skill do Claude Code para transformar um elemento visual em outro, com direção de arte e motores que rodam. `SKILL.md` é a operação; este arquivo é para quem instala e mantém.

## Instalar
Copie a pasta para `.claude/skills/omnimorph-studio/` do projeto, ou para `~/.claude/skills/` para ter em todos. Depois:
```bash
python3 -m venv --system-site-packages venv
venv/bin/pip install numpy pillow                  # 2D, tipografia explicativa, partículas, zoom
venv/bin/pip install pymunk                        # colisão entre letras e chão que racha, em 2D
venv/bin/pip install bpy                           # 3D (ou tenha o Blender instalado)
venv/bin/pip install opencv-python-headless        # texto em foto e vídeo
```
`ffmpeg` para juntar os quadros. `python3 scripts/detect_tools.py` diz o que falta.
Não depende do projeto Aprovum. Os exemplos usam Inter Bold em `/usr/share/fonts/opentype/inter/`: troque o campo `font` se a sua estiver em outro lugar.

## Usar
`/omnimorph-studio transforme a letra S em um dragão`, ou só peça a transformação.

## Rodar um exemplo
```bash
cd scripts
python motion_audit.py ../examples/typography/peso-queda.plan.json
python morph3d.py ../examples/typography/peso-queda.plan.json --out /tmp/q --scale 0.5 --samples 16
python sequence2d.py ../examples/typography/lago-rios.scene.json --out /tmp/q2
python kinetic_audit.py ../examples/explainer/tres-requisitos.film.json
python kinetic2d.py ../examples/explainer/tres-requisitos.film.json --out /tmp/q4 --scale 0.5
python narrate.py "Quem estuda todo dia aprende mais." --draft /tmp/rascunho.film.json
python ../examples/cinematic/make_worlds.py /tmp/z/worlds && cp ../examples/cinematic/olho-universo.journey.json /tmp/z/ && python infinite_zoom.py /tmp/z/olho-universo.journey.json --out /tmp/q3
ffmpeg -framerate 24 -i /tmp/q/%05d.png -pix_fmt yuv420p -crf 16 saida.mp4
```
Para usar todos os núcleos: rode `morph3d.py` N vezes em paralelo com `--shard 0/N` … `--shard N-1/N`. Se cair, repita: ele continua de onde parou.

## Estrutura
| Pasta | Conteúdo |
|---|---|
| `scripts/` | motores e auditores (tabela em `SKILL.md`) |
| `references/` | decisão e parâmetros, abertos sob demanda |
| `workflows/` | passo a passo por tipo de pedido |
| `templates/` | brief, storyboard/plano, câmera, prompt de produção, continuidade, auditoria |
| `examples/` | planos e cenas executáveis |

## Limites reais
- **Letra por traços (`rig`):** 90 a 98% da silhueta da fonte (Inter Bold: S 0,98; A 0,95; e 0,91). O "4" fica em 0,83. Contorno exato: `letters`, `surfaces` ou `volumes`.
- **Volumes:** a malha é refeita a cada quadro, então não borra pelo próprio movimento, e quina com chanfro menor que duas células fica pontilhada; suba `bevel` ou `res`.
- **Tipografia explicativa:** `narrate.py` acha relações por padrões do português e não entende o assunto; a direção é do Claude. Sem áudio transcrito, os tempos são estimados por sílabas. Não gera voz. Fontes variáveis são aceitas (`axes`), mas **não foram testadas**.
- **Diversidade:** o auditor mede repetição de técnica, não criatividade.
- **Simulado:** corpo rígido em `letters` (3D) e `physics` (2D). **Regra, não simulação:** líquido, tecido, grãos, estilhaços. Sem fogo, fumaça volumétrica ou mecânica articulada.
- **Filmagem:** um plano por vez, sem distorção de lente, com textura na superfície. Medido só em filmagem sintética com câmera conhecida (erro médio 0,13 px, máximo 0,34 px em 640×360); vídeo real de celular **não foi testado**.
- **Render:** Cycles em CPU leva de 5 a 30 s por quadro nesta escala. Com GPU, abra no Blender.
- After Effects, Cinema 4D, Houdini, Unreal, COLMAP e vídeo por IA entram como orientação, sem teste nesta skill.

## Extensão
**Filmes com vários planos, ritmo, som e câmera própria:** skill `omnimorph-motion-engine`, instalada ao lado desta.

O plano JSON é o contrato entre direção e motores. Movimento entra por `feel`, `ease`, `window`, `stagger` e `physics`; tempos normalizados em 0..1 sobre `meta.duration`. Um comportamento novo é uma linha em `FEEL` (`scripts/motion.py`).
