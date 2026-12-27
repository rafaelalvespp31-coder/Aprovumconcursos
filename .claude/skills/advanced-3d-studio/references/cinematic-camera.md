# Câmera cinematográfica

`common.CameraRig` separa corpo, alvo e foco. `rig.move(preset)` aplica movimentos de `presets/camera_presets.json`: static, dolly_in, dolly_out, tracking, orbit, crane, pedestal, truck, pan, tilt, roll, rack_focus, macro_push_in, cinematic_zoom, dolly_zoom, parallax, turntable_360, fly_through, fpv.

## Escolha pela intenção
| Intenção | Movimento | Lente |
|---|---|---|
| revelar escala | crane para cima, reveal | 24 a 35 mm |
| intimidade, detalhe | dolly_in, macro_push_in | 85 a 100 mm |
| mostrar o objeto inteiro | orbit de 60 a 120 graus | 50 a 85 mm |
| tensão | dolly_zoom, push lento | 35 → 70 mm |
| atravessar espaço | fly_through, fpv | 18 a 28 mm |

## Regras
- **Zoom não é dolly.** Zoom muda a lente e achata; dolly muda a perspectiva. Nunca simule aproximação escalando a imagem.
- Um movimento por plano, com intenção. Combinação só se um deles for quase imperceptível.
- Velocidade contínua: curvas Bézier com `AUTO_CLAMPED` nas pontas e `VECTOR` nunca. Em aproximação de grande amplitude, anime o **logaritmo da distância**: 1,30 m → 0,37 m linear parece acelerar no fim.
- Velocidades críveis: dolly 0,1 a 0,5 m/s; drone 3 a 12 m/s; fpv até 25 m/s. Giro abaixo de 1/7 da largura do quadro por segundo a 24 fps, ou há estroboscopia.
- Obturador 180 graus (`motion_blur_shutter = 0.5`).
- Foco: objeto vazio como alvo, com atraso de 4 a 8 quadros em relação à câmera. Em macro, profundidade de campo real é de milímetros: f/8 a f/16.
- Colisão: a câmera tem volume. Mantenha 0,3 m de folga e confira a trajetória inteira, não só os pontos-chave.

## Trajetória por instrução
`engine-b/viewer/director.js` converte frases em pontos de controle: "Sobrevoe a propriedade, aproxime-se da torre, contorne sua estrutura e atravesse o portão principal." Verbos: sobrevoar, aproximar, contornar, atravessar, percorrer, subir, descer, afastar, revelar, olhar, parar. Modificadores: lento, rápido, baixo, alto, esquerda, direita, meia volta, volta completa, metros, segundos, graus. Lugares vêm dos `pois` do `world.json`, com sinônimos e pontos de passagem. O planejador desvia de paredes, telhados e chão e informa o que não entendeu.

Fora do viewer, faça a mesma tradução à mão: decomponha em planos, ligue cada lugar a um objeto, escreva os pontos com tempo, simule e só então renderize.

## Formato compartilhado
`{"format": "a3d-path/1", "up": "Y", "duration", "keys": [{"t", "pos", "look", "fov"}]}`. O que foi gravado ou editado no navegador renderiza no master com `scripts/render_path.py mundo.blend trajetoria.json`.

## Checagem
Renderize início, meio, fim e os dois pontos mais rápidos. Depois, a sequência em 480p a 1/4 das amostras. Só então o final.
