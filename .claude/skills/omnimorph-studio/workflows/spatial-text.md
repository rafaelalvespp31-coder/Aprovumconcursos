# Texto integrado ao ambiente

Formatos e campos em `references/spatial-typography.md`. Exemplos: `examples/spatial/rua-rompe.plan.json` (letras rompem o asfalto) e `examples/spatial/cidade-palavra.plan.json` (cidade vira palavra).

1. **Pergunte à cena, não ao usuário:** de que é feita, onde está a luz, por onde a câmera passa, quem usa aquele lugar. A resposta dá o modo.
2. **Por que o texto está ali?** Foi esculpido, nasceu, foi montado, foi iluminado. Escreva a causa em uma frase; ela decide material, som e ordem das letras.
3. **Escolha a rota:** cena 3D (`surfaces`, `blocks`, `letters`, `projections`) ou filmagem real (`track_plane.py`).
4. **Superfície primeiro, sem texto.** Renderize um still: se a parede não convence, o texto não vai convencer.
5. **Texto parado.** `--check`, depois still no instante de leitura. Corrija escala, luz rasante e ângulo.
6. **Só então o tempo:** superfície reage (fissura, estufamento) → letra → detritos → assentamento. Uma letra por vez, atraso de 40 a 60%.
7. **Câmera:** começa onde não se lê, passa rente, termina onde se lê. O texto nunca acompanha a tela.
8. **Auditoria de integração** (`references/quality-control.md`). Teste rápido: escolha uma mancha da superfície ao lado de uma letra e confira se a distância entre as duas se mantém em 3 quadros.

**Filmagem:** faça primeiro o teste com um quadro parado, depois com 24 quadros, depois o vídeo todo. Se o rastreio avisar de poucos inliers, mude a região antes de mexer no texto.
