---
name: premium-typography
description: Sistema tipográfico premium para web — escolha e licença de fontes, escala fluida com clamp(), carregamento com next/font, fontes variáveis, refinamentos de composição e animação de texto. Use ao definir tipografia na direção de arte ou ao implementar/revisar texto.
---

# Premium Typography

> **Fronteira de responsabilidade** (`docs/studio/STUDIO.md`, seções 3.1 e 3.2)
> - **art-director:** escolha de famílias tipográficas, pesos, escalas, hierarquia tipográfica, legibilidade e refinamentos de composição (seções "Escolha de fontes", "Escala fluida" e "Refinamentos").
> - **motion-engineer:** animação de texto, efeitos de entrada, transições e temporização (seção "Animação de texto").
> - **creative-developer:** carregamento das fontes no código (seção "Carregamento com next/font").
> - Esta skill **não autoriza o art-director a definir parâmetros de movimento** (easing, duração, atraso, stagger, técnica de divisão ou de revelação de texto). Ao usá-la, o art-director pode no máximo descrever em palavras a intenção estética de como o texto aparece.

Docs: next/font https://nextjs.org/docs/app/api-reference/components/font · MDN font-variation-settings https://developer.mozilla.org/en-US/docs/Web/CSS/font-variation-settings · GSAP SplitText https://gsap.com/docs/v3/Plugins/SplitText/

## Escolha de fontes
- Máximo 2 famílias: uma display (personalidade) e uma de texto (legibilidade). Uma terceira mono só com função clara.
- Somente fontes com licença verificável para web e uso comercial gratuito (ex.: Google Fonts / OFL, ou fontes fornecidas pelo cliente com licença). Registre a licença em `art-direction.md`.
- Prefira fontes variáveis: um arquivo, vários pesos, e eixos animáveis.

## Escala fluida
```css
:root {
  --step--1: clamp(0.83rem, 0.80rem + 0.15vw, 0.94rem);
  --step-0:  clamp(1rem,    0.95rem + 0.25vw, 1.13rem);
  --step-1:  clamp(1.25rem, 1.15rem + 0.50vw, 1.60rem);
  --step-2:  clamp(1.56rem, 1.35rem + 1.00vw, 2.25rem);
  --step-3:  clamp(1.95rem, 1.55rem + 2.00vw, 3.50rem);
  --step-display: clamp(3rem, 1.5rem + 7.5vw, 10rem);
}
```
- Sempre combine `vw` com `rem` dentro do `clamp()` para respeitar o zoom do usuário.
- Entrelinha: texto corrido 1.45–1.65; display 0.9–1.1.
- Tracking: display grande costuma pedir tracking negativo (ex.: `-0.02em` a `-0.04em`); caixa-alta pequena pede positivo (`0.06em`–`0.12em`).
- Medida de linha: 60–75 caracteres (`max-width: 65ch`).

## Carregamento com next/font
```ts
// src/styles/fonts.ts
import { Inter } from 'next/font/google';
import localFont from 'next/font/local';

export const sans = Inter({ subsets: ['latin'], display: 'swap', variable: '--font-sans' });
export const display = localFont({
  src: '../../public/fonts/Display-Variable.woff2',
  display: 'swap',
  variable: '--font-display',
});
```
```tsx
<html lang="pt-BR" className={`${sans.variable} ${display.variable}`}>
```
- `next/font` hospeda as fontes localmente no build (sem requisição a terceiros em runtime) e reduz CLS.
- Para fontes locais, use WOFF2.

## Refinamentos
```css
h1, h2, h3 { text-wrap: balance; }
p { text-wrap: pretty; hanging-punctuation: first; }
.numbers { font-variant-numeric: tabular-nums; }
.display { font-optical-sizing: auto; }
```
Verifique o suporte de `text-wrap: pretty` e `hanging-punctuation` no MDN; são melhorias progressivas.
- Use aspas e travessões tipográficos corretos (“ ” — –) no conteúdo.
- Evite viúvas em títulos com `text-wrap: balance` ou `&nbsp;` pontual.

## Animação de texto

> Seção do **motion-engineer**. O art-director não define nenhum dos parâmetros abaixo.
- Use `SplitText` (plugin GSAP) para dividir em linhas/palavras/caracteres. Versões recentes trazem opções como `mask` e `autoSplit`: confirme na documentação da versão instalada.
- Re-split após carregamento das fontes (`document.fonts.ready`) e em resize, para evitar quebras erradas.
- Garanta que leitores de tela leiam a frase inteira, não letra por letra (confira as opções de acessibilidade do SplitText ou aplique `aria-label` no contêiner e `aria-hidden` nos fragmentos).
- Eixos variáveis (`font-variation-settings` ou `font-weight` em fontes variáveis) podem ser animados, mas custam repaint: use em poucos elementos.

## Checklist
- [ ] ≤ 2 famílias, licenças registradas
- [ ] Escala fluida com `clamp()` em rem + vw
- [ ] `next/font` com `display: 'swap'` e variáveis CSS
- [ ] Medida de linha e entrelinha corretas
- [ ] Texto animado acessível e re-split após fontes (verificação do motion-engineer)
- [ ] Nenhum parâmetro de movimento definido na direção de arte
