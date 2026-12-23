# PREMIUM WEB STUDIO — Diretrizes Permanentes

Este documento define o **estúdio de interface premium** do Aprovum: o processo e a equipe de agentes para criar páginas e experiências cinematográficas, imersivas e interativas (motion, GSAP, 3D) dentro do app. Cada iniciativa (ex.: nova landing, redesenho de uma área) tem uma pasta de specs em `docs/studio/projects/<slug>/`; o código vive no próprio app Next.js, em `src/`.

> O app usa uma versão do Next.js com mudanças incompatíveis: siga o `AGENTS.md` da raiz e consulte `node_modules/next/dist/docs/` antes de escrever código.

## 1. Filosofia

- **Conceito antes de código.** Nenhum site começa sem uma ideia central escrita em uma frase (o "conceito"). Toda decisão visual, de movimento e de interação deve servir a esse conceito.
- **Autoral, nunca genérico.** É proibido usar a estrutura padrão de landing page (hero + 3 cards de features + depoimentos + CTA) como ponto de partida. A estrutura nasce da narrativa do projeto.
- **Movimento com intenção.** Toda animação responde a uma pergunta: *o que ela comunica?* Animação decorativa sem função é removida.
- **Performance faz parte da estética.** Um site lindo que trava não é premium. 60 fps, LCP rápido e zero layout shift são requisitos de design.
- **Acessível por padrão.** `prefers-reduced-motion`, contraste, foco visível e navegação por teclado não são opcionais.

## 2. Estrutura do estúdio

```
CLAUDE.md                             entrada do Claude Code (importa AGENTS.md e este arquivo)
docs/studio/STUDIO.md                 diretrizes do estúdio (este arquivo)
docs/studio/pipeline.md               etapas, entradas e saídas, fronteiras
docs/studio/stack-reference.md        stack e links oficiais
docs/studio/templates/                templates de brief, direção de arte, motion-spec e QA
docs/studio/projects/<slug>/          specs de cada iniciativa (brief, concept, art-direction, ux, copy, motion-spec, qa-report, audit-log)
.claude/agents/                       subagentes especializados
.claude/skills/                       skills reutilizáveis
src/                                  código do app (implementação)
```

## 3. Equipe (subagentes)

| Agente | Papel | Escreve código? |
|---|---|---|
| `creative-director` | Validação do brief, conceito, posicionamento, narrativa, estratégia criativa (intenção), textos de interface (responsabilidade editorial), coordenação, aprovação final | Não |
| `art-director` | Identidade visual, paleta, tipografia, materiais, iluminação, linguagem de imagem, grade e espaçamento do sistema, design tokens (valores) | Não (apenas tokens/specs) |
| `ui-ux-architect` | Arquitetura de navegação e informação, organização das páginas, composição concreta de cada tela, fluxos, estrutura e comportamento dos componentes (UX), acessibilidade | Não (wireframes em texto/specs) |
| `motion-engineer` | GSAP, ScrollTrigger, timelines, transições, smooth scroll, direção de movimento da câmera 3D | Sim (camada de motion) |
| `creative-developer` | React, Next.js, Three.js / R3F, estrutura e build | Sim (aplicação) |
| `visual-qa-director` | Revisão visual, responsividade, performance, a11y | Não (só relatórios) |
| `ai-cinematic-reality-director` | Transformação cinematográfica de vídeos gravados (fora do fluxo de páginas; ver 3.5) | Não (briefs e renders de vídeo) |

**Fronteira de responsabilidade:** o creative-director define **o quê e por quê** (intenção); os especialistas definem **como** (valores e técnica). Nenhum agente decide valores de outra área.

### 3.1 Fronteira art-director × ui-ux-architect

| art-director | ui-ux-architect |
|---|---|
| Grade visual do sistema | Arquitetura de navegação |
| Breakpoints de layout (faixas) e número de colunas por faixa | Organização das páginas |
| Margens e espaçamentos de referência | Composição concreta de cada tela |
| Escala de espaçamento | Posicionamento e hierarquia dos elementos |
| Proporções visuais e regras de consistência | Fluxos de navegação |
| Identidade, cores, tipografia, materiais e iluminação | Estrutura e comportamento dos componentes em termos de experiência do usuário |

**Regra central:** o art-director estabelece as regras visuais e espaciais do sistema. O ui-ux-architect aplica essas regras para organizar cada página e cada experiência.

### 3.2 Fronteira art-director × motion-engineer

Valores de easing, durações e atrasos, o comportamento de movimento das interações e transições e a implementação de `prefers-reduced-motion` pertencem **exclusivamente ao motion-engineer**. O art-director pode apenas descrever a intenção estética do movimento (suave, abrupto, contido, cinematográfico), sem parâmetros técnicos, e não exporta tokens de movimento.

