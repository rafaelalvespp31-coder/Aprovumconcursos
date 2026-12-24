---
name: vfx-simulation
description: Simulação e efeitos visuais para VÍDEO — corpo rígido, tecido, líquido MPM, reação-difusão, partículas, shaders GLSL, geometria procedural, rastreamento planar, troca de tela e composição. Use quando a cena depender de física, efeito procedural ou integração de elemento digital em filmagem.
---

# VFX & Simulation

O efeito é consequência: algo o **causa** e ele **deixa marca** (sombra, reflexo, deslocamento, som). Sem causa, corte.

## O que existe e foi testado aqui
| Fenômeno | Ferramenta | Observação |
|---|---|---|
| Corpo rígido | Bullet no `bpy` | `substeps_per_frame` 40, iterações 60; depois **asse em chaves** para ter desfoque de movimento |
| Tecido | Cloth no `bpy` | malha ~170×100, colisão com auto-colisão; ~2 min para 110 quadros |
| Líquido 3D | `simulation/mpm_liquid.py` | MLS-MPM em numba; ~95 s para 55 mil partículas e 76 quadros |
| Reação-difusão | lab 03 | grade 640×360 |
| Rastreamento planar + pose | `simulation/planar_track.py` | SIFT + MAGSAC + fluxo óptico + PnP |
| Shader | GLSL via `capture.mjs` | WebGL2 em SwiftShader (CPU) |

**Não funciona:** Mantaflow (fluido e fumaça do Blender) falha no pacote `bpy` 5.3.1. EEVEE exige GPU. Fumaça volumétrica 3D não foi implementada: diga isso e proponha alternativa, sem fingir com sprites. Rotoscopia automática não há; use máscara por diferença ou manual.

## Método
1. Simule **pequeno e rápido** até o comportamento estar certo; só depois aumente a resolução.
2. Meça o que importa: quantos caíram, área viva, altura final, erro em pixels.
3. Partículas em grade perturbada, não aleatórias, e malha com resolução múltipla da grade: evita superfície granulada e moiré.
4. Fenômeno que precisa seguir um roteiro: **malha fechada** (o parâmetro persegue o alvo). Ache o ganho por varredura num recorte.
5. Tempo invertido é legítimo para controlar o estado final; declare.

## Composição sobre filmagem
Trabalhe em luz linear. Ordem: rastrear → limpar a placa → sombra → elemento → desfoque e grão iguais aos da câmera. Teste do olho: o elemento "escorrega"? Meça o tremor do rastreamento (meta: < 0,3 px por quadro). Sombra e oclusão convencem mais que o acabamento do objeto.
