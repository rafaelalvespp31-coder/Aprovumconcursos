# Diversidade criativa

**A identidade se repete; a solução, não.** Identidade é paleta, fonte, traço, proporção. Solução é o que se transforma, por onde vai, em que ordem, vista de onde.

## Antes de cada cena, responda
1. O que está sendo dito, em um verbo? (dividir, faltar, crescer, ligar, entrar, comparar)
2. Que matéria da cena anterior pode **fazer** esse verbo?
3. Qual seria a solução óbvia? Descarte-a, a menos que a óbvia seja a mais clara e ainda não tenha sido usada.
4. Em que ela difere das duas anteriores, em pelo menos três destes eixos?

| Eixo | Exemplos de extremos |
|---|---|
| Transformação | recortar, desenrolar, dobrar, fundir, atravessar, crescer de medida |
| Caminho | reto, arco, órbita, sem sair do lugar |
| Ordem | leitura, do centro, das bordas, do ponto do golpe, aleatória |
| Entrada e saída | escrita, corte, dobradiça, cacos, borda, digitação |
| Câmera | parada, aproxima, afasta, acompanha, atravessa, gira |
| Composição | centro cheio, canto, coluna, horizonte, tela inteira |
| Ritmo e matéria | pedra, papel, gel, mola; 0,4 s ou 2 s |

Cor e velocidade não contam: mudar só isso é a mesma animação.

## O verbo escolhe o efeito
| A frase diz | Procure | Evite |
|---|---|---|
| são três, divide-se | o próprio número se parte | três cards que surgem |
| falta, sem, negado | a peça se solta; a linha se rompe | X vermelho que aparece |
| cresce, acumula | letras empilham como a coisa medida | barra genérica subindo |
| entrar, dentro, começar | a câmera entra pela forma | fade para a próxima cena |
| decidir, direção | algo se dobra e aponta | seta que pisca |
| ligar, depende de | o fio sai da palavra que causa | linha entre caixas |

Surpresa útil: o espectador não previu, mas entende na hora por quê. Se precisa de legenda, é só estranho.

## Matriz
`kinetic_audit.py filme.json --matrix matriz.md` preenche a matriz **a partir do que o filme faz**, não do que o plano promete, e compara todas as cenas entre si. Acima de 45% de semelhança com a cena vizinha, ou 58% com qualquer outra, é repetição. O aviso traz o que ainda não foi usado.

Repetir de propósito (assinatura, refrão, volta à frase inicial): escreva `repeat_why` no estado. "Ficou bonito" não é motivo.

Índice acima de 0,75 indica variedade; não indica qualidade. Variar por variar também reprova: cada `why` tem de dizer o que a cena explica.

Em peças de `sequence2d` ou `morph3d` com várias cenas, preencha a mesma tabela à mão (`templates/motion-diversity-matrix.md`).
