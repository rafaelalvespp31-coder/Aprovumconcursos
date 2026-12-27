# Animação e rigging

## Fundamentos
- Tempo primeiro, em blocos (chaves `CONSTANT`); curvas depois; detalhe por último.
- Easing por peso: objeto pesado demora a sair e a parar. Pontas nunca lineares, exceto em rotação contínua e ciclos.
- Sobreposição: partes presas chegam depois da massa (3 a 6 quadros).
- Loop: o último quadro é o anterior ao primeiro, e a derivada também casa.

## API 5.x
`action.fcurves` não existe mais: `action.layers[].strips[].channelbags[].fcurves`. Use `common.fcurves_of(obj)` e `common.ease(obj, ...)`.
Driver é melhor que chave para movimento contínuo: `frame` em expressão é retomável e idêntico em qualquer máquina.

## Morph: transformação geométrica, nunca fade
| Caso | Técnica |
|---|---|
| mesma topologia | shape keys, com arco ou rotação para não encolher no meio |
| topologias diferentes, forma próxima | `Shrinkwrap` ou transporte de pontos numa malha comum, depois shape keys |
| topologias muito diferentes | SDF: interpole campos de distância em grade e extraia a malha por quadro |
| objeto → partículas → objeto | correspondência por transporte ótimo (`scipy.optimize.linear_sum_assignment` até ~5 mil pontos; acima, blocos) |

Material acompanha a forma: interpole parâmetros por atributo e por posição, com frente de transição. Fluxo completo em `workflows/3d-morphing.md`.

## Líquido suave sem simulação
Balanço em recipiente é soma de modos próprios. No benchmark, dois modos de slosh viraram shape keys dirigidas por seno com frequência ω² = g·k·tanh(k·h), desaceleradas 5 vezes por escolha artística. Volume conservado por construção, sem cache e com resultado previsível. Para respingo, quebra ou derramamento, use FLIP. Diga ao usuário qual dos dois foi usado.

## Rigging
1. Escala aplicada, frente em -Y, pose A ou T. 2. Hierarquia: raiz, quadril, coluna, membros. 3. Eixos de rolagem consistentes; joelho e cotovelo levemente dobrados para o IK saber o lado. 4. Pesos automáticos, depois correção: soma 1, no máximo 4 influências se for exportar para tempo real. 5. Corretivos por shape key com driver em ombro, quadril e punho.
- Teste com poses extremas em clay antes de texturizar.
- Exporte com `export_assets.py`: GLB leva skin e morph targets; FBX, só pele e animação assada.

## Texto e produto
Letra a letra: 2 a 4 quadros de defasagem, rotação antes da posição, parada com 3 a 5% de ultrapassagem. Produto: o movimento explica a função (abrir, encaixar, girar).
