# Laboratório de motion

Dez experimentos independentes, um por técnica. São **provas de princípio**: leve o elo, não a cena. Vídeos em `renders/`, medições e folhas de contato em `audits/`, trilhas em `sound.py`.

| # | Vídeo | Tema pedido | Técnica (o que realmente foi usado) |
|---|---|---|---|
| 01 | `01-domino-certo` | Transformações físicas | Corpo rígido (Bullet), Cycles |
| 02 | `02-sala-recursiva` | Câmeras impossíveis | Similaridade M^s com ponto fixo, Cycles, loop |
| 03 | `03-curva-do-esquecimento` | Tipografia procedural | Reação-difusão Gray-Scott em malha fechada |
| 04 | `04-perfume-sem-frasco` | Simulações líquidas | MLS-MPM próprio, exibido em tempo invertido, Cycles |
| 05 | `05-prensa` | Metamorfose de materiais | Malha única rocha→lapidação, mistura de shaders, Cycles |
| 06 | `06-ponto-de-vista` | Transições espaciais | Anamorfose dupla e dolly zoom, Three.js |
| 07 | `07-cadeira-invisivel` | Interação entre objetos | Tecido com colisão (Blender), Cycles |
| 08 | `08-caput-vivo` | Composições híbridas | Rastreamento planar + PnP + composição, OpenCV |
| 09 | `09-lente-exceto` | Animação de interface | Vidro por SDF com refração de Snell, GLSL |
| 10 | `10-filme-de-som` | Narrativa não convencional | Osciloscópio XY: o áudio é a imagem |

## Reproduzir (a partir de `.claude/motion-engine`, após `setup.sh`)
```bash
P=.venv/bin/python
$P lab/01-domino-certo/scene.py --stills 1,60,132     # prévia; sem --stills, render completo; --percent 150 = 1080p
bash lab/finish.sh 01 01-domino-certo 1 0.75          # som, codificação e auditoria (também 05 e 07)
$P lab/04-perfume-sem-frasco/simulate.py && $P lab/04-perfume-sem-frasco/scene.py && bash lab/finish.sh 04 04-perfume-sem-frasco
$P lab/02-sala-recursiva/scene.py && bash lab/finish.sh 02 02-sala-recursiva 2
$P lab/08-caput-vivo/plate.py && $P lab/08-caput-vivo/comp.py
$P lab/03-curva-do-esquecimento/scene.py; $P lab/10-filme-de-som/scene.py
node rendering/capture.mjs lab/06-ponto-de-vista/scene.html .work/06/video.mp4 --blur 4
node rendering/capture.mjs lab/09-lente-exceto/scene.html .work/09/video.mp4
```

## Fichas

### 01 · Dominó do certo
**Objetivo:** física como narrador. **Conceito:** cada questão derruba a próxima; só de cima se vê que era um ✓. **Implementação:** 38 peças pretas com o verso vermelho; a queda expõe o verso. Um toque de madeira por peça, no quadro da queda simulada. **Avaliação:** 38 de 38 caem. Na 1ª versão a quina se desfazia; raio e peças foram redimensionados. **Limitações:** o vermelho do segundo traço já se insinua no plano inicial; o final fica parado 0,75 s, de propósito. **Aplicações:** sequência de etapas, metas, abertura de série.

### 02 · Sala recursiva
**Objetivo:** câmera impossível sem corte. **Conceito:** a porta do quarto de estudo dá no mesmo quarto, menor e com a gravidade girada. **Implementação:** sala 4×4 e porta 1,6×1,6 (escala 0,4), giro de 90°; a pose é M^s, logo o fim é o começo. **Limitações:** só emenda se tudo na sala for estático ou periódico. **Aplicações:** loops para redes, rotina, "mais um dia".

### 03 · Curva do esquecimento
**Objetivo:** letra como organismo. **Conceito:** LEMBRAR definha sem revisão; cada revisão torna a perda mais lenta. **Implementação:** a taxa de morte persegue exp(−t/S) por controle proporcional; o gráfico traça a **área viva medida**. **Avaliação:** a 1ª versão ensinava o contrário (a segunda queda era mais funda) e foi refeita; ganho achado por varredura. **Limitações:** as constantes são ilustrativas, não dados de pesquisa; há um pequeno rebote na curva após a revisão 1. **Aplicações:** aulas sobre memória, palavra-tema.

