# VFX com função

Um efeito existe para mostrar causa, peso, escala ou passagem. Preencha antes de incluir: **"este efeito mostra que ___"**. Sem resposta, sai.

| Efeito | Função legítima | Como fazer aqui | Exagero típico |
|---|---|---|---|
| Lascas e entulho | algo foi rompido; o material não some | `debris` em `texts[]`; `grains` com `gravity` | chuva constante |
| Rachadura | a força chegou antes da forma | `cracks` em `texts[]` | teia por toda a tela |
| Solo que estufa | há massa embaixo | `heave` | montanha |
| Poeira no ar | feixe de luz, escala, abandono | `grains` pequenos com `drift` e `vanish` | neve |
| Brilho | fonte de luz real na cena | `glow` no material: ilumina o entorno | halo em tudo |
| Gotas e respingo | tensão superficial rompida | `liquid.drops` em `volumes` | sem conservar volume |
| Ondulação | algo tocou a água | `ripple` em superfície `water` | círculos eternos |
| Luz projetada | a palavra vem de fora do objeto | `projections` | imagem chapada sem sombra |
| Desfoque de movimento | velocidade | `meta.motion_blur` 0,5; `meta.blur` no 2D | esconder animação ruim |
| Tremor de câmera | impacto de massa | `impacts` | tremer o plano todo |
| Profundidade de campo | dirigir o olhar | `fstop` por quadro-chave | tudo macio |
| Vento | força invisível | `letters.sway`, `blades`, `grains.swirl` | direções diferentes |

## Ordem de um impacto (24 fps)
antecipação 4–10 quadros → contato (o quadro mais claro) → compressão 1–2 → liberação: lascas e tremor juntos → pó 3–6 quadros depois → assentamento 12–30. Silêncio visual depois do impacto dá o peso.

## O que não está implementado
Fogo, fumaça volumétrica, água com respingo simulado, tecido e destruição com colisão entre peças. Opções: simular no Blender ou Houdini do usuário, usar elemento filmado com alfa, ou IA em trecho curto sem texto. Diga qual, e que não foi executado.
