---
name: advanced-interactions
description: Microinterações e interações avançadas — cursor customizado, elementos magnéticos, hover com distorção, drag com inércia, reações ao ponteiro e feedback tátil-visual. Use ao implementar ou revisar interações ricas de ponteiro, toque e teclado.
---

# Advanced Interactions

Docs: Pointer Events (MDN) https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events · GSAP quickTo https://gsap.com/docs/v3/GSAP/gsap.quickTo() · Draggable https://gsap.com/docs/v3/Plugins/Draggable/ · Observer https://gsap.com/docs/v3/Plugins/Observer/

## Princípios
- **Feedback em < 100 ms.** Toda ação do usuário tem resposta visual imediata.
- **Interação reforça o conceito** (ex.: marca de precisão → cursor de mira fino; marca orgânica → resposta elástica).
- **Paridade de entrada:** o que o mouse faz, teclado e toque também conseguem (talvez de outra forma).

## Detectar capacidade, não dispositivo
```css
@media (hover: hover) and (pointer: fine) { /* cursor customizado, hover ricos */ }
@media (hover: none) { /* alternativas para toque */ }
```
```ts
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
```

## Cursor customizado
```ts
const cursor = document.querySelector<HTMLElement>('.cursor')!;
const xTo = gsap.quickTo(cursor, 'x', { duration: 0.4, ease: 'power3' });
const yTo = gsap.quickTo(cursor, 'y', { duration: 0.4, ease: 'power3' });

const onMove = (e: PointerEvent) => { xTo(e.clientX); yTo(e.clientY); };
window.addEventListener('pointermove', onMove, { passive: true });
// cleanup: removeEventListener
```
- Cursor com `pointer-events: none` e `position: fixed`.
- Não esconda o cursor nativo em campos de texto.
- Estados do cursor (hover em link, drag, vídeo) via `data-cursor="..."` nos elementos.

## Elemento magnético
```ts
function magnetic(el: HTMLElement, strength = 0.3) {
  const xTo = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'elastic.out(1, 0.4)' });
  const yTo = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'elastic.out(1, 0.4)' });
  const move = (e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    xTo((e.clientX - (r.left + r.width / 2)) * strength);
    yTo((e.clientY - (r.top + r.height / 2)) * strength);
  };
  const leave = () => { xTo(0); yTo(0); };
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerleave', leave);
  return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
}
```
Aplicar somente com ponteiro fino e sem `prefers-reduced-motion`.

## Drag com inércia
`Draggable` (plugin GSAP) para arrastar; `inertia: true` requer também o `InertiaPlugin` registrado. Verifique as opções na documentação antes de usar. Para carrosséis arrastáveis, mantenha também botões anterior/próximo acessíveis por teclado.

## Gestos e roda do mouse
`Observer` (plugin GSAP) normaliza wheel/touch/pointer para criar navegação por gesto (ex.: seções em tela cheia). Garanta que teclado (setas, PageDown, espaço) também funcione.

## Hover com distorção / WebGL
Efeitos de imagem com shader no hover pertencem à skill `immersive-webgl`. Mantenha a imagem HTML real por baixo (SEO, acessibilidade, fallback).

## Performance
- Listeners de `pointermove`/`scroll` com `{ passive: true }` quando não chamam `preventDefault`.
- Nunca ler layout (`getBoundingClientRect`) e escrever estilo alternadamente em loop; agrupe leituras.
- Use `quickTo`/`quickSetter` em vez de criar tweens a cada evento.

## Acessibilidade
- Todo elemento interativo customizado é focável e acionável por Enter/Espaço (prefira `<button>`).
- `:focus-visible` com o mesmo cuidado estético do hover.
- Sem `prefers-reduced-motion`: remover magnetismo, inércias exageradas e cursores com rastro.

## Checklist
- [ ] Interações sob media query de capacidade
- [ ] Listeners removidos no cleanup
- [ ] Paridade teclado/toque
- [ ] Sem layout thrashing
- [ ] Versão de movimento reduzido
