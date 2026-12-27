# Workflow: morphing 3D

Morph é transformação de geometria. Troca por dissolução, corte escondido ou troca de escala não conta.

1. **Classifique** o par: mesma topologia, forma próxima ou forma e gênero diferentes (esfera, cérebro, árvore).
2. **Escolha a correspondência**
   - *Mesma topologia*: shape keys com formas intermediárias em arco. Linha reta entre vértices opostos encolhe o objeto no meio.
   - *Gênero igual, malha diferente*: gere uma malha comum e projete-a nas duas formas (Shrinkwrap com passos de suavização), depois shape keys.
   - *Gênero diferente*: campos de distância em grade (128³ a 256³), `d(t) = (1-s)·d0 + s·d1 + arco`, marching cubes por quadro, malha gravada como sequência ou cache Alembic. Mantenha a mesma grade para não cintilar.
   - *Partículas*: transporte ótimo entre nuvens, com atraso por distância à frente de onda.
3. **Frente de transição**: a mudança percorre o objeto (altura, espiral, raio), em vez de acontecer em todo lugar ao mesmo tempo.
4. **Volume**: meça por quadro com `bmesh.calc_volume`. Variação sem justificativa acima de 10%: acrescente formas intermediárias.
5. **Material**: interpole parâmetros com a mesma frente. Não use Mix de duas aparências finais: a do meio precisa parecer matéria.
6. **Tempo**: antecipação de 10 a 15%, meio rápido, chegada com assentamento.
7. **Prova**: clay do início, 25%, 50%, 75% e fim. O quadro do meio, sozinho, deve parecer um objeto plausível.

Funcional: `templates/cinematic_template.py` (esfera que se enrola em concha, 7 formas intermediárias, mesma malha).
