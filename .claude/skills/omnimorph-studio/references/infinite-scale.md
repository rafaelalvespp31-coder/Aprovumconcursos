# Escala infinita

Da célula à galáxia sem corte. Um mundo mora dentro de um **portal** do anterior, e a câmera avança em escala logarítmica: velocidade constante aos olhos é multiplicar por um mesmo fator a cada quadro, não somar.

## Motor: `scripts/infinite_zoom.py`
Exemplo: `examples/cinematic/olho-universo.journey.json`, com mundos gerados por `examples/cinematic/make_worlds.py`.
```bash
python3 scripts/infinite_zoom.py viagem.json --check                 # emendas, ampliação, velocidade
python3 scripts/infinite_zoom.py viagem.json --out quadros [--scale .35 --frames 0,60,120]
```
```json
{"meta": {"fps": 24, "duration": 12, "resolution": [1280, 720], "blur": 3},
 "direction": "in",
 "worlds": [{"image": "palavra.png", "portal": {"x": 0.189, "y": 0.5, "w": 0.1, "reveal": "dark", "wake": 0.1}},
            {"image": "olho.png",    "portal": {"x": 0.5, "y": 0.5, "w": 0.11, "reveal": "dark", "shape": "ellipse", "soft": 0.4, "wake": 0.15}},
            {"image": "galaxia.png", "portal": {"x": 0.655, "y": 0.36, "w": 0.03, "shape": "circle", "soft": 0.3}},
            {"image": "planeta.png"}],
 "pace": [[0, 0], [0.36, 1.05], [0.93, 2.99], [1, 3]]}
```
- `image`: foto, render, imagem de IA, ou **pasta de quadros** (mundo vivo, vindo de qualquer motor desta skill).
- `portal`: centro (`x`, `y`) e largura (`w`), em fração da imagem. `reveal: "dark"` mostra o mundo de dentro só onde o de fora é escuro (vão da letra, pupila, janela à noite): é o que faz parecer que ele está **atrás**. Sem isso, a borda é uma máscara (`circle`, `ellipse`, `box`) com esmaecimento `soft`.
- `wake`: fração da viagem até o portal em que o mundo de dentro começa a existir.
- `pace`: `[tempo, mundo]`. Desacelere perto de cada número inteiro: é onde o espectador entende onde chegou.
- `direction: "out"`: recuo cósmico, mesma viagem ao contrário.

## Escolher o portal
O portal precisa ser **a mesma forma e o mesmo tom** nos dois mundos. Pares que funcionam:
pupila ↔ espaço · íris ↔ planeta ou nebulosa · vão do O ↔ olho, lua, túnel · janela acesa ↔ cidade · cidade à noite ↔ circuito ou galáxia · folha ↔ delta de rio · poro ↔ cratera · gota ↔ mundo refletido · grão de areia ↔ asteroide.

## Regras
1. Até 2 oitavas por segundo é legível; acima de 4,5 o motor avisa.
2. A imagem de fora é ampliada até perto de `1/w`. Portal de 3% pede imagem de 4 mil pixels ou mais, ou camada intermediária. O motor avisa acima de 6×.
3. Não ponha todos os portais no centro: o desvio lateral faz a câmera parecer que **escolhe**.
4. Cada escala tem luz e atmosfera próprias, mas **uma cor atravessa todas**.
5. Três a cinco mundos em 12 s. Mais que isso vira catálogo.

## Quando é 3D de verdade
O motor compõe imagens: não há paralaxe dentro de cada mundo. Quando o trecho final precisa de profundidade (atravessar a letra, fibras passando ao lado), faça em `morph3d.py` como plano-sequência (`examples/cinematic/fios-one-shot.plan.json`) ou use uma pasta de quadros do 3D como mundo.
