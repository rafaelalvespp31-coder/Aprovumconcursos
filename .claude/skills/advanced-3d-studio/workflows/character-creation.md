# Workflow: criação de personagem

1. **Ficha**: idade, proporção em cabeças, peso, papel, expressão de repouso, três traços que o distinguem. Pessoa real identificável: só com autorização, e sem situação degradante.
2. **Forma base**: malha anatômica com licença compatível (registre em `assets/SOURCES.md`) ou blocagem por SDF. Geometria inventada do zero não sustenta close de rosto: diga isso ao usuário e proponha a malha base ou a estilização.
3. **Escultura** em três frequências; assimetria leve (1 a 2%) desde as massas.
4. **Retopologia**: loops de olho e boca, 15 a 40 mil quads; UV por região com densidade maior no rosto.
5. **Pele**: `human_skin`, com escala real. Mapas de tom por zona, poros por região, menos poro na pálpebra.
6. **Olhos**: córnea separada (IOR 1,376), íris em profundidade, menisco lacrimal, oclusão da pálpebra. Olho sem reflexo está morto.
7. **Cabelo e roupa**: curvas em três camadas; roupa simulada na pose final.
8. **Rig e corretivos**: `animation-and-rigging.md`. Teste com dez poses.
9. **Luz**: `human_portrait`, principal a 35 a 45 graus, uma captura em luz dura para revelar erro de forma.
10. **Controle**: close de olho, boca e mão; perfil; costas. Vale da estranheza: compare com foto na mesma luz e lente.

Limite honesto: humano hiper-realista depende de escaneamento ou escultura manual. Sem isso, entregue estilizado bem resolvido ou plano que não peça close.
