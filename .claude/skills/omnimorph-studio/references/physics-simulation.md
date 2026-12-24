# Física e simulação

Curvas, molas por material, queda, corpo rígido e auditoria: `natural-motion.md`. Aqui ficam os princípios e o que cada motor realmente simula.

## Peso em cinco perguntas
1. **Quanto pesa?** Define a duração da aceleração. Pesado demora a sair e demora a parar.
2. **Onde se apoia?** Nada sobe sem empurrar algo para baixo.
3. **O que chega atrasado?** Pontas, tecido, cauda: 2 a 6 quadros.
4. **O volume se conserva?** Estica = afina. Se a massa crescer, mostre de onde veio.
5. **Como termina?** Assentamento: rígido vibra curto, mole oscila lento, enorme quase não oscila.

## Números úteis
- Queda livre: `t = sqrt(2h/g)`. De 2 m: 0,64 s, 15 quadros a 24 fps. Gigante parece gigante porque cai devagar: tempo cresce com `sqrt(escala)`.
- Mola amortecida: `a = ω²(alvo − x) − 2ζωv`. ζ = 1 sem oscilar; 0,5–0,7 orgânico; 0,2 gelatina. Assenta em ~`5/(ζω)`. Integre semi-implícito com 4 ou mais subpassos.
- Achatamento com volume: escala vertical `s`, horizontal `1/sqrt(s)`.
- Ricochete rígido: cada altura = `e²` da anterior (aço 0,6–0,8; madeira 0,4; barro 0).
- Câmera lenta altera o tempo de **tudo**, inclusive partículas e tecido.

## Comportamentos
| Fenômeno | Mostre |
|---|---|
| Elasticidade | deformação antes do deslocamento |
| Pressão | inchaço localizado, pele tensa mais lisa e brilhante, ruptura no ponto fino |
| Fragmentação | trinca → separação → rotação; pedaços grandes lentos, pó fino pairando |
| Colisão | compressão de 1 a 2 quadros, pó, reação do que foi atingido |
| Fluidez | fio que afina, gota que arredonda, onda que perde amplitude |
| Refração e dispersão | o fundo se deforma; franja de cor só em borda grossa |

## Simular ou animar?
- **Animar por regra** (o que os motores daqui fazem) quando o destino precisa ser exato: letra, marca, anatomia.
- **Simular** o secundário: poeira, respingo, tecido.
- **Híbrido:** simule livremente e, nos 15 a 20% finais, misture com o alvo. O motor de partículas já faz isso com uma mola que assume aos poucos.

Seja preciso ao relatar:
| Motor | O que é |
|---|---|
| `morph3d` (traços, volumes, blocos, letras) | movimento procedural com regras de peso; volume conservado em `volumes` |
| `letters[].physics` | corpo rígido simulado (Bullet): colisão, atrito, torque; letras contra letras, chão e caixas fixas |
| `actors[].physics` e `ground` em `sequence2d` | corpo rígido 2D simulado (Chipmunk): letras, lascas e obstáculos entre si |
| `liquids` em `sequence2d`, `blend` em `kinetic2d` | fusão de silhuetas com área conservada; não é fluido simulado |
| `debris` | balística exata com um quique e repouso; colide com um plano, não com letras nem entre si |
| `grains` | caminho em forma fechada, sem colisão |
| `particles.py` | integra forças; sem colisão entre grãos |
| líquido | tensão superficial imitada por união suave; não é fluido simulado |
