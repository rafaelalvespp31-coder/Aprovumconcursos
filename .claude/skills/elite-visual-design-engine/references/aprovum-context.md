# Contexto do app Aprovum

Fatos do repositório que mudam decisões de design. Confirme no código antes de depender de um valor: este resumo pode envelhecer.

## Stack
- Next.js (App Router) com mudanças incompatíveis: siga o `AGENTS.md` da raiz e leia `node_modules/next/dist/docs/` antes de escrever código.
- React, TypeScript, Tailwind CSS 4 (`@theme` em `src/app/globals.css`), CSS por componente em arquivo irmão (`card-edital.tsx` + `card-edital.css`) com classes prefixadas.
- Motion: GSAP e Lenis, além de CSS nativo em `src/app/motion.css`. **Framer Motion não está instalado**; não adicione.
- 3D: Three.js e React Three Fiber. Ícones: `lucide-react`. Fontes: pacotes `@fontsource`, servidas localmente.

## Identidade
- Preto, branco e vermelho. O vermelho (`--color-azul`, nome histórico, `#e10600`) marca ação e alvo. Para texto vermelho sobre claro use `--color-destaque`.
- Erro também é vermelho, então sempre leva ícone e texto. Acerto é verde com ✓.
- Verifique o token, não o nome: `--color-azul` não é azul.

## Dois temas, sempre
- `html[data-tema="escuro"]` liga o tema escuro (`src/app/tema.css`). Não há dependência de `prefers-color-scheme` nos seletores: use o atributo.
- Superfícies: `--sup`, `--sup-2`, `--txt`, além dos tokens `--color-*`.
- `tema.css` e `tema-classes.css` remapeiam utilitários com cor fixa. Classe nova com cor fixa pode ficar fora desse remapeamento: use token.

## Modo leve
- `src/components/perf-guard.tsx` mede quadros e põe `html[data-leve]` em aparelhos fracos.
- `src/app/perf-leve.css` então remove **todo** `backdrop-filter` com `!important`. Consequência: o vidro precisa continuar legível só com o tint. Dê a ele um fundo quase opaco em `html[data-leve]`, como faz `assets/materials.css`.
- Animação infinita nova precisa de uma linha própria em `perf-leve.css`. O arquivo se diz gerado; procure o gerador e, se não houver, acrescente à mão.

## Reutilizar antes de criar
| Necessidade | Já existe |
|---|---|
| Fio de luz na borda que segue o ponteiro | `.bv` + `useBordaViva` em `src/components/ui/` |
| Inclinação 3D e onda de toque | `src/components/ui/inclinar.ts`, `src/components/tilt/` |
| Pano de fundo da marca | `FundoAprovum` em `src/components/ui/` |
| Lente por SVG | filtro `ma-lente` em `src/components/menu/menu-app.tsx`; mapa em `src/components/aula/aula-topo.tsx` |
| Curvas de movimento | `--mv-suave`, `--mv-mola` em `src/app/motion.css` |
| Transição de página e revelação ao rolar | `src/app/motion.css`, `src/app/transicao.css` |

## Antes de entregar
`npm run lint`, `npm run typecheck`, `npm test`. Confira a tela em claro, escuro e com `data-leve` no `<html>`.
