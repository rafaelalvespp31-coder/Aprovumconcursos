---
name: interface-motion
description: Vídeos que mostram aplicativos, telas e interfaces — demonstração de produto digital, tela real em movimento, foco em função, vidro e transição de estado. Use para vídeo de app, demo, tutorial ou anúncio de software. Para microinterações dentro do site, use advanced-interactions.
---

# Interface Motion

Mostre **a decisão que a interface facilita**, não a interface.

## Verdade
- Só telas e funções que existem. Capture do app real (Playwright em 2×) ou reconstrua a partir da captura, sem acrescentar botões, números ou resultados.
- Dados de exemplo são fictícios e plausíveis; nunca dados de usuários reais.
- Conteúdo de questão ou lei: texto vigente conferido. Diga o que não pôde conferir.

## Linguagem
1. **Um foco por vez.** Escureça ou afaste o resto (30–40%), não aplique zoom em tudo.
2. O elemento **viaja** entre estados: o cartão que abre é o mesmo que estava na lista.
3. Cursor ou toque antecede a reação em 2 a 4 quadros; a interface responde em até 6.
4. Ritmo de uso, não de demo: hesita onde o usuário hesitaria.
5. Escala: se o texto não se lê no celular do espectador, aproxime ou refaça maior.
6. Vidro e profundidade só quando separam planos de informação.

## Execução
HTML/Canvas/WebGL com `rendering/capture.mjs` (contrato `window.scene.seek(t)`). DOM serve para UI fiel; shader para refração. Todo estado é função pura de `t`: sem `setTimeout`, sem transição CSS, sem mola que dependa do quadro anterior.
Mola amortecida em função do tempo: `1 + A*sin(w*t)*exp(-k*t)`.

## Conferência
Texto medido dentro das margens · área segura vertical · estado final igual ao do app real · cada som casa com uma mudança visível.
