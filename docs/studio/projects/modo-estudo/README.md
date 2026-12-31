# Modo Estudo: Aprovum Cinematic White

**Conceito:** a aula é um percurso com estações, não um documento. O texto do catálogo não muda; muda a forma como cada parte dele se apresenta.

## Auditoria
- Tela: `src/app/(app)/aula/[id]/{page,reader,levels-panel}.tsx`. Dados vêm de `lesson_sections` e do catálogo; progresso em `learning_progress` e no aparelho (`useStored`).
- Ferramentas fixas, post-its, PDF e Mentor por voz: `src/components/aula/study-tools.tsx`.
- O catálogo (cerca de 20 mil seções) segue formas repetidas: pegadinhas com gabarito (92%), resumo em pergunta e resposta (99%), casos numerados (97% dos exemplos).

## Peças
- `src/domain/content/blocos.ts`: lê essas formas. O que não encaixa continua texto. Os testes garantem que nenhuma palavra se perde.
- `src/components/aula/editorial/`: certo ou errado, pergunta e resposta, ficha de dispositivo, precedentes, lista de domínio.
- `src/components/aula/estudo/`: cabeçalho em três estados, módulos, capa, percurso, capítulo, ajustes de leitura, movimento.
- `src/components/practice-card.tsx`: situação, resolução, entendi.
- `src/domain/experiencia.ts`: níveis performance, equilibrado e cinemático, automáticos ou fixados pelo aluno (`html[data-nivel]`).

## Cores por categoria
Lei laranja, doutrina roxo, jurisprudência azul, atenção vermelho, memória e conclusão verde, texto grafite. O nome da categoria está sempre escrito.

## Barra de ferramentas: o estojo
Quatro instrumentos renderizados no Blender (`public/estojo`, 9 ângulos cada) numa bandeja de cristal (GlassEffect). `src/components/aula/estojo/`:
- `giro.ts`: ângulo segue dedo, rolagem e inclinação. `voo.ts`: marca-texto e lupa vão até o trecho e voltam (fora do nível performance e de movimento reduzido).
- `vaga.ts`: ao rolar, a barra abre lugar para o anel de progresso, que substitui a antiga faixa e abre o índice do módulo.
