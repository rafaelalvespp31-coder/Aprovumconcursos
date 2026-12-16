---
name: premium-art-direction
description: Método do art-director para criar direção de arte premium e autoral para websites — tradução visual do conceito, paleta, materiais, iluminação, linguagem de imagem e design tokens. Use ao definir ou revisar a identidade visual de um projeto do estúdio.
---

# Premium Art Direction

> **Responsável:** `art-director`. Esta skill produz valores (cores, tokens, materiais, iluminação).
> O `creative-director` não a utiliza: ele entrega a **intenção** visual em `concept.md`, que é a entrada do passo 1 abaixo.

## Quando usar
- Criar `art-direction.md` de um projeto.
- Revisar se uma implementação mantém a identidade visual.
- Resolver dúvidas do tipo "isso está genérico?".

## Processo
1. **Ancorar no conceito.** Releia a frase-conceito, as palavras-chave e a estratégia criativa de `concept.md`. Para cada palavra-chave, escreva uma tradução visual concreta (ex.: "silêncio" → muito espaço negativo, paleta de baixa saturação, poucos elementos por tela).
2. **Definir a tensão visual.** Todo visual premium tem um contraste dominante: escala (tipografia gigante × texto mínimo), material (fosco × brilhante), ritmo (denso × vazio), cor (neutro × acento único). Escolha 1 ou 2 e documente.
3. **Paleta funcional.**
   - 1 fundo dominante, 1–2 superfícies, 2 níveis de texto, 1 acento (no máximo 2).
   - Defina em OKLCH quando possível (`oklch(L C H)`), pois facilita variações perceptualmente uniformes. Forneça HEX como fallback documental.
   - Verifique contraste de todos os pares texto/fundo (WCAG AA).
4. **Materiais.** Decida explicitamente: grão/ruído, blur, sombras (ou ausência), raios de borda, linhas finas, profundidade, acabamentos de superfície (fosco, acetinado, brilhante, metálico), inclusive para materiais 3D.
5. **Iluminação.** Defina a luz como elemento de direção: direção (rasante, frontal, contraluz), qualidade (dura/suave), temperatura (quente/fria), contraste e o **estado visual** da luz em cada capítulo. Vale para fotografia, vídeo e cenas 3D. Como a luz passa de um estado a outro (transição, tempo, gatilho, versão com movimento reduzido) é decisão do motion-engineer.
6. **Linguagem de imagem.** Enquadramento, tratamento de cor, proporções, uso de vídeo/3D. Liste os assets necessários com dimensões e formato.
7. **Tokens.** Exporte em duas camadas:

```css
:root {
  /* Primitivos */
  --ink-950: oklch(0.15 0.01 260);
  --paper-50: oklch(0.97 0.01 90);
  --signal-500: oklch(0.68 0.19 35);

  /* Semânticos (usados pelos componentes) */
  --color-bg: var(--ink-950);
  --color-text: var(--paper-50);
  --color-accent: var(--signal-500);

  --radius-sm: 2px;
  --space-unit: 0.5rem;
}
```

Os tokens desta skill cobrem cor, tipografia, espaço, grade, raios, bordas e materiais. **Não incluem tokens de movimento** (easing, duração, delay): esses valores são definidos exclusivamente pelo motion-engineer no `motion-spec.md`.

8. **Intenção estética do movimento (opcional, só em palavras).** Se ajudar o motion-engineer, descreva em uma ou duas frases o caráter visual que o movimento deve ter para combinar com a identidade (ex.: "contido", "suave", "abrupto como um corte de luz", "cinematográfico e lento"). Sem curvas, números, durações, técnicas ou regras de `prefers-reduced-motion`.

## Anti-padrões (rejeitar)
- Gradiente roxo/azul genérico de SaaS sem motivo conceitual.
- Cards com sombra padrão e cantos de 12–16 px como linguagem principal.
- Ícones de stock e ilustrações "corporate memphis".
- Mais de um acento competindo por atenção.
- Efeitos (glassmorphism, glow, parallax) usados como enfeite sem relação com o conceito.

## Checklist de saída
- [ ] Cada palavra-chave do conceito tem tradução visual documentada
- [ ] Tensão visual dominante definida
- [ ] Paleta com tabela de contraste
- [ ] Materiais, iluminação e linguagem de imagem descritos
- [ ] Lista de assets com formato/dimensão
- [ ] Bloco de tokens primitivos + semânticos, sem tokens de movimento
- [ ] Nenhum valor de easing, duração, comportamento de interação ou regra de movimento reduzido
