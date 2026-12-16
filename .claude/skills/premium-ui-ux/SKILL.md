---
name: premium-ui-ux
description: Padrões de arquitetura de experiência e interface para sites premium e imersivos — estrutura narrativa de seções, navegação, estados de componentes e acessibilidade. Use ao criar ux-architecture.md ou ao implementar/revisar componentes de interface.
---

# Premium UI/UX

## Princípios
1. **Clareza dentro do espetáculo.** A experiência pode ser cinematográfica, mas o usuário sempre sabe onde está, o que pode fazer e como avançar ou sair.
2. **Uma ideia por tela.** Cada viewport tem um ponto focal principal.
3. **Progressive disclosure.** Revelar informação na ordem em que ela importa para a narrativa.
4. **Controle do usuário.** Nada de autoplay com som, scroll travado sem saída ou animações que bloqueiam a leitura.

## Estrutura de seção (template para ux-architecture.md)
```
### Seção: <nome do capítulo>
- Objetivo narrativo:
- Conteúdo (prioridade 1, 2, 3):
- Ponto focal:
- Layout por faixa (uma linha por faixa definida no art-direction.md, da maior para a menor):
- Textos necessários: [TEXTO: id — função] (requisitos no inventário de textos; texto final no copy.md)
- Interações:
- Estado sem JS / sem WebGL / movimento reduzido:
```

> Breakpoints: use as faixas e colunas definidas pelo art-director no `art-direction.md` do projeto (referência única). Esta skill não define faixas próprias.
> Textos: o ui-ux-architect define função e requisitos; o texto final é do creative-director (`docs/studio/STUDIO.md`, seção 3.3).

## Navegação
- Header: definir comportamento (fixo, oculta ao descer e reaparece ao subir) e exigir legibilidade e contraste sobre todos os fundos; a solução visual (fundo, transparência, scrim) é do art-director.
- Menu full-screen: precisa de foco preso (focus trap) enquanto aberto, fechar com `Esc` e devolver o foco ao botão que abriu.
- Indicador de progresso para narrativas longas.
- Link "pular para o conteúdo" como primeiro elemento focável.

## Estados obrigatórios de componentes interativos
`default · hover · focus-visible · active · disabled` e, quando aplicável, `loading · error · empty · selected`.
- Use `:focus-visible` para o anel de foco; nunca `outline: none` sem substituto.
- Hover nunca é o único meio de revelar informação (não existe em toque).

## Semântica
- Landmarks: `<header>`, `<nav>`, `<main>`, `<footer>`; uma `<h1>` por página; hierarquia de headings sem saltos.
- Botões para ações (`<button>`), links para navegação (`<a href>`).
- Canvas/WebGL decorativo: `aria-hidden="true"`. Canvas informativo: alternativa textual próxima.

## Formulários (quando houver)
- `<label>` associado, mensagens de erro ligadas por `aria-describedby`, validação que não depende só de cor. O ui-ux-architect define o que cada mensagem precisa comunicar; o texto final é do creative-director.

## Checklist
- [ ] Toda seção tem objetivo narrativo
- [ ] Layout mobile pensado como composição própria
- [ ] Inventário de componentes com todos os estados
- [ ] Ordem de foco lógica e skip link
- [ ] Conteúdo acessível sem hover, sem WebGL e com movimento reduzido
