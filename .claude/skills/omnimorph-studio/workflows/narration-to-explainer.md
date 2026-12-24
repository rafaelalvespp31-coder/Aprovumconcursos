# Narração → sequência explicativa 2D

Leia `references/intelligent-typography-2d.md` e `references/creative-diversity.md`.

1. **Tempo.** Com áudio: transcreva com tempo por palavra (Whisper, Runway `transcribe_media` se o usuário autorizar o gasto, ou SRT). Sem áudio: `narrate.py "texto"` estima; avise que a sincronia final depende da voz.
2. **Momentos.** `python3 scripts/narrate.py fala.srt --out beats.json`: frases, palavras-chave, relação (enumeração, negação, comparação, causa…) e três formas visuais para cada uma. Corrija o que ele leu errado.
3. **Conceito.** Uma frase que ligue todas as cenas. A matéria é uma só: o que sobra de uma cena constrói a próxima.
4. **Matriz.** Uma linha por momento em `templates/motion-diversity-matrix.md`, com a solução óbvia que você descartou.
5. **Filme.** Escreva o JSON a partir de um exemplo de `examples/explainer/`, ou de `narrate.py … --draft filme.json`. O rascunho toca e já varia passagens, mas é genérico: troque cada cena pela ideia da matriz. Use `cue` com a palavra falada nas partes que precisam cair no tempo.
6. **Auditoria.** `kinetic_audit.py` sem avisos, ou com cada exceção escrita (`via.why`, `via.fast_why`, `repeat_why`).
7. **Olhar.** `--sheet`, depois 8 quadros seguidos do trecho mais rápido. Pergunta em cada passagem: sem som, dá para entender a relação?
8. **Render** em paralelo (`--shard`) e junção com o áudio: `ffmpeg -framerate 30 -i quadros/%05d.png -i voz.wav -c:v libx264 -crf 15 -pix_fmt yuv420p -c:a aac -shortest saida.mp4`.

**Reprova:** texto que só aparece enquanto a voz fala; card que surge do nada; duas cenas com a mesma passagem; palavra-chave que chega mais de 0,35 s depois de dita; número na tela diferente do dito.
