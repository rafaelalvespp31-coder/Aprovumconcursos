# Background engine

O fundo define luz e atmosfera, e deve sumir quando a pessoa começa a ler. Monte de trás para a frente, com o menor número de camadas que resolva:

1. **Base:** cor sólida com o matiz da marca, não cinza neutro.
2. **Luz:** 1 a 3 fontes grandes e difusas, coerentes com a direção de luz da tela.
3. **Estrutura (opcional):** microdots, linhas ou relevo em contraste muito baixo.
4. **Grão:** esconde faixas em gradientes e dá matéria.
5. **Vinheta ou véu:** protege a área de texto.

Classes prontas em `assets/materials.css`: `.m-atmosphere`, `.m-dots`, `.m-grain`, `.m-satin`.

## Técnicas
**Gradiente multidimensional.** Sobreponha `radial-gradient` elípticos de tamanhos e centros diferentes, terminando em transparente. Interpole com `in oklch` ou `in oklab` para evitar o meio acinzentado. Fuja de manchas do mesmo tamanho em cantos opostos: é a assinatura do template.

**Grão.** SVG `feTurbulence` em data URI, ladrilho de 160–240 px, opacidade de 3 a 8%. Grão visível a um braço de distância está forte demais. Mantenha estático: filtro animado em tela cheia é caro.

**Microdots e padrões.** `radial-gradient` com `background-size` de 16–28 px e ponto de ~1 px. Aplique `mask-image` para o padrão morrer antes do texto. Prefira um padrão que venha do assunto (pauta, gabarito, malha de mapa) ao pontilhado padrão.

**Luz ambiente.** A cor deve ter origem: um objeto da cena, a imagem de capa, o acento da ação. Luz sem fonte parece borrão.

**Superfície acetinada.** Um gradiente largo com amplitude de 2 a 4 pontos de luminosidade, mais uma borda clara do lado da luz.

**Material físico.** Escolha uma pista forte e uma fraca (papel: fibra + sombra de borda; metal: listras finas + reflexo cônico). Acumular pistas leva ao skeuomorfismo pesado.

**Camadas de profundidade.** Quanto mais longe: menor contraste, mais desfoque, menos saturação. Aplique as três juntas. Prefira imagem já desfocada a `filter: blur()` ao vivo.

**Translúcido.** Só quando houver algo atrás que valha perceber; caso contrário, é a cor sólida resultante com custo extra.

**Abstrato 3D.** Primeiro imagem renderizada (AVIF/WebP com dimensões). Canvas/WebGL só se precisar reagir à pessoa; siga `immersive-webgl`.

## Implementação
- Fundo fixo: elemento próprio com `position: fixed; inset: 0; pointer-events: none` e `aria-hidden="true"`. Evite `background-attachment: fixed`, que é problemático no mobile.
- Use `isolation: isolate` no contêiner e `z-index: -1` na camada, sem escalar números.
- No mobile, menos camadas e luz reposicionada para a composição vertical.
- Ultrawide: limite o diâmetro das luzes com `min(70rem, 90vw)`; porcentagens puras viram faixas largas. Não misture comprimento e `%` dentro de `min()` no tamanho do `radial-gradient`: o Chromium descarta a declaração inteira, sem aviso.
- Fundo sumiu? Teste o valor com `CSS.supports('background', valor)` antes de mexer em `z-index`.

## Teste
- Meça o contraste do texto no ponto **mais claro e no mais escuro** do fundo.
- Procure faixas em tela escura com brilho alto.
- Esconda o fundo: a interface funciona sem ele? Esconda a interface: o fundo tem ponto focal próprio? Se tiver, está competindo.
