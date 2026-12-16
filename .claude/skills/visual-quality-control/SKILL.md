---
name: visual-quality-control
description: Protocolo de QA visual e técnico do estúdio — checklist de fidelidade, responsividade, motion, WebGL, acessibilidade e performance, padrões de risco a buscar no código e formato do relatório. Use ao revisar qualquer implementação antes da aprovação.
---

# Visual Quality Control

Referências: web.dev Core Web Vitals https://web.dev/articles/vitals · WCAG 2.2 https://www.w3.org/TR/WCAG22/ · Lighthouse https://developer.chrome.com/docs/lighthouse

## 1. Verificações automáticas (quando o projeto existir)
```bash
npm run lint
npx tsc --noEmit
npm run build      # observe o tamanho das rotas e avisos
```
Lighthouse (DevTools ou `npx lighthouse <url>`) só com o servidor rodando localmente. Registre no relatório se não foi possível executar.

## 2. Padrões de risco para buscar no código
| Buscar | Risco |
|---|---|
| `gsap.` fora de `useGSAP`/`gsap.context` | Vazamento de animações/ScrollTriggers |
| `markers: true` | Marcadores de debug em produção |
| `addEventListener` sem `removeEventListener` | Vazamento de listeners |
| `outline: none` / `outline: 0` | Foco invisível |
| `<img` sem `width`/`height` | CLS |
| `<Image` sem `sizes` (com `fill` ou layout fluido) | Imagens superdimensionadas |
| `new THREE.` sem `.dispose()` correspondente | Vazamento de GPU |
| `setState` dentro de `useFrame` | Re-render por frame |
| `top:`/`left:`/`width:` animados | Animação fora da GPU |
| ausência de `prefers-reduced-motion` | Falha de acessibilidade |
| `onClick` em `<div>`/`<span>` | Elemento não acessível por teclado |

## 3. Checklist por dimensão
**Fidelidade visual** — tokens aplicados (sem valores mágicos); tipografia, escala e espaçamento conforme spec; imagens com tratamento correto; alinhamentos e grid consistentes.

**Experiência** — todas as seções do `ux-architecture.md`; todos os estados de componente; navegação e saída sempre possíveis.

**Motion** — conforme `motion-spec.md`; sem jank; `ScrollTrigger.getAll().length` estável entre rotas; refresh após fontes/imagens; versão reduzida funcional.

**WebGL** — fallback sem WebGL; `dpr` limitado; memória estável entre rotas; canvas decorativo com `aria-hidden`.

**Responsividade** — larguras de validação 360 · 390 · 768 · 1024 · 1280 · 1440 · 1920 e faixas de layout do `art-direction.md`; paisagem móvel; zoom 200%; sem scroll horizontal acidental.

**Acessibilidade** — contraste AA; teclado completo; foco visível; landmarks e headings; `alt` significativo; skip link.

**Performance** — LCP < 2,5 s; INP < 200 ms; CLS < 0,1; fontes com `swap`; imagens modernas; JS de WebGL carregado sob demanda.

**Higiene** — console sem erros/avisos; sem hydration mismatch; lint, typecheck e build limpos.

### Método de teste no navegador (lições do VESTRAL)
- **Desempenho:** medir no build de produção (`next build` + `next start`), nunca no `next dev`. Antes de confiar em LCP, FCP ou tempos de animação, confirmar que o renderizador está entregando quadros (cadência de `requestAnimationFrame` perto de 60 fps). Um painel de navegador oculto ou coberto atrasa a pintura e pausa animações, gerando falsos positivos (ex.: FCP de 9,8 s com DCL de 0,27 s).
- **Erros que o console não mostra:** consultar também o log do servidor de desenvolvimento (no Next 16: `.next/dev/logs/next-development.log`), que registra erros do navegador encaminhados, inclusive os "Issues" do overlay.
- **Reprodução:** um travamento visto uma vez só no ambiente de teste deve ser repetido antes de virar achado. Se não se repetir, registrar como observação, com o ambiente.
- **Limites a declarar sempre:** emulação de `prefers-reduced-motion`, leitor de tela, Safari/Firefox e telas físicas (OLED/LCD), quando não tiverem sido testados.

## 4. Severidade
- **BLOQUEANTE:** quebra a experiência, impede uso, falha grave de acessibilidade ou build quebrado.
- **ALTA:** desvio claro da spec ou problema perceptível de performance/responsividade.
- **MÉDIA:** inconsistência visível que não impede o uso.
- **BAIXA:** refinamento.

## 5. Formato de achado
```
### [ALTA] Pin da seção "Revelação" quebra em 390px
- Local: src/sections/Reveal.tsx:42 · breakpoint 390
- Evidência: end '+=300%' sem matchMedia; conteúdo sobreposto ao rodapé
- Impacto: usuário mobile perde o capítulo central
- Responsável: motion-engineer
- Sugestão: versão mobile sem pin via gsap.matchMedia()
```

## 6. Honestidade do relatório
Inclua sempre a seção **"Não verificado"** listando o que não pôde ser testado (ex.: dispositivo físico, Safari, Lighthouse sem servidor).
