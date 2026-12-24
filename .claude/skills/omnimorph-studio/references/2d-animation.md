# Animação 2D

Para várias letras ou personagens que interagem, com câmera e golpes, use `sequence2d.py` (`typography-engine.md`). Este motor cobre um par.

## Motor: `morph2d.py`
```bash
python3 scripts/morph2d.py glyph:A peixe.png --font F.otf --out quadros2d --seconds 3 \
  --colors "#1d2a6b,#e2671c" --bg "#ffffff" --stagger 0.35 --direction right --svg caminhos.json
```
Aceita `glyph:TEXTO` ou imagem (PNG com alfa, ou fundo uniforme). Saída: PNG numerado, métricas e, com `--svg`, os dois `path` com o mesmo número de vértices.

Como trabalha: extrai contornos com subpixel, casa cada ponto de A com um de B (posição relativa e tangente, testando vários inícios) e move com atraso ao longo da direção pedida. Buraco ou parte sem par abre ou fecha em um ponto da borda vizinha.

Leitura do resultado:
- `custo_de_correspondencia` acima de ~0,3: pares ruins. Gire, espelhe ou use forma-ponte.
- `area_minima_relativa` abaixo de 0,6: a forma murcha no meio.
- Quinas exatas são levemente arredondadas pela máscara. **Para marca, os quadros de repouso devem usar o vetor original**; o motor cobre só o movimento.

## Na web
- `caminhos.json` interpola ponto a ponto. Com GSAP, o `MorphSVGPlugin` também aceita os dois `path`; confira a disponibilidade na versão instalada e siga a skill `gsap-motion`.
- Preserve `fill-rule="evenodd"`.
- `prefers-reduced-motion`: mostre o estado final.

## Princípios aplicados ao morph
- **Antecipação:** 2 a 6 quadros na direção contrária.
- **Arco:** pontas percorrem curvas. Reta uniforme denuncia interpolação.
- **Sobreposição:** a ponta lidera, a massa segue, o detalhe chega por último.
- **Exagero no meio:** o quadro intermediário precisa ser um desenho bom por si. Pare em t = 0,5 e julgue como ilustração.
- **Pose legível:** 0,6 s ou mais de repouso na origem e 0,8 s no destino.

## Traço, preenchimento e palavra
- Traço em preenchimento: a linha engrossa até as bordas se tocarem, e então a cor inunda.
- Palavra: escolha **a letra protagonista**. As outras servem de matéria, chão ou espectadoras. Todas virando algo ao mesmo tempo não têm foco.
- Cartoon e anime: 12 desenhos por segundo ("em 2") e um ou dois quadros de smear na velocidade máxima. Suavidade a 60 fps destrói esse estilo.
