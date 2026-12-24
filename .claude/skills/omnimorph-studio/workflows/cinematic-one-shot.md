# Plano-sequência

Exemplo: `examples/cinematic/fios-one-shot.plan.json` (partícula → macro → voo entre fibras → as fibras viram letras → a câmera atravessa o O → palavra).

1. **Uma cena ou segmentos?** Decida por `references/continuity-engine.md`. Tente uma cena.
2. **Desenhe o trajeto de cima** antes de tudo: eixo da câmera, onde estão as coisas, quando entram no quadro. Em uma cena só, tudo existe o tempo todo; `window` e distância decidem o que se vê.
3. **Uma linha contínua de interesse:** a cada segundo, uma coisa só puxa o olho, e a próxima já está em quadro antes de a atual acabar.
4. **Plano de câmera** (`templates/camera-plan.md`): 6 a 8 quadros-chave em 10 s, cada um com motivo. Velocidade não zera entre eles.
5. **Transformação em trânsito:** as formas mudam na periferia do quadro enquanto a câmera olha adiante; o espectador descobre o resultado depois.
6. **Travessia:** confira 5 quadros em volta. Nada corta o plano da lente; a moldura cobre as quatro bordas ao mesmo tempo.
7. **Folha de continuidade** (`templates/continuity-sheet.md`) quando houver segmentos, um contrato por emenda.
8. **Prévia:** 14 quadros em baixa; depois um animatic a 25% da resolução com **todos** os quadros. Ritmo não se julga em still.
9. `audit_frames.py`: zero saltos e zero dissolve, ou o plano não é sequência.

Seja franco: se um trecho sair por IA, avise que há emendas e onde estão.
