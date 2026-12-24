# Zoom infinito

Formato em `references/infinite-scale.md`. Exemplo: `examples/cinematic/olho-universo.journey.json`.

1. **Frase da viagem:** o que o fim diz sobre o começo? (a palavra OLHO contém o que ela vê)
2. **Lista de mundos** com o portal de cada um: 3 a 5. Escreva o par forma + tom de cada passagem.
3. **Imagens:** geradas por motor, foto do usuário ou IA autorizada. Mesma proporção do filme; resolução pelo tamanho do portal. Confira direitos de uso.
4. **Marque o portal olhando a imagem**, não estimando. Coordenadas em fração.
5. `--check`: diferença de cor, ampliação, velocidade.
6. Prévia com 4 quadros em cada passagem: entrada, 40%, 80%, chegada. Procure **borda retangular**: é o defeito típico. Correções: `reveal: "dark"`, apagar as bordas do mundo de dentro, `shape` e `soft`.
7. **Ritmo** (`pace`): quase parar em cada chegada, sem parar de fato.
8. Fim: o último mundo rima com o primeiro (forma, cor ou palavra).

**Laço perfeito:** o último mundo é igual ao primeiro, com `pace` linear, `[[0, 0], [1, N]]`, e o último quadro descartado.
