# Técnicas de morphing: escolha e receitas

## Decisão
Responda em ordem; a primeira que servir costuma ser a certa.

1. **A origem é feita de traços e o destino tem membros, galhos ou pontas?** → `strand`
2. **Ambos são planos e devem continuar planos?** → `contour`
3. **O destino é máquina, produto ou arquitetura?** → `mechanical`
4. **O material de um dos lados é ou pode ser líquido?** → `liquid`
5. **Massas compactas de topologia diferente (cubo → rosto)?** → `volumetric`
6. **Um vira muitos, muitos viram um, ou a ideia é memória, pó ou dado?** → `particles`
7. **O que muda é o lugar, não um objeto?** → `environment`

Partículas em sétimo lugar por hábito, não por acaso: elas resolvem qualquer par e por isso não dizem nada sobre nenhum. Precisam de um motivo dramático.

**Combinar:** um método principal conduz, um secundário atua em janela curta e local (exemplo: `strand` no corpo, partículas só na ponta da cauda). Dois métodos com o mesmo peso viram confusão.

## Encontrar correspondências
1. **Pontas livres** da origem → extremidades do destino (cabeça, cauda, mão, mastro).
2. **Maior massa** → tronco ou centro de gravidade.
3. **Furos** → olhos, vãos, janelas, rodas. Um furo sem par precisa fechar em cena, com causa.
4. **Junções** → articulações.
5. **Direção de leitura** → direção do olhar ou do movimento.
6. **O que falta** no destino brota de uma parte já convertida, nunca do vazio.

Se nada casar, use uma **forma-ponte** que pertença aos dois (relógio → sol → olho) ou gire o objeto até a silhueta coincidir.

## Os métodos
### contour — `scripts/morph2d.py`
Correspondência cíclica por posição e tangente. Ver `2d-animation.md`.

### strand — `scripts/strand_morph.py`
Linha central e raio, com pele de topologia fixa. Interpola direção e comprimento, não posição: um braço dobra em vez de encolher. Ver `3d-animation.md`.

### volumetric (receita)
Interpole campos de distância com sinal, não malhas.
1. Converta A e B em SDF no mesmo grid (128³ para prévia, 256³ no final). Alinhe antes centro, escala e eixo principal.
2. Não use `lerp(A, B, t)` puro: ele evapora partes que não se sobrepõem. Deforme os dois campos por um **warp** que leve os marcos de A até os de B e misture o campo já alinhado: `d(x) = lerp(A(warpA(x,t)), B(warpB(x,t)), k(x,t))`, com `k` variando no espaço como frente de onda.
3. Extraia a malha por quadro (marching cubes: `skimage.measure.marching_cubes`; no Blender, modificadores Volume to Mesh ou Remesh em modo voxel).
4. A topologia muda a cada quadro: textura em **espaço de objeto** (triplanar), nunca UV. Detalhe fino entra como deslocamento depois que o volume assentou.

### liquid (receita)
- **Barato e controlável:** metaballs ou união suave de SDFs (`smin`), com centros presos aos marcos de A que migram aos de B. O raio de fusão alto no meio e baixo nas pontas devolve a definição.
- **Simulado:** Mantaflow (Blender) ou FLIP (Houdini) com colisor em forma de B e força de atração. Não converge sozinho para a forma exata: nos 15% finais, misture com a malha de B.
- Conserve o volume visível, faça o fio afinar antes de romper e ligue a ondulação à velocidade. Mercúrio: tensão alta, gotas redondas. Gel: lento, volta à forma. Água: respingo e transparência.

### mechanical (receita)
1. Separe o destino em peças rígidas com função (painel, eixo, trilho, dobradiça).
2. Aloque cada peça na superfície ou no miolo da origem. Peças da casca carregam a cor e a textura da origem.
3. Dê a cada uma **um grau de liberdade**: eixo de rotação ou trilho. Teletransporte e escala são proibidos.
4. Ordene: destravar → abrir → estender → girar → encaixar → travar. Uma peça só anda se a que a prende já saiu.
5. Verifique interpenetração nos quadros-chave (BVH overlap: `mathutils.bvhtree`).
6. Tempo mecânico: aceleração breve, parada seca com 1 a 2 quadros de ricochete.

### particles — `scripts/particles.py`
Ver `workflows/particle-transformation.md`.

### environment
Ver `workflows/environment-transformation.md`.

## Tornar a transformação única
- **Quem começa?** Um ponto dispara (a cabeça acorda); o resto obedece com atraso.
- **Que força age?** Pressão, crescimento, calor, corrente, engrenagem, respiração. Uma só domina.
- **O que resiste?** A parte que demora mais dá peso e suspense.
- **O que sobra?** Um traço da origem no fim fecha o conceito.

Se trocar origem e destino não mudar nada no plano, ele é genérico: refaça.
