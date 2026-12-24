# Morphing universal: escolha, combinação e etapas

## Decisão
Responda em ordem; a primeira que servir costuma ser a certa.

1. **O texto precisa pertencer a uma parede, chão, paisagem ou filmagem?** → `spatial` (`spatial-typography.md`)
2. **Palavra ou desenho plano, com letras que agem umas sobre as outras?** → `sequence2d` (`typography-engine.md`)
3. **Um único desenho plano vira outro?** → `contour` (`2d-animation.md`)
4. **A origem é feita de traços e o destino tem membros, galhos ou pontas?** → `strand` (`3d-animation.md`)
5. **Massas compactas de topologia diferente, malha externa ou líquido?** → `volumetric` / `liquid` (`3d-animation.md`, volumes)
6. **Cidade, muro, painel, mosaico: muitas peças iguais?** → `blocks` (`spatial-typography.md`)
7. **Máquina, produto articulado?** → `mechanical` (receita abaixo)
8. **A viagem é de escala: célula, olho, galáxia?** → `infinite-zoom` (`infinite-scale.md`)
9. **Um vira muitos, muitos viram um, ou a ideia é memória, pó ou dado?** → `particles` / `grains`

Partículas em último lugar por hábito: elas resolvem qualquer par e por isso não dizem nada sobre nenhum. Precisam de um motivo dramático. E 3D não é promoção: ideia gráfica plana fica melhor, mais rápida e mais nítida em 2D.

## As oito famílias do briefing e o que as executa
| Família | Motor | Observação |
|---|---|---|
| A. Orgânica | `strand`, `volumes` | membros por traço; massas por volume |
| B. Mecânica | `blocks` para painéis e pistões; receita para dobradiças | sem motor de articulação pronto |
| C. Líquida | `volumes` com `liquid` | tensão superficial e gotas por regra, não simulação de fluido |
| D. Partículas | `particles.py` (2D, com física), `grains` (3D, dentro da cena) | |
| E. Geométrica | `morph2d.py`, `sequence2d.py`, `volumes`, `blocks` | |
| F. Material | `material_from` → `material` em traços, volumes, grãos; textos `inlaid`, `painted` | material sempre atrás da frente de forma |
| G. Ambiente | `surfaces` + `blocks` + `grains` + câmera | |
| H. Híbrida | tudo numa mesma cena `morph3d.py`, ou segmentos emendados | `workflows/hybrid-morphing.md` |

**Combinar:** um método conduz, os outros atuam em janela curta e local. Dois com o mesmo peso viram confusão.

## Várias etapas (A → B → C → …)
- `volumes[].stages` e `blocks[].stages` aceitam qualquer número de estágios; `moves` tem um a menos.
- `sequence2d` idem, por ator.
- `strand` vai de A a B. Para uma terceira forma, encadeie: outro plano cuja origem é a forma final do anterior, com a mesma câmera e luz na emenda (`continuity-engine.md`).
- Cada estágio intermediário precisa ser **nomeável** por 0,3 s ou mais. Se ninguém o reconhece, ele é só ruído: corte.
- Varie o motor da mudança a cada etapa (peso, calor, golpe, câmera). Quatro transições iguais viram protetor de tela.

## Encontrar correspondências
1. **Pontas livres** da origem → extremidades do destino (cabeça, cauda, mão, mastro).
2. **Maior massa** → tronco ou centro de gravidade.
3. **Furos** → olhos, vãos, janelas, rodas. Furo sem par precisa fechar em cena, com causa.
4. **Junções** → articulações.
5. **Direção de leitura** → direção do olhar ou do movimento.
6. **O que falta** no destino brota de uma parte já convertida, nunca do vazio.

Se nada casar, use uma **forma-ponte** que pertença aos dois (relógio → sol → olho) ou gire o objeto até a silhueta coincidir.

## Receita mecânica (sem motor pronto)
1. Separe o destino em peças rígidas com função (painel, eixo, trilho, dobradiça).
2. Aloque cada peça na superfície ou no miolo da origem. Peças da casca carregam a cor da origem.
3. Dê a cada uma **um grau de liberdade**: eixo ou trilho. Teletransporte e escala são proibidos.
4. Ordene: destravar → abrir → estender → girar → encaixar → travar. Uma peça só anda se a que a prende já saiu.
5. Verifique interpenetração nos quadros-chave (`mathutils.bvhtree`, `overlap`).
6. Aceleração breve, parada seca, 1 a 2 quadros de ricochete.

## Tornar a transformação única
- **Quem começa?** Um ponto dispara; o resto obedece com atraso.
- **Que força age?** Pressão, crescimento, calor, corrente, golpe, respiração. Uma só domina.
- **O que resiste?** A parte que demora mais dá peso e suspense.
- **O que sobra?** Um traço da origem no fim fecha o conceito.

Se trocar origem e destino não mudar nada no plano, ele é genérico: refaça.