### 04 · Perfume sem frasco
**Objetivo:** líquido 3D sem Mantaflow. **Conceito:** o perfume se lembra da forma do frasco. **Implementação:** ~55 mil partículas partem da forma do frasco e colapsam; o filme corre ao contrário e a tampa assenta. **Avaliação:** ruído e moiré da superfície corrigidos com grade perturbada e malha em resolução dupla. **Limitações:** sem tensão superficial nem gotas finas; forma genérica, sem marca. **Aplicações:** perfumaria, bebidas, cosméticos.

### 05 · Prensa
**Objetivo:** metamorfose com causa. **Conceito:** pressão transforma carvão em diamante. **Implementação:** cada vértice da rocha é um vértice da lapidação (planos exatos, IOR 2,417); a frente incandescente parte do contato com a prensa. **Avaliação:** incandescência reduzida; estrias na rocha corrigidas na malha. **Limitações:** é animação de malha, **não** simulação de material; sem dispersão espectral. **Aplicações:** produto premium, superação sem clichê.

### 06 · Ponto de vista
**Objetivo:** transição por perspectiva. **Conceito:** as mesmas peças leem ERRO e, a 90°, ACERTO. **Implementação:** para cada linha, cada cubo recebe um x de uma palavra e um z da outra; lente de 0,55° nas leituras e grande-angular no voo. **Limitações:** as duas palavras precisam ter pixels em todas as linhas (acentos exigem par compatível). **Aplicações:** antes/depois, mito/verdade, duas marcas.

### 07 · Cadeira invisível
**Objetivo:** revelar pelo contato. **Conceito:** a vaga já existe; o pano mostra a cadeira que ninguém vê. **Implementação:** a cadeira existe só para a colisão e é removida antes do render; o tecido tem 10% de folga. **Avaliação:** a ideia inicial era um pódio e foi **reprovada**: depois de três ajustes ainda parecia um carro coberto. O problema era o objeto, não o parâmetro. **Limitações:** forma geral de poltrona; objetos finos exigem malha de tecido mais densa. **Aplicações:** posse, revelação de produto, premiação.

### 08 · Caput vivo
**Objetivo:** integrar elemento digital em imagem com câmera na mão. **Conceito:** os cinco direitos do caput do art. 5º se levantam do papel. **Implementação:** ASIFT + fluxo óptico, pose por PnP, limpeza da tinta, extrusão e sombra projetada. **Avaliação:** contra a verdade de campo, erro médio 0,41 px, máximo 0,80 px, tremor 0,06 px/quadro (`audits/08-tracking.json`). **Limitações:** a placa é **sintética** (Cycles), não filmagem; falta validar com vídeo real, ruído de sensor e oclusão. **Aplicações:** aula sobre lei seca, documentos, telas.

### 09 · Lente EXCETO
**Objetivo:** vidro com função. **Conceito:** a lente lê o enunciado, para na palavra que decide, divide-se em quatro alternativas e elimina três. **Implementação:** perfil de altura, `refract()` por canal, Fresnel, sombra e cáustica. **Avaliação:** texto refluído e aumento reduzido após inspeção. **Limitações:** interface ilustrativa, não é tela do app; refração de uma só superfície. **Aplicações:** técnica de prova, demonstração de app.

### 10 · Filme de som
**Objetivo:** inverter a relação som-imagem. **Conceito:** pulso, livro, relógio, cume e ✓ são desenhados pelo próprio áudio (esquerdo = X, direito = Y). **Avaliação:** `verify.py` redesenha as figuras a partir do MP4 final: 97 a 100% do traço coincide nas figuras estáveis, 84% com a página em movimento. **Limitações:** o timbre é áspero por natureza; mexer no estéreo destrói o desenho. **Aplicações:** vinheta, identidade sonora.

## Notas
Em `scorecards/`, uma por vídeo (`creative/studio.py gate lab/scorecards/<arquivo>`): autoavaliação, portanto **provisória**. Sound design consta como não validado: foi medido, não ouvido.
