# Análise: confirmar o que o script supõe

## Câmera ou objeto

| O que se vê | Conclusão |
|---|---|
| Tudo, inclusive textura do fundo e bordas, se move junto | Câmera |
| O fundo fica, um elemento anda | Objeto |
| Camadas próximas andam mais que as distantes | Câmera com deslocamento (truck, crane, dolly): há paralaxe |
| Tudo cresce na mesma proporção, sem paralaxe | Zoom, ou escala do grupo inteiro |
| Próximo cresce mais que o distante | Dolly |
| Fundo liso | Indecidível pela imagem. Olhe sombras, reflexos e elementos cortados pela borda; se nada decidir, registre como hipótese e reconstrua do modo mais simples, já que o resultado visível é o mesmo |

`camera.py` nunca distingue pan de truck sem paralaxe. Ele dá também o ponto para onde a câmera avança: use-o como origem da transformação.

Rack focus: a nitidez migra de um plano a outro sem nada se mover; compare recortes dos dois planos no mesmo intervalo. Orbit: um lado do objeto aparece enquanto o outro some. Roll: horizonte gira. Movimentos combinados pedem as curvas de cada canal em separado, porque raramente começam juntos.

## Transições

Percorra a folha densa e responda: existe um quadro em que as duas cenas coexistem? Como elas se dividem?

| Evidência nos quadros | Transição |
|---|---|
| Troca total de um quadro ao outro | Corte |
| Corte com forma, posição ou direção coincidentes | Match cut |
| Corte no meio de borrão direcional nos dois lados | Whip pan, zoom ou spin com corte escondido |
| Cada pixel é de uma ou de outra, com fronteira que anda | Wipe, máscara, shape ou liquid (fronteira ondulada) |
| As duas imagens inteiras se deslocam coladas | Push ou pull |
| Mistura proporcional das duas | Dissolução |
| Um contorno passa por estados que não são de nenhuma das duas | Morph |
| A câmera entra em um elemento e a cena seguinte está lá dentro | Fly-through, seamless |
| Fragmentos levam a cor da cena anterior | Dissolução em partículas |
| 1 a 4 quadros com canais deslocados, blocos ou inversão | Glitch |

O teste automático só separa três famílias: máscara, mistura linear e transformação contínua. O nome exato vem daqui. Transição longa pode conter outra: um corte dentro de um zoom rápido, por exemplo.

## Transformações entre elementos

É a parte que mais se perde. Antes de reconstruir, registre a partir da folha densa:

1. Forma inicial, no último quadro em que ainda é reconhecível.
2. Dois ou três estados intermediários, com número do quadro.
3. Forma final, no primeiro quadro em que já é ela.
4. O que cada parte vira: qual ponta da letra vira qual ponta do objeto. Sem essa correspondência o morph sai torto.
5. Trajetória, escala, rotação e deformação do conjunto, com `track.py` em cada estado.
6. Sobreposição: a nova forma começa antes de a anterior terminar? Quantos quadros?

Se nenhum quadro mostra um estado intermediário, não é morph: é troca escondida por borrão, escala ou máscara. Refaça o truque, não uma transformação que não existe.

## Tipografia

1. Transcreva o texto exatamente, com caixa e acentos.
2. Pré-selecione candidatas pela classe: serifa ou não, geométrica, grotesca, humanista, condensada, slab, script. Olhe `a`, `g`, `R`, `Q`, `&` e os números.
3. Baixe de 8 a 20 com `fonts.py fetch` e ordene com `fonts.py match`, em um quadro parado e sem perspectiva.
4. Acima de 0,90 a correspondência é forte, mas confirme na folha gerada: fontes irmãs diferem em um detalhe. Entre 0,80 e 0,90 é parecida: amplie a lista. O script procura só entre as candidatas que você deu; ele não reconhece fontes comerciais que não estejam lá.
5. Fonte comercial: diga o nome provável, peça o arquivo e use a mais próxima enquanto isso, declarando a troca.

Peso e tamanho podem ser animados. Se a nota cai ao longo do tempo, meça em mais de um quadro.

Comportamento: por letra, palavra, linha ou bloco; ordem (esquerda, centro, aleatória); intervalo entre unidades; de onde vem (abaixo da linha de base com máscara, escala, desfoque, rotação); se o tracking abre ou fecha; e como sai, que muitas vezes não é o inverso da entrada. Uma borda parada enquanto a oposta anda indica máscara: na máscara a letra aparece inteira e cortada; na escala ela aparece esticada.

## 2D ou 3D

Refaça em 2D se a face visível nunca muda, a sombra é fixa e a perspectiva cabe em uma transformação CSS 3D. Use geometria real se aparecem lados novos, se o reflexo desliza sobre a superfície, se há refração, oclusão entre partes ou luz que muda com o ângulo. Na dúvida, compare o primeiro e o último quadro do giro.

## Cadência

`effective_fps` menor que o do arquivo significa animação em dois ou em três, ou captura de tela repetindo quadros. Quadros duplicados em intervalo irregular são defeito de captura, não estilo: não os reproduza, e diga isso. Na animação em dois intencional, quantize o tempo: `t = Math.floor(t * 12) / 12`.
