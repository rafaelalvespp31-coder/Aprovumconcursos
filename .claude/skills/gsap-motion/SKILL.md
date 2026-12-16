---
name: gsap-motion
description: Padrões técnicos de animação com GSAP 3 em React/Next.js — registro de plugins, useGSAP, timelines, ScrollTrigger, matchMedia, cleanup e performance. Use ao escrever, revisar ou depurar qualquer animação GSAP no estúdio.
---

# GSAP Motion

Documentação oficial: https://gsap.com/docs/v3/ · React: https://gsap.com/resources/React/
**Regra:** se um método ou opção não estiver nesta skill e houver dúvida, consulte a documentação antes de usar.

## Instalação (somente na fase de implementação)
```bash
npm install gsap @gsap/react
```
Os plugins (ScrollTrigger, SplitText, Flip, etc.) vêm dentro do pacote `gsap`. Verifique a licença vigente em gsap.com antes de cada projeto.

## Registro de plugins (uma vez, em módulo client)
```ts
// src/motion/gsap.ts
'use client';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger, useGSAP);
export { gsap, ScrollTrigger, useGSAP };
```

## Padrão de componente
```tsx
'use client';
import { useRef } from 'react';
import { gsap, useGSAP } from '@/motion/gsap';

export function Reveal({ children }: { children: React.ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    gsap.from('.reveal-item', {
      y: 40,
      autoAlpha: 0,
      duration: 1,
      ease: 'power3.out',
      stagger: 0.08,
    });
  }, { scope }); // seletores ficam restritos ao scope; cleanup automático

  return <div ref={scope}>{children}</div>;
}
```
- `useGSAP` reverte automaticamente animações e ScrollTriggers criados dentro dele ao desmontar.
- Animações disparadas por eventos (click, hover) devem usar `contextSafe` retornado pelo `useGSAP` para entrar no cleanup.
- Fora do React: `const ctx = gsap.context(() => { ... }, scopeEl); ctx.revert();`

## Timelines
```ts
const tl = gsap.timeline({ defaults: { ease: 'power2.out', duration: 0.8 } });
tl.from('.title', { yPercent: 100 })
  .from('.subtitle', { autoAlpha: 0 }, '-=0.4')   // sobreposição relativa
  .from('.cta', { scale: 0.9, autoAlpha: 0 }, '<'); // começa junto com o anterior
```
Use `labels` (`tl.addLabel('reveal')`) para coreografias longas.

## Responsividade e movimento reduzido
```ts
useGSAP(() => {
  const mm = gsap.matchMedia();
  mm.add(
    {
      isDesktop: '(min-width: 1024px)', // ilustrativo: use a faixa definida no art-direction.md
      reduceMotion: '(prefers-reduced-motion: reduce)',
    },
    (context) => {
      const { isDesktop, reduceMotion } = context.conditions!;
      if (reduceMotion) {
        gsap.set('.reveal-item', { autoAlpha: 1 });
        return;
      }
      gsap.from('.reveal-item', { y: isDesktop ? 80 : 30, autoAlpha: 0 });
    }
  );
}, { scope });
```
`matchMedia` reverte as animações automaticamente quando a condição deixa de valer.

## Performance
- Anime `x`, `y`, `xPercent`, `yPercent`, `scale`, `rotation`, `opacity`/`autoAlpha`. Evite `top`, `left`, `width`, `height`.
- `autoAlpha` também alterna `visibility`, o que evita cliques em elementos invisíveis.
- Para atualizações por frame (cursor), use `gsap.quickTo()` ou `gsap.quickSetter()` em vez de criar tweens a cada evento.
- `will-change: transform` apenas em elementos que de fato animam continuamente.
- Evite "flash" antes da animação: estado inicial via CSS (`visibility: hidden`) + `autoAlpha` no GSAP, com fallback para quando o JS não roda.

## Easings
Defina no motion-spec um vocabulário reduzido (ex.: `power3.out` para entradas, `power2.inOut` para transições, `expo.out` para revelações dramáticas). `CustomEase` é um plugin separado: registre se for usar.

## Armadilhas verificadas no estúdio (projeto VESTRAL)
- **`ScrollTrigger#getTween()` devolve `false`, não `null`,** quando o gatilho não tem scrub. `st.getTween?.()?.progress(1)` quebra, porque o `?.` não protege de `false`. Teste o tipo: `const tw = st.getTween(); if (tw && typeof tw.progress === "function") tw.progress(1);`.
- **Uma exceção dentro de um callback de `refresh` (`ScrollTrigger.addEventListener("refresh", …)`) interrompe o refresh inteiro.** As entradas que começam em `opacity: 0` ficam presas, e capítulos inteiros aparecem pretos. Callbacks de refresh precisam ser à prova de erro.
- **O ticker do GSAP depende de `requestAnimationFrame`.** Em aba de fundo, ou em painel de navegador de teste que não está em primeiro plano, as timelines param no meio e só concluem quando os quadros voltam. Não diagnostique "animação presa" sem antes medir a cadência de quadros (`gsap.ticker.frame` avançando). Fluxos críticos (foco, troca de etapa) devem ter um `finish()` que conclua na hora.
- **Depuração:** expor `gsap` e `ScrollTrigger` em `window` só quando `process.env.NODE_ENV !== "production"`, e confirmar que não chegam ao bundle de produção.

## Checklist
- [ ] Plugins registrados uma única vez
- [ ] Toda animação dentro de `useGSAP`/`gsap.context` com escopo
- [ ] Handlers de evento com `contextSafe`
- [ ] `matchMedia` com caminho de movimento reduzido
- [ ] Apenas propriedades compostas pela GPU em loops/scroll
