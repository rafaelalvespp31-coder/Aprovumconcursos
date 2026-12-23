---
name: motion-master
description: Orquestra a produção de VÍDEO renderizado (mp4) do briefing à entrega — conceito, storyboard, implementação, render, auditoria e memória. Use quando o usuário pedir um vídeo, motion, reel, vinheta, comercial, abertura, animação ou "produção audiovisual". Não use para animação dentro do site; para isso valem gsap-motion, scroll-storytelling e immersive-webgl.
---

# Motion Master

Produz vídeo de verdade: o trabalho só termina com um arquivo renderizado e inspecionado. Motor em `.claude/motion-engine/` (chamado de `$E` abaixo).

## Antes de começar
1. `bash $E/setup.sh` se `$E/.venv` ou `$E/node_modules` não existir (containers novos).
2. `python3 $E/creative/studio.py memory` e `patterns`: o que já foi feito e o que está se repetindo.
3. Faltou algo **essencial** (mensagem, público, formato, produto real)? Pergunte só isso. O resto, decida e declare. Nunca invente função, dado, selo, preço ou depoimento.

## Fases
| # | Fase | Saída | Skill |
|---|---|---|---|
| 1 | Entendimento | mensagem em uma frase, emoção, ação esperada | creative-intelligence |
| 2 | Pesquisa | referências medidas, técnicas candidatas | reference-analysis |
| 3 | Concepção | ≥5 conceitos e seleção (`studio.py concept`) | creative-intelligence |
| 4 | Direção | paleta, tipo, luz, câmera, som, ritmo | video-art-direction |
| 5 | Storyboard | tabela de cenas com tempos e **a passagem** entre elas | narrative-transformation, camera-cinematography |
| 5b | Câmera protagonista, só nas cenas que o diretor marcou | `camera.md` + `track.json` aprovado em `camera/qc.py` | cinematic-camera-master (agente `cinematic-camera-director`) |
| 6 | Assets | lista: existe / produzir / pedir ao cliente | product-visualization |
| 7 | Implementação | cena executável | a especialidade da cena |
| 8 | Testes | 4 a 8 quadros-chave **olhados** antes do render longo | motion-quality-audit |
| 9 | Produção | mp4 completo com áudio | sound-design |
| 10 | Auditoria | `quality/audit.py` + leitura da folha de contato | motion-quality-audit |
| 11 | Refinamento | corrigir a causa e renderizar de novo | — |
| 12 | Entrega | vídeo, fonte, registro em `studio.py add` | — |

Specs em `docs/studio/projects/<slug>/`; fontes e renders em `$E/projects/<slug>/`. Carregue só as skills que a cena usa.

## Escolha da ferramenta (depois do conceito)
| A cena precisa de | Use |
|---|---|
| Luz física, vidro, tecido, corpo rígido, produto | Blender/Cycles por `bpy` (`rendering/blender_scene.py`) |
| Líquido 3D | `simulation/mpm_liquid.py` (o Mantaflow do `bpy` falha aqui) |
| Tipografia, interface, 3D estilizado, shader | HTML/Three.js/GLSL + `rendering/capture.mjs` |
| Simulação 2D, dados, processamento de imagem | Python/numba → ffmpeg |
| Speed ramp em vídeo já pronto | `camera/retime.py` (até ~1,5% da largura por quadro) |
| Filmagem: rastrear, trocar tela, compor | `simulation/planar_track.py` + OpenCV |
| Plano-sequência por vários cenários | plugin `plano-sequencia-motion`, se instalado |
| Imagem ou vídeo por IA | Runway: gasta créditos. **Só com autorização explícita e custo informado** |

## Custos medidos neste ambiente (CPU, 4 núcleos, sem GPU)
Cycles: 4 a 14 s/quadro em 960×540, conforme a cena, e ~11 s em 1280×720 (vidro). Teste em 50%, aprove, renderize em segundo plano, **um Cycles por vez**. O render é retomável: quadros existentes são pulados, então apague os que mudaram.

## Regras
- Não encerre em storyboard. Não diga "renderizado" sem o arquivo existir.
- Todo vídeo tem ao menos **um momento proprietário**: algo que só faria sentido para este conteúdo.
- Nomeie a técnica pelo que ela é: animação por curva não é "simulação".
- Marca e produto reais não se alteram. Preserve os originais.
