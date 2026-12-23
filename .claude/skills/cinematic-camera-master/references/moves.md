# Receitas de movimento

Formato: técnica → como construir → erro típico. `u` é progresso; `d` é distância.

## Aproximação e escala
| Técnica | Construção | Erro típico |
|---|---|---|
| Push-in, macro push-in, aproximação extrema | `d = loglerp(d0, d1, u)`; alvo migra do conjunto ao detalhe na primeira metade | `lerp` linear: dispara no fim |
| Super macro (abaixo de 1:1) | câmera virtual; diâmetro da abertura proporcional a `d` (`fstop = focal/(k·d)`), senão tudo borra | dizer que uma lente real faria |
| Zoom óptico | só `focal`, em log; `pos` parada | esperar paralaxe |
| Hiper zoom (50× a 1.000×+, em 4K) | níveis por focal + `hyperzoom.py` ([hyperzoom.md](hyperzoom.md)) | uma foto só, ampliada; câmera ou cena em movimento |
| Zoom digital | `rig.zoom_budget`; limite = largura da fonte ÷ largura da saída | ampliar além de 1,5× o limite |
| Dolly zoom, perspectiva | `focal = dolly_zoom(f0, d0, d)`: assunto igual, fundo muda | usar sem motivo dramático |
| Focus pull, rack focus | `focus` em metros, quíntica de 8 a 20 quadros; chega **antes** da parada da câmera | foco no centro do quadro |
| Zoom infinito, micro→macro | distância em log constante; cada nível de escala **redesenhado** na sua resolução, com troca suave (lab c6) | uma textura só, ampliada |
| Atravessar objeto | abertura real na geometria e interior construído (lab c7), ou troca com 100% do quadro coberto | atravessar a malha |

## Aéreo e FPV
Todo voo tem três atos: **entrada** (já em velocidade ou decolando), **busca** (duas ou três curvas, uma mudança de altitude) e **chegada** (freada longa sobre o assunto).
- Trajetória: 8 a 13 pontos em `Path`; velocidade por chaves em `progress`: freie **antes** da curva, acelere na saída.
- Olhar: ponto 2 a 3 m à frente no próprio trajeto; no ato final, transfira para o assunto com `ramp`.
- `roll = bank(pos, fps, gain=.8, limit=32)`: a inclinação sai da física. Zere na chegada.
- FPV: focal 15 a 20 mm, 4 a 9 m/s em interiores. Drone de cinema: 24 a 35 mm, sem roll, 2 a 5 m/s.
- `clearance` sempre: folga ≥ 0,25 m em interiores.

| Forma | Trajetória |
|---|---|
| Revelação aérea | começa atrás de um obstáculo próximo; sobe até ele sair do quadro |
| Revelação reversa | afasta-se olhando para o assunto; o contexto entra pelas bordas |
| Fly-over, fly-through, arquitetura | eixo alinhado às aberturas; passe pelo terço, não pelo centro |
| Fly-around, drone em órbita | `orbit` com raio variando 5 a 12% |
| Espiral de subida ou descida | `orbit` com `az` e `el` juntos e raio em log |
| Mergulho | altitude em queda, inclinação do olhar 0,2 s antes da descida |
| Zenital, vista de pássaro | olhar para −z com `up` explícito (o "para cima" é ambíguo) |
| Rasante | altura 0,3 a 0,6 m: a velocidade aparente dobra |

Não use voo se o cenário não tem profundidade nem obstáculos: vira zoom caro.

## Órbita e espaço
- 180° revela o verso; 360° só quando a volta **muda o sentido** (lab c2: a balança parece pender ora para um lado, ora para o outro, e está em equilíbrio).
- Loop: `az = a0 + 360·i/N`, variações com período inteiro, `loop=True`. O quadro N+1 é o 1.
- Fundo com objetos em profundidades diferentes; fundo liso anula a órbita.
- Barrel roll: `roll` contínuo com trajetória reta; no máximo uma vez, com causa. Espiral = órbita + dolly.
- Volta de produto: focal ≥ 50 mm, para não deformar. Ambiente visto de dentro é **panorâmica de 360°**, não órbita.

## Viagem entre cenários
| Elo | Construção |
|---|---|
| Parede, coluna | dois cenários reais lado a lado; a parede cortada cobre a passagem (lab c4) |
| Porta, corredor | aproxime em log, olhar já no destino antes da soleira |
| Superfície | a textura vira o chão do próximo cenário; mesma cor e direção de luz na troca |
| Miniatura | o segundo mundo existe em escala dentro do primeiro (lab c7) |
| Letra, tela | entre pelo vão da letra ou pela tela; alinhe o eixo 10 quadros antes |

Prefira um mundo contínuo a dois renders emendados. Se precisar emendar, iguale posição, **velocidade**, focal, horizonte e luz.

## Impacto
Ordem: antecipação (0,3 a 0,6 s de calma) → arrancada → **contato** → resposta → pausa.
- Crash zoom, snap zoom: 3 a 6 quadros, em log, assentando sem ricochete.
- Whip: panorâmica acima de 300°/s com desfoque de 180°; declare em `events`.
- `shake(t, t0, amp, freq 7–10, decay 6–8)`: um golpe, uma resposta. Amplitude ≤ 1,5% da distância.
- Contato: velocidade máxima até o quadro anterior, tempo a 0,03–0,08×, som grave **no** quadro do contato.
- O que convence são as consequências: poeira, objetos que saltam, papel que ondula (lab c8).

## Transições de câmera
Analise as duas cenas antes: direção do movimento, forma dominante, eixo, luz. Ache o **invariante** e escreva "esta passagem existe porque ______". Nunca sorteie de uma lista.

| Elo | Exige |
|---|---|
| Movimento igual (match move) | mesma direção e velocidade angular nos dois lados |
| Whip | mesma direção; troca no pico do desfoque |
| Zoom-through, travessia | vão alinhado ao eixo; destino visível antes |
| Oclusão | 100% do quadro coberto por algo da cena |
| Órbita | o segundo assunto entra na mesma posição e tamanho |
| Foco | A borra enquanto B entra em foco no mesmo lugar |
| Escala | razão de escala constante (log) na emenda |
| Corte espacial | mesma composição, outro lugar: corte seco |
| Speed ramp | a troca acontece no trecho rápido, nunca no lento |
