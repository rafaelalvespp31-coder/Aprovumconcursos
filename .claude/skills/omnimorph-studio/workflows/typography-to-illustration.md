# Tipografia ↔ ilustração (2D)

Exemplo: `examples/typography/lago-rios.scene.json`.

1. **Olhe a palavra como paisagem.** Escreva para cada letra uma coisa que ela já parece *naquela fonte*. Descarte a primeira ideia de todas elas.
2. **Escolha a protagonista** e o que ela faz com a vizinha. Ação → reação → nova forma: cada transformação tem uma causa na anterior.
3. **Defina o destino:** outra palavra, um desenho, a mesma palavra mudada, um logotipo. Conte as letras: se faltarem, uma se divide; se sobrarem, duas se fundem ou uma sai de cena por ação própria.
4. **Desenhe os estágios** como contornos (`loops`) ou imagens. Silhueta de perfil, uma característica exagerada, olho como furo.
5. **Escreva os golpes** (`hits`) e ajuste as trajetórias até `--check` aprovar todos.
6. **Prévia com 24 quadros** espalhados. Corrija nesta ordem: composição e quadro → legibilidade do meio → tempo → detalhe.
7. **Escrita e traço:** `draw` para letra que se escreve; `outline` ou `sketch` para desenho a linha.
8. **Fechamento:** kerning da fonte na palavra final, 0,8 s parado.

**Texto → ilustração sem personagem:** serifa vira folha, haste vira tronco, vão vira lua. Use `morph2d.py` por letra ou um ator por traço.
**Ilustração → texto:** construa ao contrário (a palavra como primeiro estágio), valide, e inverta a ordem dos quadros. Refaça os `hits`: golpe invertido não tem causa.
