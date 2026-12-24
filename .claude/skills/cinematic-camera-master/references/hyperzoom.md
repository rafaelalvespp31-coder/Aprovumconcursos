# Hiper zoom em alta resolução

Aproximação contínua de 50× a mais de 1.000× que **termina nítida**. Ferramenta: `camera/hyperzoom.py`. Exemplo completo: `lab/camera/c9-hiperzoom`.

## Por que funciona
Zoom não muda a perspectiva. Então imagens da mesma câmera, com focais crescentes, encaixam uma dentro da outra sem erro. Renderizam-se só os **níveis** (cerca de 12 imagens para 1.200×), cada um com a qualidade máxima; todos os quadros nascem da reamostragem entre eles. O custo deixa de ser "quadros × 4K" e vira "níveis × 4K".

Vale só para **zoom puro**: câmera parada, cena parada, luz parada. Se a câmera se desloca (dolly) ou algo se mexe na cena, os níveis não se encaixam: use render quadro a quadro.

| Pedido | Caminho |
|---|---|
| Hiper zoom até um detalhe, cena 3D | níveis renderizados + `compose` |
| Hiper zoom em lugar ou produto **real** | fotos reais de cada aproximação + `align` + `compose` |
| Uma única foto | só até o orçamento dela (`rig.zoom_budget`); além disso falta informação, e nenhuma ferramenta aqui a inventa |
| Atravessar a cena, sentir profundidade | dolly, não hiper zoom |

## Cena 3D
```python
from hyperzoom import plan
P = plan(total=1200, keys=[(0,0), (.55,.035), (2,1), (3.4,1), (6.35,0), (7.5,0)], dur=7.5, out=(3840,2160), fps=60, shutter=.5)
# P['niveis'] = zooms a renderizar (000.png = 1x, 001.png = 2x...); json.dump(P, open('plano.json', 'w'))
```
```bash
python camera/hyperzoom.py compose plano.json pasta_dos_niveis/ saida.mp4      # --x265 para 10 bits; --crf 14 padrão
```
- `plan` aperta o passo entre níveis onde o movimento é lento (a falta de nitidez apareceria) e abre onde o desfoque de movimento a encobre.
- Renderize os níveis em **16 bits**, com mais amostras no primeiro e nos últimos: é onde o olho para. Os do meio passam borrados.
- Ponha a **origem do mundo no alvo final**: a precisão numérica fica onde o detalhe é menor.
- Mantenha constante o **diâmetro** da abertura (f = focal ÷ diâmetro), senão o fundo muda de desfoque de um nível para o outro.
- Quadros-chave da compressão ficam só no trecho em movimento (`keyframes`): na parada final, a troca faz a nitidez piscar. Ao recodificar para outra versão, use `-force_key_frames source -g 99999 -sc_threshold 0`.
- O detalhe final precisa existir: geometria, relevo ou textura desenhada na densidade certa (pixels da textura por mm ≥ pixels da tela por mm). Uma textura por faixa de escala, com o mesmo desenho.
- Alvo no centro do último nível, em superfície quase perpendicular ao eixo.

## Fotos reais
Nomeie `000.jpg` (mais aberta) a `00N.jpg` (mais fechada). `align` acha os pontos em comum e o encaixe, mesmo com pequena rotação e alvo fora do centro. Para dar certo:
- mesmo lugar, tripé, só a lente muda; de uma foto para a outra, no máximo **2 a 2,5×**;
- exposição, foco e balanço de branco travados; nada se mexendo; todas em resolução ≥ a do vídeo;
- aproximar **andando** muda a perspectiva: aceitável só se o assunto for plano (página, fachada, tela).

Sem fotos intermediárias, `align` recusa e diz qual falta. Não preencha o vão com imagem inventada de produto, documento ou lugar real.

## Direção
- Um motivo: o contraste entre o tamanho do mundo e o do detalhe. Se o destino não muda o sentido do começo, corte.
- Segure 0,4 a 0,6 s no plano aberto, com o alvo já visível como um ponto de luz ou cor; no fim, 1 s parado para ler.
- Curva assimétrica: arrancada curta, freada longa (cerca de 2×). No máximo ~2,5 naturais por segundo (dobrar a cada 0,28 s); acima disso vira borrão.
- Marcos de escala no caminho (sala, móvel, objeto, linha, palavra): sem eles não se percebe a distância vencida.

## Conferência
`compose` grava `saida.hiperzoom.json`:
| Campo | Aceite |
|---|---|
| `ampliacao_visivel_max` | ≤ 1,25 (maior ampliação que o desfoque não encobre) |
| `quadros_amolecidos` | 0 |
| `encaixes[].desvio_px_saida` | < 1 px |
| `encaixes[].cor_pct` | < 3%; a diferença é corrigida, mas valor alto indica luz ou exposição mudando |

Rode também `qc.py track.json`: tem de medir **só zoom**, com paralaxe zero. E abra em tamanho real o primeiro quadro, um de cada encaixe e o último.

Prova contra a verdade matemática (`tests/hyperzoom_test.py`, 200×): 38 a 42 dB por níveis, contra 20 a 24 dB do zoom digital comum; encaixe de fotos sintéticas com erro de escala de 0,01%.
