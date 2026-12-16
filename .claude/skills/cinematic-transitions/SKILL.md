---
name: cinematic-transitions
description: Transições cinematográficas entre rotas, estados e seções — View Transitions API, overlays com GSAP no Next.js App Router, preloaders e continuidade visual. Use ao planejar ou implementar transições de página, intro/preloader ou mudanças de estado com impacto visual.
---

# Cinematic Transitions

Docs: View Transitions (MDN) https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API · Next.js https://nextjs.org/docs · GSAP Flip https://gsap.com/docs/v3/Plugins/Flip/

## Princípios
- **Continuidade:** um elemento que existe nas duas telas deve "viajar", não sumir e reaparecer (shared element).
- **Duração:** decidida no `motion-spec.md` pelo motion-engineer e justificada pelo conceito e pelo comportamento (o visitante não pode esperar pela animação; o conteúdo novo carrega em paralelo). Como referência de mercado, transições de rota costumam ficar perto de 0,6–1,2 s. Essa faixa não é obrigatória nem serve de justificativa por si.
- **Interrompível:** o usuário nunca fica preso esperando a animação; o conteúdo novo começa a carregar em paralelo.
- **Movimento reduzido:** o motion-spec define a implementação que cumpre os requisitos de experiência do `ux-architecture.md` (em geral troca direta ou crossfade muito curto, sem deslocamento). Valor e técnica são decisão do projeto.

> **Valores nos exemplos de código abaixo** (durações, `cubic-bezier`, eases): ilustrativos, só para mostrar a sintaxe. No projeto, substitua pelos tokens do `motion-spec.md` (ex.: `src/motion/tokens.ts` / `tokens.css`). Não copie os números.

## Técnica 1 — View Transitions API (same-document)
```ts
function navigateWithTransition(update: () => void) {
  if (!document.startViewTransition) { update(); return; } // fallback
  document.startViewTransition(() => update());
}
```
```css
.hero-image { view-transition-name: hero-image; } /* nome único por página */

::view-transition-old(root),
::view-transition-new(root) {
  animation-duration: 0.6s;
  animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
}

@media (prefers-reduced-motion: reduce) {
  ::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) {
    animation: none !important;
  }
}
```
- Navegações entre documentos (MPA) usam `@view-transition { navigation: auto; }`, o que não se aplica à navegação client-side do Next.js.
- React e Next.js têm suporte a view transitions em estágio experimental (componente `ViewTransition` no React; flag `experimental.viewTransition` no Next.js). **Verifique o status atual na documentação antes de usar**; não presuma estabilidade.
- Confira o suporte por navegador no MDN e sempre mantenha o fallback.

## Técnica 2 — Overlay GSAP no App Router
O App Router não oferece "exit animation" nativa. Padrão confiável:
1. Um componente `TransitionLink` intercepta o clique (`e.preventDefault()`).
2. Anima um overlay cobrindo a tela (GSAP timeline).
3. Ao final da cobertura, chama `router.push(href)` (`useRouter` de `next/navigation`).
4. A nova rota anima a saída do overlay na entrada. `app/template.tsx` remonta a cada navegação e é um bom lugar para a animação de entrada.

```tsx
'use client';
import { useRouter } from 'next/navigation';
import { gsap } from '@/motion/gsap';

export function TransitionLink({ href, children }: { href: string; children: React.ReactNode }) {
  const router = useRouter();
  return (
    <a
      href={href}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; // respeita nova aba
        e.preventDefault();
        gsap.to('.page-overlay', {
          yPercent: 0, duration: 0.7, ease: 'power3.inOut',
          onComplete: () => router.push(href),
        });
      }}
    >
      {children}
    </a>
  );
}
```
Use `router.prefetch(href)` no hover/foco para reduzir a espera.

## Técnica 3 — Mudança de estado com Flip
Para layouts que se reorganizam (grid → detalhe, filtros):
```ts
import { Flip } from 'gsap/Flip';
gsap.registerPlugin(Flip);

const state = Flip.getState('.card');
// ...altera o DOM/classes...
Flip.from(state, { duration: 0.7, ease: 'power2.inOut', absolute: true });
```

## Preloader / Intro
- Só exista se houver assets críticos pesados (3D, vídeo) ou se a intro fizer parte do conceito.
- Progresso real (assets carregados), não fake timers.
- Mostrar apenas na primeira visita da sessão (`sessionStorage`).
- Nunca atrasar o LCP de conteúdo textual sem necessidade.

## Checklist
- [ ] Elemento de continuidade definido entre telas
- [ ] Fallback sem View Transitions
- [ ] Ctrl/Cmd+clique abre nova aba normalmente
- [ ] Foco movido para o novo conteúdo (ex.: `<h1>` com `tabIndex={-1}`) após a navegação
- [ ] Versão de movimento reduzido
