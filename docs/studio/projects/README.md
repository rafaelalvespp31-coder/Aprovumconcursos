# Iniciativas do estúdio

Cada página ou experiência criada com o estúdio tem uma pasta `docs/studio/projects/<slug>/` com as specs:
`brief.md`, `concept.md`, `art-direction.md`, `ux-architecture.md`, `copy.md`, `motion-spec.md`, `qa-report.md` e `audit-log.md` (só acréscimos).

## Como começar
1. Copie `docs/studio/templates/brief.md` para `docs/studio/projects/<slug>/brief.md` e preencha os 10 campos.
2. Peça ao Claude Code: "Inicie a iniciativa `<slug>` seguindo o pipeline do estúdio".

O código é implementado no app (`src/`), na etapa 5 do pipeline, depois da revisão humana das specs.
