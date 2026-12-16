---
name: scroll-storytelling
description: Como estruturar narrativas guiadas por scroll — capítulos, ritmo, seções fixadas (pin), scrub, snap, smooth scroll com Lenis e integração com ScrollTrigger. Use ao desenhar o arco narrativo de um site ou ao implementar sequências de scroll.
---

# Scroll Storytelling

Docs: ScrollTrigger https://gsap.com/docs/v3/Plugins/ScrollTrigger/ · Lenis https://github.com/darkroomengineering/lenis

> **Quem usa cada parte:**
> - Seção 1 (desenho narrativo): `creative-director` (arco e capítulos) e `ui-ux-architect` (estrutura das seções).
> - Seções 2 a 4 (padrões técnicos, smooth scroll e regras): `motion-engineer`. Os outros agentes não escrevem código a partir delas.
> - A coluna "Técnica" da tabela abaixo expressa **intenção**; a técnica final é decidida no `motion-spec.md`.

## 1. Desenho narrativo (antes do código)
Estruture o site como um roteiro:

| Capítulo | Função | Ritmo | Técnica |
|---|---|---|---|
| Abertura | Estabelecer o mundo | Lento, contemplativo | Hero em tela cheia, revelação tipográfica |
| Tensão | Apresentar o problema/desejo | Acelera | Sequência fixada com scrub |
| Revelação | Produto/ideia central | Pausa dramática | Pin longo, 3D ou transformação visual |
| Prova | Detalhes, credibilidade | Leitura confortável | Scroll livre, revelações leves |
| Resolução | Ação | Calmo, claro | Composição limpa, CTA evidente |

**Regra de ritmo:** alterne trechos de alta intensidade (pin/scrub) com trechos de leitura livre. Pins consecutivos cansam.

## 2. Padrões técnicos

### Revelação simples ao entrar na viewport
```ts
gsap.from('.block', {
  y: 60, autoAlpha: 0, duration: 1, ease: 'power3.out',
  scrollTrigger: { trigger: '.block', start: 'top 80%', toggleActions: 'play none none reverse' },
});
```

### Sequência fixada com scrub
```ts
const tl = gsap.timeline({
  scrollTrigger: {
    trigger: '.chapter',
    start: 'top top',
    end: '+=200%',          // duração do pin em distância de scroll
    pin: true,
    scrub: 1,               // número = suavização em segundos
    // snap: { snapTo: 'labels', duration: 0.4 },  // opcional
  },
});
tl.addLabel('a').to('.layer-1', { yPercent: -50 })
  .addLabel('b').to('.layer-2', { autoAlpha: 1 });
```

### Scroll horizontal dentro de seção vertical
```ts
const track = document.querySelector<HTMLElement>('.track')!;
gsap.to(track, {
  x: () => -(track.scrollWidth - window.innerWidth),
  ease: 'none',
  scrollTrigger: {
    trigger: '.horizontal',
    pin: true,
    scrub: 1,
    end: () => '+=' + (track.scrollWidth - window.innerWidth),
    invalidateOnRefresh: true, // recalcula valores funcionais no resize
  },
});
```
Para animar elementos dentro do trecho horizontal, use `containerAnimation` no ScrollTrigger interno.

## 3. Smooth scroll com Lenis (somente se aprovado no motion-spec)
```bash
npm install lenis
```
```ts
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const lenis = new Lenis();
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add((time) => lenis.raf(time * 1000));
gsap.ticker.lagSmoothing(0);
// cleanup: lenis.destroy(); gsap.ticker.remove(fn)
```
Lenis também oferece integração para React (`lenis/react`); confira o README antes de usar. Desative ou não inicialize com `prefers-reduced-motion: reduce`.
Alternativa: `ScrollSmoother` (plugin GSAP), que exige estrutura `#smooth-wrapper` / `#smooth-content`. Escolha um, nunca os dois.

## 4. Regras
- `ScrollTrigger.refresh()` após carregar fontes (`document.fonts.ready`) e imagens que alterem altura.
- Ordem de criação dos ScrollTriggers deve seguir a ordem na página (ou usar `refreshPriority`).
- Em mobile, prefira pins mais curtos ou substitua por revelações simples (`matchMedia`).
- Barra de endereço móvel muda a altura: use `svh`/`dvh` com critério; considere `ScrollTrigger.config({ ignoreMobileResize: true })`.
- Nunca esconda o conteúdo atrás de uma sequência que o usuário não consegue pular.

## Checklist
- [ ] Tabela de capítulos com função e ritmo
- [ ] Alternância entre intensidade e respiro
- [ ] `markers` removidos em produção
- [ ] Refresh após fontes/imagens
- [ ] Versão mobile e de movimento reduzido definidas
