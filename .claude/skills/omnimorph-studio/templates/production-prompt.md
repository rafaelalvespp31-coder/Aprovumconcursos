# Prompt para ferramentas generativas

O prompt **deriva do plano validado**. Sem plano, não escreva prompt.

## Ordem de preferência
1. **Quadro inicial e final** (e intermediários, se aceitos) renderizados pelo motor: a IA preenche acabamento, não inventa a transformação.
2. **Vídeo do motor como referência** (video-to-video): a geometria e o tempo ficam seus.
3. **Só texto:** último recurso; peça trechos curtos, um por fase.

Confira na ferramenta real quais entradas, durações e proporções existem. Não presuma parâmetros.

## Estrutura (em inglês costuma funcionar melhor)
```
[SHOT] {lens}mm, {move}, {duration}s, single continuous take, no cuts.
[START] {origem: forma, material, posição no quadro}.
[TRANSFORMATION]
 0.0–{t1}s: {fase 1: parte + verbo físico + força}.
 {t1}–{t2}s: {fase 2}.
[CORRESPONDENCE] the {parte da origem} becomes the {parte do destino}; ...
[END] {destino: pose, material, o que resta da origem}.
[LIGHT & LOOK] {luz com direção e função}; {estilo em decisões visuais}.
[PHYSICS] {peso, apoio, atraso}.
[KEEP] {identidade a preservar}.
[AVOID] cross-dissolve, cut, extra limbs, floating feet, text artifacts.
```

Exemplo de verbo físico: *the upper terminal of the S narrows into a snout while its flat section rounds into a neck; scales push through the gold one by one behind a wave travelling from head to tail.* Evite "magically morphs into an epic dragon".

## Regras
- Uma transformação por geração; una trechos pelo último quadro de um = primeiro do outro.
- Ferramentas sem campo negativo: converta `[AVOID]` em afirmação ("one continuous solid body, feet planted").
- Logotipo e texto entram na composição, nunca pela geração.
- Estime o custo e peça autorização antes de gastar créditos.
- Pessoa real só com autorização de uso de imagem, sem alterar rosto ou corpo.
- Resultado passa por `audit_frames.py` (`ffmpeg -i v.mp4 q/%05d.png`), como qualquer render.
