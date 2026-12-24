# Design system: a base antes do componente

Se o projeto já tem tokens, **estenda-os**; não crie um sistema paralelo. Se não tem, defina o mínimo abaixo antes do primeiro componente. Em projeto do estúdio, os valores vêm do `art-direction.md`.

## O que precisa estar decidido
| Fundamento | Decisão mínima |
|---|---|
| Cor | 1 fundo, 2 superfícies, 2–3 níveis de texto, 1 acento, estados semânticos. OKLCH facilita variações uniformes |
| Tipografia | 2 famílias, 5–7 passos fluidos, números tabulares para dados |
| Espaço | Uma escala (base 4 ou 8). Dentro do grupo < entre grupos < entre seções |
| Raio | 3 papéis: controle, contêiner, pílula |
| Elevação | 4 níveis (abaixo) |
| Materiais | Lista fechada, com onde cada um pode aparecer |
| Transparência | Tint mínimo por material e contraste garantido no pior fundo |
| Hierarquia | 1 ação primária por contexto; secundária e terciária visivelmente mais leves |
| Estados | default, hover, focus-visible, active, disabled; e loading, selected, error, empty quando couber |
| Faixas | Definidas pelo projeto; componentes respondem ao contêiner |

## Duas camadas de token
Primitivo (`--ink-900`) guarda o valor; semântico (`--surface-raised`) guarda o papel. Componentes usam só o semântico, e o tema troca só o semântico. Um valor literal dentro do componente é aceitável apenas quando for geometria própria dele.

## Luz e elevação
A luz é um token da tela, não do componente. Padrão: de cima, levemente à esquerda. Dela derivam: borda superior clara, borda inferior escura, sombra deslocada para baixo.

| Nível | Papel | Construção |
|---|---|---|
| 0 rebaixado | campos, trilhos | sombra interna no topo, sem sombra externa |
| 1 apoiado | cards de conteúdo | hairline; sombra de contato quase nula |
| 2 elevado | card em hover, barra fixa | contato curto + ambiente médio |
| 3 flutuante | menu, modal, dock | contato + ambiente longo e difuso |

Sombra crível tem **duas partes**: contato (curta, mais densa) e ambiente (longa, difusa, com spread negativo). Tinja a sombra com o matiz do fundo; preto puro suja superfícies claras.

No escuro, sombra quase não aparece: eleve clareando a superfície e acendendo a borda superior.

## Materiais
| Material | Percepção | Construção | Onde |
|---|---|---|---|
| Fosco | papel, tinta | cor sólida + grão ≤ 4% | leitura, áreas grandes |
| Acetinado | metal pintado, tecido | gradiente largo de baixa amplitude + borda clara no topo | cards de destaque |
| Polido | esmalte | gradiente com quebra nítida + reflexo estreito | um CTA, um selo |
| Vidro fosco | separação com contexto | ver `glass.md` | o que flutua |
| Lente | controle sobre mídia | ver `glass.md` | peças pequenas |

Não misture mais de dois materiais além do fundo numa mesma tela.

## Raio concêntrico
`--inner: max(0px, calc(var(--outer) - var(--pad)))`. Quando o padding é maior que o raio externo, o interno pode ser reto ou usar o raio de controle.
