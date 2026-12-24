# De um mundo a outro

Diferença para `environment-transformation.md`: lá o mesmo lugar muda; aqui a câmera **viaja** e cada lugar já está dentro do anterior.

1. **Encadeie por parentesco:** cada mundo entrega ao próximo uma forma (raiz → rio → rua), uma matéria (chuva → vidro) ou uma ação (cair, subir, atravessar). Escreva a corrente em uma linha antes de desenhar.
2. **Escolha a passagem** de cada par:
   | Passagem | Motor |
   |---|---|
   | escala (entrar em algo) | `infinite_zoom.py` |
   | travessia física (vão, porta, letra) | uma cena `morph3d.py` com os dois lados montados no espaço |
   | matéria (areia vira onda) | `grains`, `volumes`, `surfaces` com `kind` diferente e a mesma malha de relevo |
   | altura (rua vira mapa) | `blocks` + crane |
   | oclusão | segmentos emendados |
   Não repita a mesma passagem duas vezes seguidas.
3. **Regras que atravessam:** uma cor, uma direção de luz, um sentido de movimento. O resto pode mudar.
4. **Escala explícita:** em cada mundo, algo de tamanho conhecido.
5. **Tempo:** 40% chegada e contemplação, 60% passagem, no mínimo 1,5 s por mundo.
6. **Produza por passagem**, não por mundo: o risco está nas emendas.
7. Junte e audite como em `cinematic-one-shot.md`.
