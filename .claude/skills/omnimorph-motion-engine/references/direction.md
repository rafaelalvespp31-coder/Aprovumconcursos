# Direção: tempo, peso, câmera, emenda

## Tempo
- **Antecipação, ação, consequência.** O acento cai na ação; a consequência ocupa mais tempo que ela.
- **Câmera lenta** serve para mostrar algo que existe só por um instante. Entre 0,15x e 0,4x. Abaixo disso, parece parado: dê à câmera algo a fazer. Entre rápido e saia rápido.
- **Aceleração** (acima de 1,5x) atravessa o que já se entendeu.
- O relógio muda a velocidade de tudo na cena, molas inclusive, como em filmagem de alta velocidade. O que deve continuar em tempo normal (tremor de câmera, sombra, outra camada) vai em `channels`.
- **Música:** ancore de 1 a 3 acontecimentos por compasso. O ouvido perdoa imagem até uns 40 ms adiantada e percebe atraso antes disso. O detector acha batidas, não o "um" do compasso: confira `beat:0` com quem conhece a música, ou use `first`. Se o andamento sair pela metade ou o dobro, informe `bpm`.

## Peso
| Se | Use |
|---|---|
| está no ar | `throw`: altura e duração determinam a gravidade. Dois voos na mesma cena devem ter gravidades parecidas |
| é arrastado, pende, está preso | `spring` do que o puxa, com `hz` menor quanto mais pesado |
| bate | `throw` com `bounce`, e `kick` na câmera em `"voo.hit"`, curto e discreto |
| está vivo ou na mão | `noise`, quase imperceptível |
Consequência secundária vale mais que movimento principal elaborado: sombra que cresce, giro que continua depois do chão. Colisão entre corpos e chão que racha são do Studio (`physics2d`).

## Câmera
- Escolha o que o olho segue, depois o lado, depois a lente. Lente curta (24 a 35) aumenta; longa (70 ou mais) respeita a forma e comprime.
- `fill` 0,6 a 0,75 respira; acima de 0,85 oprime. Deixe espaço na direção para onde o sujeito olha (`place`).
- Volta em torno só quando há volume a provar. Até uns 45° por segundo em tempo normal.
- Mudar de assunto: outro `on` no quadro-chave seguinte. O antigo sai de quadro no meio do caminho.
- Fundo de estúdio acaba: para orbitar mais de uns 40° de cada lado, `"set": {"look.floor.wrap": 270}`.

## Emenda
| O que liga os planos | Tipo |
|---|---|
| a mesma forma, em outra matéria ou dimensão | `match` |
| energia, pressa, algo que foi arremessado | `whip`, na direção do arremesso |
| o próximo mundo está **dentro** deste | `dive` |
| alguém ou algo passa entre nós e a cena | `cover`, com forma que pertença a um dos planos |
| nada muda | `flow` |
| a ruptura é a ideia | `cut` |

- `match` iguala lugar, tamanho e velocidade do **contorno**. Cor e luz mudam no corte: caia numa batida ou aproxime as cores com `set`. No líquido, a mancha fundida pode diferir alguns pontos percentuais do contorno das peças.
- `dive` pede que o fundo de B seja a tinta de A; o `check` diz qual é. Prefira letra de traço grosso. O chão de B, se for finito, aparece inteiro no começo: escolha cena de fundo liso.
- `cover` em 3D não recebe a luz da cena: é um corpo desfocado rente à lente. Funciona por ser rápido.

## O que a auditoria mede, e o que não mede
Mede: salto de valor e de velocidade em relógio, câmera e camadas; pausa e volta não declaradas; sujeito cortado; passo por quadro; fundo que acaba; contrato de cada emenda; sincronia das âncoras. Contatos de `throw` e `kick` não são acusados. Não mede: gosto, clareza da história, se a música combina, nem colisões entre camadas.
