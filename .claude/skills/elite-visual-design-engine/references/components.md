# Component engine

Para cada componente: função → hierarquia → material → estados → integração. Os itens abaixo são decisões e armadilhas, não modelos para copiar.

## Cards
Antes: **isto precisa ser um card?** Espaço e uma hairline agrupam sem criar caixa. Card se justifica quando o item é uma unidade que se clica, move ou compara.

| Tipo | O que o faz funcionar | Armadilha |
|---|---|---|
| Editorial | imagem dominante, título com voz, grade assimétrica | texto sobre imagem sem véu |
| Flutuante | elevação 3 e fundo que mostra a distância | tudo flutuando |
| Vidro / Liquid | conteúdo variado atrás e pouco texto | usar em lista longa |
| Bento | células de tamanhos ditados pela importância; uma célula âncora | mosaico de cards iguais; ordem do DOM diferente da visual |
| Interativo | um alvo principal; card inteiro clicável por link com `::after` | botões aninhados dentro de link |
| Em camadas | sobreposição que explica relação | camada decorativa |
| 3D | inclinação ≤ 6–8°, planos internos com `translateZ`, luz que acompanha | texto que borra; efeito em toque |
| Minimalista | tipografia e alinhamento exatos | vazio sem hierarquia |
| Produto | imagem de proporção fixa, preço alinhado entre cards, uma ação | três selos concorrentes |
| Estatística | número → rótulo → contexto (variação, meta, período) | número solto; seta sem dizer se é bom ou ruim |
| Conversão | promessa, prova, preço, ação e garantia nessa ordem | urgência ou desconto inventado |

Para gráficos, use a skill `dataviz` se estiver disponível.

## Botões
Hierarquia antes de estilo: um primário por contexto. O primário se destaca por contraste e posição; efeito é o último recurso.

- **Premium / com profundidade:** gradiente vertical curto, aresta superior clara, sombra de contato. No `:active`, a sombra encolhe, a aresta escurece e o corpo desce ~1 px. Classe `.m-button`.
- **Vidro / líquido:** ação secundária sobre mídia. Ação crítica fica sólida.
- **Magnético:** só em ponteiro fino, deslocamento pequeno, área de clique parada. Ver `advanced-interactions`.
- **Flutuante:** respeite `env(safe-area-inset-bottom)` e não cubra o último item da lista.
- **Carregando:** mantenha a largura, troque o ícone por indicador, use `aria-busy` e bloqueie o envio duplo.
- **Desabilitado:** reduza contraste e profundidade, não só a opacidade. Se a pessoa não souber por quê, explique ao lado.
- Rótulo com alinhamento óptico: ícones costumam pedir 1–2 px a menos de padding do seu lado.

## Menus e navegação
| Tipo | Regras |
|---|---|
| Header flutuante | margem da borda, raio de pílula ou contêiner, `scroll-padding-top` para âncoras |
| Bottom navigation | 3–5 destinos, ícone + rótulo, safe area, estado atual não só por cor |
| Sidebar | recolhida mantém ícones com nome acessível; grupos por espaço, não por caixas |
| Dock | ampliação só em ponteiro fino; rótulo visível também no foco |
| Contextual | nasce do gatilho (`transform-origin`), vira para o lado com espaço, `Esc` fecha e devolve o foco |
| Expansível | `aria-expanded`; altura com `grid-template-rows: 0fr → 1fr` |
| Indicador animado | um único elemento que se desloca por `transform`; `aria-current="page"` é a fonte da verdade |

Use `<nav aria-label>` para navegação do site. `role="menu"` é só para menus de comandos com navegação por setas.

## Formulários
- **Input:** superfície rebaixada, rótulo sempre visível (placeholder não é rótulo), foco com anel e borda, erro com ícone + texto ligado por `aria-describedby`. Fonte ≥ 16 px no mobile para o iOS não dar zoom.
- **Select:** prefira o nativo estilizado. Personalizado só com busca, grupos ou conteúdo rico, seguindo o padrão combobox/listbox da WAI-ARIA.

## Sobreposições
- **Modal:** `<dialog>` com `showModal()` dá foco e `Esc` nativos. Véu suficiente para separar; no celular, considere folha inferior. Título ligado por `aria-labelledby`.
- **Dropdown:** API Popover quando o suporte do projeto permitir; evita corte por `overflow`.
- **Tooltip:** complementa, nunca guarda informação essencial. Aparece no foco e fecha com `Esc`.

## Peças pequenas
- **Badge:** cor semântica + texto. Mais de um por item já é ruído.
- **Tabs:** setas movem o foco, `aria-selected`, indicador único. Em telas estreitas, rolagem com corte visível.
- **Progresso:** `role="progressbar"` com valores, ou `<progress>`. Preencha com `scaleX`. Mostre o número.

## Header, footer e painéis
- **Header:** encolher ou ganhar material só depois de rolar; no topo, integrado à página.
- **Footer:** fecho da narrativa e utilidade real, não depósito de links.
- **Dashboard:** uma pergunta por painel; o número mais importante maior e no início; alinhamento por linha de base; superfície opaca; estados vazio, erro e carregando com a mesma geometria do conteúdo final.
