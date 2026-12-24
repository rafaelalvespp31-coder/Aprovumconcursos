# Câmera e cinematografia

A câmera é personagem: ela sabe o que vai acontecer e revela na hora certa. Cada quadro-chave do plano tem `why`; se o motivo for "ficar dinâmico", corte o movimento.

## Função → movimento
| O que o momento precisa | Movimento | Cuidado |
|---|---|---|
| Ler a origem | frontal, lente 60 mm ou mais, quase parada | não revele a profundidade antes da hora |
| Avisar que algo começa | dolly in lento | abaixo de 5% do quadro por segundo |
| Provar que é 3D | orbit de 20 a 50° | comece junto com o volume, não antes |
| Mostrar textura nascendo | macro ou extreme close-up com rack focus | siga a frente de onda |
| Dar peso | crane down, câmera baixa | mantenha o chão em quadro |
| Mostrar escala | dolly out ou crane up | espere a forma ser reconhecível |
| Acompanhar uma parte | tracking na ponta que lidera | espaço livre à frente do movimento |
| Trocar de mundo | fly-through ou FPV por um furo real da forma | o furo cresce até virar moldura |
| Esconder troca de técnica | whip pan, passagem em primeiro plano | 4 a 8 quadros, velocidade igual dos dois lados |
| Congelar o instante impossível | bullet-time: tempo a 5–10%, orbit constante | uma vez por peça |
| Vertigem, revelação | dolly zoom ou hyper zoom | sujeito com tamanho constante no quadro |
| Desequilíbrio | roll de 3 a 8° | volte a zero no assentamento |
| Profundidade em 2D | parallax em 3 ou mais camadas | velocidades proporcionais à distância |

## Lentes
14–24 mm exagera e ameaça; 35 mm é natural com ambiente; 50–60 mm neutro; 85–135 mm comprime e enobrece; macro para textura, com `fstop` baixo. Trocar de lente durante o plano muda a perspectiva: só com intenção.

## Coreografia com a transformação
- Câmera e forma não atingem o pico de velocidade juntas. Quando a forma explode em mudança, a câmera acalma.
- Orbite **contra** o sentido da deformação para mais energia, **a favor** para fluidez.
- Mantenha a parte que lidera em um terço do quadro e preveja o espaço que o destino vai ocupar (asas, torres).
- Impacto físico pode tremer a câmera: `impacts` no plano, amplitude pequena e queda em menos de 0,5 s.
- Não corte durante a transformação principal: o corte levanta a suspeita de troca. Corte antes ou depois.

- A trajetória tem aceleração contínua e não freia nos quadros-chave; `handheld`, ritmo e limites em `natural-motion.md`.

## Jornada contínua
Descreva cada movimento por oito valores (`templates/camera-plan.md`): intenção, partida, trajetória, velocidade, aceleração, desaceleração, profundidade atravessada, chegada. Na prática:
- **Um só gesto.** Encadeie até 4 movimentos em 10 s, e cada um nasce da inércia do anterior.
- **Freie só onde há algo para ler.** Entre leituras, a velocidade não cai a zero.
- **Atravessar** exige: vão maior que o plano próximo da lente, eixo reto 0,5 s antes e depois, e algo a ver do outro lado já visível pelo vão.
- **Rente à superfície:** altura da câmera de 5 a 15% da altura da letra, lente de 20 a 28 mm, alvo longe, nunca no chão logo à frente.
- **Densidade:** passe objetos próximos nas bordas; é a paralaxe que conta a velocidade.

## Transformação conduzida pela câmera
A câmera é a causa quando a forma só faz sentido de um lugar:
- **Alinhamento:** peças soltas em profundidades diferentes que, de um ponto, formam a palavra. Posicione cada peça na reta câmera → letra e escale pela distância.
- **Altura:** cidade vira palavra ao subir (`examples/spatial/cidade-palavra.plan.json`).
- **Travessia:** o anel que se abre era a letra (`examples/cinematic/fios-one-shot.plan.json`).
- **Aproximação:** `reveal: {"near": 3, "far": 7}` no texto espacial: ele responde à distância da lente.

## No plano
```json
{"t": 0.36, "pos": [4.6, -8.2, 2.3], "target": [0.45, 0, 1.95], "lens": 43, "fstop": 4, "roll": 0, "move": "orbit + dolly in", "why": "..."}
```
O motor passa pelos quadros-chave sem ultrapassar. Verifique em prévia os quadros **entre** as chaves: é ali que a cabeça sai do quadro.
