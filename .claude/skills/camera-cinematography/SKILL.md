---
name: camera-cinematography
description: Direção de câmera virtual para VÍDEO — enquadramento, lente, trajetória, foco, dolly zoom, câmera na mão, movimentos impossíveis e loops contínuos em Three.js e Blender. Use ao planejar ou implementar qualquer movimento de câmera em vídeo renderizado.
---

# Camera Cinematography

A câmera é um personagem: ela **sabe**, **descobre** ou **esconde**. Antes da curva, complete: "a câmera se move porque ______". Sem resposta, câmera parada.

| Intenção | Movimento |
|---|---|
| Descobrir junto com o público | parte baixa e próxima, sobe quando a ação já começou |
| Dar peso | dolly lento com lente longa (70–100 mm) |
| Virar a compreensão | mudança de ponto de vista (órbita, vista aérea) |
| Instabilidade ou presença humana | câmera na mão de baixa amplitude |
| Compressão ou vertigem | dolly zoom |
| Ligar mundos | travessia por algo que já estava no quadro |
| Intimidade | macro com foco curto; rack focus troca o assunto |

**Quando a câmera carrega a cena** (aproximação extrema, drone ou FPV, volta de 360°, viagem entre cenários, speed ramp, impacto), use `cinematic-camera-master`: lá estão o plano medido e a auditoria. Esta skill cobre a câmera de apoio.

## Ferramentas
`.claude/motion-engine/camera/camera.js` (Three.js): `quintic`, `trapezoid` (aceleração e freada assimétricas), `rail` (velocidade constante por comprimento de arco), `dollyZoomFov`, `handheld` (determinística), `similarityPower` (loop de zoom infinito).
`rendering/blender_scene.py`: `key_camera(cam, pose, frames, focus)` grava posição, alvo, lente, roll e foco por quadro.

## Regras
- **Partida e parada** com aceleração nula. Freada mais longa que a arrancada (cerca de 1,4×).
- A câmera **reage**: parte 4 a 8 quadros depois da ação que a motiva.
- Uma ideia por movimento. Combine eixos só se servirem à mesma intenção.
- Interpole ângulo em quatérnio ou recalcule o alvo por quadro; nunca Euler solto. Na vista zenital o "para cima" é ambíguo: fixe-o.
- Escala e zoom se interpolam em **log**: `d = d0*(d1/d0)**u`. Linear acelera no fim.
- Alinhamento anamórfico pede lente longa (fov < 1°) só no instante da leitura.
- Desfoque de movimento de 180° (`--shutter 0.5`, `blur=.5`). Mais que isso parece defeito.
- Profundidade de campo: foco no olho do assunto, medido em metros da cena, não "no centro".

## Conferência
Folha de contato: o assunto está legível em **cada** quadro? O horizonte está onde deveria? Exporte as poses e procure saltos. Em loop, renderize o quadro N+1 e compare com o 1.
