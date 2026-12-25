# Microinterações e adaptação

## A interação obedece ao material
Fosco muda de tom; acetinado desloca o reflexo; vidro acende a aresta; peça elevada se aproxima ou afunda. A mesma família de componentes responde do mesmo jeito.

| Momento | Resposta |
|---|---|
| Hover | luz ou elevação, um passo só. Dentro de `@media (hover: hover) and (pointer: fine)` |
| Press | imediato e mais rápido que a volta; o elemento cede |
| Foco | anel de 2 px com offset, 3:1 contra o fundo; sobre mídia, anel duplo claro + escuro |
| Seleção | o indicador viaja do antigo para o novo |
| Expansão | cresce a partir da origem, com conteúdo entrando depois do contêiner |
| Carregando | esqueleto com a geometria final; indicador só se passar de ~300 ms |
| Sucesso / erro | muda no próprio lugar da ação, com texto e anúncio (`role="status"` ou `role="alert"`) |

## Movimento
- Fonte dos valores: `motion-spec.md` do projeto; se não houver, tokens existentes (no Aprovum, `--mv-suave` e `--mv-mola`).
- Sem spec, referência inicial: 90–140 ms no press, 160–240 ms em hover e estado, 240–400 ms em superfícies. Saída mais curta que entrada.
- Interrompível: transições CSS acompanham mudança de ideia; keyframes, não.
- Nada em loop infinito perto de leitura.
- `prefers-reduced-motion: reduce`: remova deslocamento, escala, inclinação e paralaxe; mantenha mudança de cor e opacidade para preservar o feedback.

## Por dispositivo
Recomponha; não reduza proporcionalmente. As faixas são do projeto.

| | Smartphone | Tablet | Desktop | Ultrawide |
|---|---|---|---|---|
| Hierarquia | uma coluna, uma ação dominante ao alcance do polegar | duas áreas, lista + detalhe | visão geral + detalhe | conteúdo limitado; sobra vira margem ou painel útil |
| Navegação | inferior ou folha | trilho lateral | header ou sidebar | sidebar; nunca itens espalhados nas pontas |
| Material | menos blur e camadas | intermediário | completo | luzes com diâmetro limitado |
| Profundidade | press, sem tilt | press | hover e ponteiro | igual ao desktop |
| Densidade | alvos ≥ 44 px | alvos ≥ 44 px | mais compacta | não aumentar a fonte sem fim |

- Componentes usam container queries; páginas, media queries.
- Bento no celular: reordene por importância **no DOM**, não só com `order`.
- Medida de leitura entre 45 e 75 caracteres em qualquer tela.
- Teste ainda: zoom de 200%, celular deitado, textos 40% mais longos, zero itens e muitos itens.