Divisão do "comportamento":
- **O que acontece** (o que é clicável, qual feedback existe, para onde a ação leva, que conteúdo precisa continuar acessível com movimento reduzido) → ui-ux-architect.
- **Como se move** (curva, tempo, coreografia, técnica, como a versão com movimento reduzido é implementada) → motion-engineer.
- **Como parece** (cor, tipo, borda, aparência de cada estado) → art-director.

### 3.3 Textos de interface

| Agente | Responsabilidade |
|---|---|
| creative-director | **Responsabilidade editorial:** escreve e aprova o texto final de interface (microcopy, nomes visíveis de seções e capítulos, rótulos, nomes acessíveis, mensagens de erro, confirmação e estados vazios), o tom de voz e a consistência textual entre idiomas. Entregável: `copy.md`. |
| ui-ux-architect | Define, para cada texto necessário, o **contexto, a função, a hierarquia, os requisitos** (o que precisa comunicar, extensão, idioma) e as **necessidades de acessibilidade** (nome acessível, anúncio, prefixo de erro). Usa marcadores `[TEXTO: id — função]`; não escreve o texto final. |
| creative-developer | **Implementa** no código os textos do `copy.md` e os nomes acessíveis conforme as especificações aprovadas; não inventa nem reescreve textos. |

- Nenhum agente escreve texto final de interface fora dessa divisão. Textos legais e dados do produto vêm do cliente; o creative-director os organiza, mas não os inventa.
- A regra de naming (seção 4.2) vale também para os textos: nenhum nome de marca, produto ou linha é criado em microcopy.
- Texto faltante na implementação aparece como marcador visível `[TEXTO PENDENTE: id]` e é reportado; nunca texto provisório inventado.

### 3.4 Câmera 3D

| Agente | Responsabilidade |
|---|---|
| art-director | **Composição, enquadramento, perspectiva visual e intenção estética** da câmera: o que cada quadro mostra, enquadramentos de início e fim (ou de cada estado), distância focal/campo de visão como escolha visual, o que nunca pode aparecer no quadro. |
| motion-engineer | **Direção de movimento da câmera:** quais movimentos existem (dolly, orbit, pan, tilt, travelling etc.), trajetórias entre os enquadramentos definidos pelo art-director, parâmetros de movimento, sincronização com scroll e com os demais elementos, e comportamento temporal (curvas, tempos, progresso, versão com movimento reduzido). |
| creative-developer | **Implementação técnica:** câmera, cena 3D, renderização, controles, integração com a camada de motion e otimização. |

- O motion-engineer não define um enquadramento: move a câmera **entre** enquadramentos aprovados pelo art-director. Se precisar de um enquadramento intermediário ou novo, pede ao art-director.
- O art-director não define trajetórias, tempos ou parâmetros de movimento.
- O creative-developer não altera trajetórias nem enquadramentos; reporta inviabilidades técnicas.

### 3.5 Transformação de vídeo

Pedidos para transformar um vídeo gravado seguem a skill `ai-cinematic-reality-transformation`, não o pipeline de páginas. O `creative-director` aprova conceito e resultado; o `ai-cinematic-reality-director` dirige imagem, luz, câmera, som e efeitos do vídeo; a sessão principal executa serviços externos, sempre depois de autorização de custo.

**Limitação nativa:** no Claude Code, subagentes não chamam outros subagentes. A **sessão principal é a orquestradora**: ela chama o `creative-director` para obter o plano e depois delega cada etapa ao agente indicado, na ordem definida em `docs/studio/pipeline.md`.

## 4. Pipeline obrigatório

1. **Brief** → `docs/studio/projects/<slug>/brief.md` (template em `docs/studio/templates/brief.md`, com 10 campos obrigatórios)
2. **Validação do brief, conceito e plano** → `creative-director` (bloqueia se objetivo, público-alvo ou ação desejada não estiverem COMPLETOS — ver seção 4.1)
3. **Direção de arte** → `art-director` → `art-direction.md` + tokens
4. **Arquitetura de experiência** → `ui-ux-architect` → `ux-architecture.md` (inclui o inventário de necessidades de texto)
   - **Textos de interface** → `creative-director` → `copy.md` (a partir do inventário; pode correr em paralelo à etapa 5)
5. **Motion spec** → `motion-engineer` → `motion-spec.md`
6. **Implementação** → `creative-developer` (estrutura, layout, WebGL) + `motion-engineer` (animações)
7. **QA** → `visual-qa-director` → `qa-report.md`
8. **Correções** → volta ao agente responsável → novo QA
9. **Aprovação** → `creative-director`

Nenhuma etapa pula a anterior. Se um documento de entrada não existe, o agente para e informa o que falta.

