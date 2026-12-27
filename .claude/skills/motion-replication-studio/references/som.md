# Som

## Ler

`audio.py` mede tempo, energia e espectro. Ele não reconhece música nem escuta: os rótulos são candidatos. Confirme com `analysis/sheets/auto_audio_spectrum.png` e com a imagem:

| No espectro e no envelope | Provável |
|---|---|
| Mancha larga que sobe e desce em 0,2 a 0,6 s | Whoosh |
| Ataque seco com energia abaixo de 150 Hz | Impacto; com cauda longa, bass drop |
| Mancha que cresce por 1 s ou mais até um corte | Riser |
| Traço vertical fino e curto | Clique, tick |
| Linhas horizontais finas que decaem | Metálico, sino, nota |
| Blocos picotados | Glitch |
| Repetição regular de baixo e alto | Batida da música |

O auge de um whoosh costuma cair no meio do movimento, e o impacto no quadro em que o elemento para. Se `audio.json` mostra um deslocamento constante entre som e imagem, isso é intenção ou atraso de captura; preserve e registre.

BPM com confiança baixa não deve guiar nada. Meio e dobro são leituras possíveis; compasso não é medido.

## Decidir

1. **O áudio original é da pessoa ou ela pediu para mantê-lo:** use o próprio arquivo (`reference/audio.wav`). Não resintetize o que já existe.
2. **Ela quer outra trilha:** peça o arquivo licenciado e entre com ele em `bed`.
3. **Não há áudio utilizável:** sintetize os efeitos com `sound.py`, com as deixas nos tempos medidos.
4. **A referência é muda:** entregue muda. Trilha é acréscimo, só com pedido.

Separar voz, música e efeitos ou gerar música depende de serviço externo com custo: ofereça, não acione por conta própria.

## Deixas

Copie os tempos do Sound Map para `cues.json` (formato em `sound.py --help`). Para whoosh, `t` é o início; o ataque dos demais é o próprio `t`. Níveis relativos vêm da coluna em dB do mapa; volume final em `target_lufs`, igual ao medido na referência.

Um efeito só entra se existe na referência. Som para preencher silêncio altera o ritmo da peça.

## Conferir

`compare.py` mede ataques, envelope e volume. Uma nota alta diz que o ritmo e a dinâmica batem, não que o timbre é igual. Diga à pessoa que falta ouvir.
