---
name: responsive-experience
description: Como adaptar experiências imersivas a todos os dispositivos — uso dos breakpoints do art-director, larguras de validação, layout fluido, container queries, unidades de viewport móveis, imagens responsivas e requisitos de experiência por capacidade de dispositivo. Use ao projetar layouts, implementar CSS responsivo ou revisar mobile.
---

# Responsive Experience

> **Fronteira de responsabilidade** (`docs/studio/STUDIO.md`, seções 3.1 e 3.2)
> - **ui-ux-architect:** define o que precisa continuar acessível, utilizável e compreensível em cada dispositivo (requisitos e critérios de aceitação).
> - **art-director:** define identidade visual, grade, margens, espaçamento e regras visuais responsivas.
> - **motion-engineer:** define a implementação e a degradação de smooth scroll, cursores personalizados, animações, transições e comportamentos de movimento, inclusive em `prefers-reduced-motion`.
> - **creative-developer:** implementa o CSS responsivo, as imagens e a adaptação de qualidade do WebGL.
>
> Esta skill estabelece **requisitos e critérios de aceitação**. Ela não prescreve soluções técnicas de movimento; essas soluções ficam no `motion-spec.md`.

Docs: MDN container queries https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_containment/Container_queries · Viewport units https://developer.mozilla.org/en-US/docs/Web/CSS/length#viewport-percentage_lengths · next/image https://nextjs.org/docs/app/api-reference/components/image

## Breakpoints de layout
Os breakpoints de layout (faixas e colunas) de cada projeto são definidos pelo **art-director** no `art-direction.md`, seção de grade. É a referência única: composição (ui-ux-architect), CSS (creative-developer) e condições de mídia de motion (motion-engineer) usam essas faixas. Esta skill não define faixas próprias. Se o `art-direction.md` não definir as faixas, peça ao art-director; não invente.

## Larguras de validação (`docs/studio/STUDIO.md`, seção 7)
Larguras de teste, não breakpoints de layout. Cada uma deve cair em uma faixa do art-director e ser verificada.

| Largura | Referência |
|---|---|
| 360 | Android pequeno |
| 390 | iPhone padrão |
| 768 | Tablet retrato |
| 1024 | Tablet paisagem / laptop pequeno |
| 1280 | Laptop |
| 1440 | Desktop |
| 1920 | Desktop grande |

Teste também: mobile em paisagem, 2560 px (ultrawide/retina) e zoom de 200%.

## Princípios
- **Recompor, não encolher.** Mobile tem hierarquia e composição próprias.
- **Fluido entre breakpoints.** `clamp()` para tipografia e espaçamento; breakpoints só para mudanças estruturais.
- **Componentes respondem ao contêiner** (container queries), páginas respondem à viewport (media queries).

## Padrões CSS
Os valores numéricos dos exemplos abaixo são ilustrativos; no projeto, use as faixas do `art-direction.md`.
```css
.card-grid { container-type: inline-size; }
@container (min-width: 40rem) {
  .card { grid-template-columns: 1fr 1fr; }
}

.hero { min-height: 100svh; } /* estável com a barra de endereço móvel */
/* svh = menor viewport; lvh = maior; dvh = dinâmica (muda durante o scroll, pode causar saltos) */

.page { padding-inline: max(1.25rem, env(safe-area-inset-left)); }
```
Para usar `env(safe-area-inset-*)`, inclua `viewport-fit=cover` na meta viewport (no Next.js, via export `viewport`).

### Armadilha verificada: classe global de grade × CSS Module
Quando um componente usa a classe global da grade (ex.: `.grid`) e um CSS Module redefine `grid-template-columns` numa faixa, as duas regras têm a mesma especificidade, e vence a que for carregada por último, o que muda entre dev e produção. No VESTRAL isso pôs o botão de menu em cima do wordmark a 320 px. Use especificidade maior no componente (ex.: `.header .bar`) ou `@layer`, e confirme no navegador o `grid-template-columns` calculado em cada faixa.

## Imagens
```tsx
<Image
  src="/images/hero.jpg"
  alt="Descrição significativa"
  width={2400}
  height={1600}
  sizes="(min-width: 1024px) 50vw, 100vw"
  priority  // apenas para a imagem LCP
/>
```
- `sizes` correto é essencial: sem ele, o navegador baixa imagens maiores que o necessário.
- Direção de arte diferente por breakpoint: `<picture>` com `<source media>`.
- Vídeo de fundo: versão mobile menor, `muted playsInline loop`, poster, e pausa fora da viewport.

## Requisitos de experiência por capacidade
Contextos a considerar: desktop forte, mobile médio, toque sem hover e `prefers-reduced-motion: reduce`. Para cada recurso, a tabela diz **o que precisa ser garantido**; a solução fica com o dono indicado.

| Recurso | Requisito de experiência (todos os contextos) | Critério de aceitação | Quem define a solução |
|---|---|---|---|
| Sequências fixadas (pin/scrub) | O conteúdo da sequência é integralmente acessível e compreensível; o usuário consegue atravessar ou pular a sequência; nenhuma sequência prende o scroll. | Em mobile médio a leitura é fluida, sem travamento perceptível; com movimento reduzido, todo o conteúdo e a ordem narrativa continuam presentes. | motion-engineer |
| WebGL / 3D | Toda informação essencial existe fora do canvas; existe alternativa visual quando o WebGL estiver indisponível ou o dispositivo não sustentar a cena. | A página permanece utilizável e fiel à direção de arte sem WebGL; desempenho dentro das metas do `docs/studio/STUDIO.md` em mobile médio. | creative-developer (qualidade e fallback) + motion-engineer (movimento da cena) |
| Cursor customizado | Nenhuma função depende do cursor customizado; em toque, todas as funções têm affordance equivalente. | Teclado e toque executam tudo o que o mouse executa; o cursor nativo permanece disponível em campos de texto. | motion-engineer |
| Smooth scroll | O scroll respeita a expectativa do usuário: rolagem por teclado, âncoras, busca na página e leitores de tela funcionam. | Nenhuma perda de controle, atraso perceptível ou salto de posição em qualquer contexto; com movimento reduzido, a rolagem não gera movimento adicional. | motion-engineer |
| Animações e transições em geral | O conteúdo não depende de animação para ser lido ou entendido. | Com movimento reduzido, a mesma informação e a mesma hierarquia continuam presentes. | motion-engineer |

O ui-ux-architect registra esses requisitos no `ux-architecture.md` (ajustados ao projeto); o motion-engineer responde com a solução no `motion-spec.md`; o creative-developer, com a parte de WebGL. Técnicas de referência ficam nas skills `gsap-motion`, `scroll-storytelling`, `advanced-interactions` e `immersive-webgl`.

## Toque
- Alvos ≥ 44×44 px; espaçamento entre alvos.
- Sem dependência de hover.
- Não bloquear o scroll nativo com `touch-action: none` fora de áreas de drag.

## Checklist
- [ ] Faixas do `art-direction.md` aplicadas e todas as larguras de validação verificadas
- [ ] Mobile recomposto, não espremido
- [ ] `svh`/`dvh` usados com critério
- [ ] `sizes` em todas as imagens responsivas
- [ ] Requisitos por capacidade registrados no `ux-architecture.md` e atendidos pelas soluções do `motion-spec.md` e da implementação