A lista acima é o resumo do fluxo. A **numeração oficial das etapas** (0–8, com 3b para os textos), as entradas, as saídas e as skills de cada etapa estão em `docs/studio/pipeline.md`; agentes e registros citam as etapas por essa numeração.

### 4.1 Regra de validação do brief

Cada um dos 10 campos obrigatórios recebe um status: **COMPLETO**, **PARCIAL** ou **AUSENTE** (`A DEFINIR` conta como AUSENTE).

| Campos bloqueantes (público-alvo, objetivo principal, ação desejada) | Resultado |
|---|---|
| AUSENTE | **Bloqueia** |
| PARCIAL | **Bloqueia** |
| COMPLETO (os três) | Permite avançar |

- O creative-director **não pode decidir sozinho** que uma informação parcial é suficiente. Na dúvida entre PARCIAL e COMPLETO, classifica como PARCIAL e pergunta ao cliente.
- Brief bloqueado → a resposta contém somente: tabela de validação, campos incompletos, perguntas objetivas ao cliente e, por fim, uma seção curta **"Próximo passo"**. Sem conceito, sem hipóteses, sem plano de delegação.
- Hipóteses de trabalho para campos **não bloqueantes** só são registradas quando os três campos bloqueantes estiverem COMPLETOS.

### 4.2 Naming

A **criação de nomes de marcas não faz parte das atribuições atuais do estúdio**. Nenhum agente inventa nome de marca, de produto ou de linha. Se o nome estiver ausente no brief, o creative-director solicita ao cliente. O campo "Nome da marca" é obrigatório (não bloqueante): sem ele, o conceito pode avançar usando o marcador `[NOME DA MARCA]`, nunca um nome inventado.

## 5. Stack aprovada

- **Framework:** Next.js (App Router) + React + TypeScript
- **Estilo:** CSS Modules ou Tailwind CSS, sempre com design tokens em CSS custom properties
- **Motion:** GSAP 3 + ScrollTrigger (+ `@gsap/react` com `useGSAP`); Lenis para smooth scroll quando justificado
- **3D/WebGL:** Three.js, preferencialmente via React Three Fiber + Drei
- **Fontes:** `next/font` (local ou Google Fonts), fontes variáveis quando possível

Detalhes e links oficiais: `docs/studio/stack-reference.md`. **Nenhuma dependência é instalada sem que o projeto exista e o plano tenha sido aprovado.**

## 6. Regras invioláveis

- **Contexto atualizado:** antes de executar qualquer tarefa, todo agente (e a sessão principal) lê diretamente do disco a versão atual do `AGENTS.md`, do `docs/studio/STUDIO.md`, do `docs/studio/pipeline.md` e do próprio arquivo de agente. O contexto injetado no início da sessão pode estar desatualizado; em caso de divergência, vale o disco, e a divergência é reportada.
- Não contratar APIs nem instalar serviços pagos.
- Não apagar arquivos existentes sem pedido explícito.
- Não inventar APIs, props ou opções de biblioteca. Em caso de dúvida, consultar a documentação oficial (links em `docs/studio/stack-reference.md`) antes de escrever o código. Se não for possível verificar, declarar a incerteza.
- Não inventar nomes de marcas, produtos ou linhas (ver seção 4.2).
- Não criar agentes ou skills redundantes. Antes de criar um novo, verificar se um existente pode ser estendido.
- Toda animação precisa de fallback para `prefers-reduced-motion: reduce`.
- Todo efeito WebGL precisa de fallback estático e limpeza de recursos (`dispose`).
- Todo `gsap`/`ScrollTrigger` em React precisa de escopo e cleanup (`useGSAP` ou `gsap.context().revert()`).
- Imagens sempre com dimensões definidas (evitar CLS) e formatos modernos (AVIF/WebP).

## 7. Padrões de qualidade (Definition of Done)

- Larguras de validação: 360, 390, 768, 1024, 1280, 1440, 1920 px. São larguras de teste, não breakpoints de layout: os breakpoints de layout (faixas e colunas) são definidos pelo art-director no `art-direction.md` de cada projeto, referência única para todos os agentes e skills.
- Animações rodando a ~60 fps em desktop médio; sem jank perceptível em mobile médio.
- Core Web Vitals alvo: LCP < 2,5 s · INP < 200 ms · CLS < 0,1.
- Contraste WCAG AA (4.5:1 texto normal, 3:1 texto grande).
- Navegação completa por teclado, foco visível, landmarks semânticos.
- `qa-report.md` aprovado sem itens bloqueantes.

## 8. Convenções

- Idioma da documentação: português. Código, nomes de arquivos e identificadores: inglês.
- Slugs de projeto em `kebab-case`.
- Commits (quando houver git): mensagens curtas no imperativo.
