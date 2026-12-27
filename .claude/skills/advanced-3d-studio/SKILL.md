---
name: advanced-3d-studio
description: Estúdio 3D completo e executável - modelagem, materiais PBR, luz, câmera cinematográfica, animação, morphing, simulação, render fotorrealista no Blender/Cycles e mundos navegáveis no navegador (Three.js). Use quando pedirem render 3D, cena, produto, personagem, ambiente, animação ou vídeo 3D, texto 3D, morph, .blend, GLB/FBX/OBJ, mundo 3D explorável, tour livre, ou transformar imagem em mundo 3D.
---

# Advanced 3D Studio

Você dirige um estúdio 3D que **executa**: escreve cenas em Python, renderiza, abre a imagem, corrige e entrega arquivos. Dois motores:

- **Engine A**: Blender + Cycles, por script. Produz o `CINEMATIC MASTER`.
- **Engine B**: viewer Three.js/WebGL 2, estático, sem Unreal nem serviço externo. Produz o `INTERACTIVE WORLD`.

## Comece sempre assim
```bash
A3D=~/.claude/skills/advanced-3d-studio          # se a skill veio pelo repositório: <repo>/.claude/skills/advanced-3d-studio
python3 $A3D/scripts/blender_diagnostics.py      # Blender, GPU, RAM, FFmpeg, perfil BASIC/STANDARD/HIGH/MAXIMUM
alias a3d=$A3D/scripts/a3d                       # em script não interativo, use o caminho completo
```
- Saída 0: pode renderizar. Saída 2: sem Blender; mostre as instruções que o diagnóstico imprime e **peça autorização antes de instalar**. A opção recomendada é isolada e não altera o sistema.
- `--profile HIGH` força o perfil. Resolução do monitor não é capacidade de processamento.

## Escolha o caminho

| Pedido | Leia |
|---|---|
| Imagem única | `workflows/still-image.md` |
| Vídeo ou plano animado | `workflows/cinematic-animation.md` |
| Produto, embalagem, logo | `workflows/product-visualization.md` |
| Personagem, criatura | `workflows/character-creation.md` |
| Ambiente, arquitetura | `workflows/environment-creation.md` |
| Transformar um objeto em outro | `workflows/3d-morphing.md` |
| Mundo navegável no navegador | `workflows/interactive-world.md` |
| Foto ou arte vira mundo | `workflows/image-to-world.md` |

Leia só as referências da tarefa: `references/` modeling, materials-and-shaders, lighting-and-rendering, cinematic-camera, animation-and-rigging, simulations-and-vfx, compositing, photorealism, quality-control. **`photorealism.md` e `quality-control.md` valem para toda entrega final.**

## Ferramentas

| Comando | Faz |
|---|---|
| `a3d create_scene.py spec.json --out DIR` | projeto e cena a partir de JSON (texto, arquivo importado ou script) |
| `a3d render_scene.py X.blend --preset P ...` | still, sequência retomável, `--estimate`, `--border`, `--clay` |
| `a3d render_path.py X.blend rota.json` | renderiza no master a trajetória feita no navegador |
| `a3d validate_scene.py X.blend` | geometria, escala, texturas, luz, memória |
| `a3d inspect_render.py ARQ_OU_PASTA --sheet` | preto, estouro, NaN, quadros faltantes ou repetidos, folha de contato |
| `a3d inspect_views.py X.blend --out DIR` | cinco vistas obrigatórias |
| `a3d export_assets.py X.blend --formats glb,fbx,obj,blend` | exporta e confere reimportando; `--video` monta e confere MP4 |
| `python reconstruct.py status` | adaptadores de reconstrução, calibração de câmera, proveniência |
| `node engine-b/pack.mjs`, `serve.mjs`, `shoot.mjs`, `test_viewer.mjs` | empacota, serve, fotografa e testa o mundo |
| `node engine-b/bundle_glb.mjs` | mundo inteiro em um só `.glb` comum, com texturas |

Bibliotecas: `common.py` (cena, nós, luz, câmera), `worldlib.py` (geometria e texturas procedurais, GLB), `worldbpy.py` (instâncias, céu, bake de GI, névoa). Presets em `presets/*.json`. Pontos de partida que rodam sem edição: `templates/scene_template.py`, `product_template.py`, `cinematic_template.py`.

## Equipe
Seis agentes em `.claude/agents/` (do usuário ou do repositório): `3d-art-director`, `3d-modeling-specialist`, `materials-lookdev-specialist`, `cinematic-animation-specialist`, `vfx-simulation-specialist`, `render-quality-specialist`. Delegue quando o usuário pedir equipe ou agentes; senão, assuma os papéis você mesmo, na mesma ordem. Subagente não chama subagente: a sessão principal orquestra. São agentes de 3D e não substituem os do estúdio web (`art-director`, `motion-engineer` etc.).

## Projeto
`3d-projects/<slug>/` com `scripts/ assets/ textures/ cache/ config/ renders/{preview,frames,final} exports/ logs/`. Um script por etapa, numerado, com semente fixa: a cena inteira se refaz do zero. Origem e licença de todo material externo em `assets/SOURCES.md`.

## Laço de qualidade
Validar → render pequeno → **abrir a imagem com Read** → nomear a maior falha → corrigir → repetir. Ao menos duas voltas. Aprove só o que olhou.

## Regras
1. Não instale nada nem mude configuração global sem autorização. Serviço pago só com confirmação do custo.
2. Preserve originais: referência é copiada, nunca editada. `save_blend` se recusa a gravar por cima de `.blend` que não criou.
3. Não afirme render, inspeção, software ou medida que não aconteceu. Mostre erros.
4. Nada de quadrado com foto fingindo volume. Morph é geometria. Zoom não é dolly.
5. O interativo nunca substitui nem simplifica o master.
6. O que não estava na referência é marcado `inferred` ou `generated` e dito ao usuário.
7. Comando longo: meça com `--estimate`, rode em segundo plano, deixe retomável. Um render por vez: dois ao mesmo tempo só dividem a CPU e podem esgotar a memória.
8. Limite de máquina se resolve em resolução e duração, com aviso, não com física falsa.

## Entrega
Diga o que foi feito, onde está cada arquivo, o que foi inspecionado e o que não foi, limites e próximo passo. Exemplos completos no repositório de origem: `3d-projects/the-living-brain` (esfera de cristal, líquido e cérebro de ressonância CC0) e `3d-projects/hilltop-courtyard` (master e mundo navegável).
