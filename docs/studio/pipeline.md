# Pipeline do Estúdio

A sessão principal do Claude Code é a **orquestradora**. Subagentes não chamam outros subagentes; cada etapa é delegada pela sessão principal.

**Antes de cada etapa:** o agente lê do disco o `docs/studio/STUDIO.md`, este arquivo e o próprio arquivo de agente (`docs/studio/STUDIO.md`, seção 6, "Contexto atualizado"). A sessão principal inclui essa instrução ao delegar.

```
brief.md
   │
   ▼
[0] creative-director ──► validação do brief (10 campos obrigatórios)
   │        │
   │        └── campo bloqueante AUSENTE ou PARCIAL ──► perguntas ao cliente ──► brief atualizado
   ▼
[1] creative-director ──► concept.md (conceito, posicionamento, narrativa,
   │                                  estratégia criativa, plano de delegação)
   │
   ▼
[2] art-director ───────► art-direction.md (paleta, tipografia, materiais,
   │                                       iluminação, grade do sistema, tokens)
   │
   ▼
[3] ui-ux-architect ────► ux-architecture.md (inclui necessidades de texto)
   │
   ├──► [3b] creative-director ──► copy.md (textos de interface; em paralelo à etapa 4)
   ▼
[4] motion-engineer ────► motion-spec.md
   │
   ▼
   ✋ Revisão humana das specs (aprovar antes de instalar qualquer dependência)
   │
   ▼
[5] creative-developer ─► scaffold Next.js, layout, componentes, WebGL
[6] motion-engineer ────► animações, scroll, transições
   │
   ▼
[7] visual-qa-director ─► qa-report.md
   │        │
   │        └── achados ──► agente responsável corrige ──► volta ao [7]
   ▼
[8] creative-director ──► veredito final
```

## Entradas e saídas

| Etapa | Agente | Lê | Escreve | Skills principais |
|---|---|---|---|---|
| 0 | creative-director | brief | tabela de validação + perguntas/hipóteses | — (usa `docs/studio/templates/brief.md`) |
| 1 | creative-director | brief validado | concept.md | scroll-storytelling (seção 1, desenho narrativo) |
| 2 | art-director | brief, concept | art-direction.md | premium-art-direction, premium-typography |
| 3 | ui-ux-architect | concept, art-direction | ux-architecture.md | premium-ui-ux, responsive-experience, scroll-storytelling |
| 3b | creative-director | concept, ux-architecture (necessidades de texto), brief | copy.md | — |
| 4 | motion-engineer | concept, art-direction, ux | motion-spec.md | gsap-motion, immersive-webgl, scroll-storytelling, cinematic-transitions, advanced-interactions, nexus-immersive-interface-engine |
| 5 | creative-developer | todas as specs (inclui copy.md) | código | immersive-webgl, premium-ui-ux, responsive-experience, premium-typography, nexus-immersive-interface-engine |
| 6 | motion-engineer | motion-spec + código | código `src/motion` | gsap-motion, immersive-webgl, scroll-storytelling, cinematic-transitions, advanced-interactions, nexus-immersive-interface-engine |
| 7 | visual-qa-director | specs + código | qa-report.md | visual-quality-control, responsive-experience |
| 8 | creative-director | qa-report | veredito em concept.md | — |

## Fronteiras de responsabilidade

| Decisão | Dono | Os outros fornecem |
|---|---|---|
| Conceito, posicionamento, narrativa, capítulos | creative-director | — |
| Estratégia criativa (intenção visual, de movimento e interação) | creative-director | — |
| Identidade, paleta, tipografia, materiais, iluminação, linguagem de imagem, tokens (sem tokens de movimento) | art-director | creative-director: intenção |
| Grade visual do sistema, breakpoints de layout (faixas) e colunas por faixa (referência única do projeto), margens e espaçamentos de referência, escala de espaçamento, proporções e regras de consistência | art-director | — |
| Arquitetura de navegação, organização das páginas, composição concreta de cada tela, posicionamento e hierarquia dos elementos, fluxos | ui-ux-architect | art-director: grade e espaçamento; creative-director: capítulos |
| Estrutura e comportamento dos componentes em termos de experiência, estados, acessibilidade | ui-ux-architect | art-director: aparência dos componentes |
| Easings, durações, atrasos, ScrollTrigger, comportamento de movimento das interações e transições, implementação de `prefers-reduced-motion` | motion-engineer | creative-director: ritmo pretendido; art-director: intenção estética do movimento (só em palavras) |
| Câmera 3D: composição, enquadramentos, perspectiva visual e intenção estética | art-director | creative-director: intenção |
| Câmera 3D: direção de movimento (movimentos, trajetórias entre enquadramentos aprovados, parâmetros, sincronização, comportamento temporal) | motion-engineer | art-director: enquadramentos; ui-ux-architect: requisitos de experiência |
| Câmera 3D e cena: implementação técnica, renderização, controles, integração, otimização | creative-developer | art-director e motion-engineer: specs (`docs/studio/STUDIO.md`, seção 3.4) |
| Texto final de interface (microcopy, nomes visíveis, rótulos, nomes acessíveis, mensagens), tom de voz e consistência textual | creative-director | ui-ux-architect: contexto, função, hierarquia, requisitos e necessidades de acessibilidade de cada texto; cliente: textos legais e dados do produto |
| Código de aplicação, WebGL, build, implementação dos textos aprovados | creative-developer | todas as specs |
| Relatório de qualidade | visual-qa-director | — |
| Veredito final | creative-director | visual-qa-director: recomendação |

**Regra central art-director × ui-ux-architect:** o art-director estabelece as regras visuais e espaciais do sistema; o ui-ux-architect aplica essas regras para organizar cada página e cada experiência (detalhe em `docs/studio/STUDIO.md`, seções 3.1 e 3.2).

**Breakpoints:** os breakpoints de layout de cada projeto são as faixas da grade definidas pelo art-director no `art-direction.md`. As larguras de validação do `docs/studio/STUDIO.md`, seção 7, são larguras de teste. Nenhuma skill ou agente mantém um conjunto paralelo de breakpoints de layout.

Se uma decisão aparecer no documento do agente errado, ela vale apenas como sugestão para o dono da área.

## Como pedir na sessão principal
- "Inicie o projeto `<slug>`: chame o creative-director com o brief em `docs/studio/projects/<slug>/brief.md`."
- "Siga o plano de delegação do concept.md, etapa 2."
- "Rode o visual-qa-director no projeto `<slug>`."

Skills também podem ser usadas diretamente pela sessão principal quando a tarefa for pequena (ex.: ajustar uma animação usando a skill `gsap-motion`) sem passar pelo pipeline inteiro.

## Etapas 5 e 6 em paralelo
O creative-developer e o motion-engineer podem trabalhar em paralelo **somente** em arquivos diferentes: o developer prepara os componentes com refs e classes acordadas; o motion-engineer escreve em `src/motion/` e nos pontos de integração combinados.
