---
name: product-visualization
description: Vídeo 3D de produto — modelagem, material, macro, revelação, montagem e desmontagem, câmera e luz publicitária no Blender, com fidelidade ao produto real. Use para comerciais de produto físico, embalagem, perfumaria, eletrônicos ou objeto 3D em destaque.
---

# Product Visualization

## Fidelidade primeiro
- Produto real: peça fotos (frente, lado, detalhe), medidas e o arquivo do rótulo. Modele a partir delas e **compare lado a lado** antes de animar.
- Nunca redesenhe logotipo, rótulo, proporção, cor ou função. Rótulo entra como imagem original, sem gerar texto.
- Sem material de referência, produza forma genérica **sem marca** e diga que é genérica.

## Processo
1. **O gesto do produto:** o que só ele faz? (a tampa encosta, o líquido acende contra a luz). O vídeo gira em torno disso.
2. Modelagem com chanfro em toda aresta (`BEVEL`): aresta viva não reflete luz e denuncia o 3D.
3. Material com valores físicos (skill lighting-materials).
4. Luz construída **para este objeto**: uma faixa por aresta importante.
5. Câmera: 58 a 100 mm; macro com f/2,8–4 em escala real.
6. Revelação por causa: líquido que se reúne, prensa que abre, pano que cai, luz que varre. Fade não revela.
7. Quadro final: produto inteiro, com respiro, parado por pelo menos 1 s.

## Montagem e desmontagem
Separe por eixo real de montagem, na ordem real. Cada peça para com assentamento amortecido e um som próprio. Peça que atravessa outra reprova a cena.

## Base técnica
`rendering/blender_scene.py`: `reset`, `material`, `softbox`, `camera`, `key_camera`, `render`. Geometria que muda por quadro: atualize a malha em `before(f)`. Exemplos: lab 04 (líquido e tampa) e lab 05 (lapidação por casco convexo).

## Conferência
Silhueta legível em 200 px · nenhuma interseção · contato com o chão (sombra e reflexo encostam) · rótulo nítido e sem distorção · cor do produto igual à referência no quadro final.
