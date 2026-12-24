# Formato do filme

```json
{"meta": {"title": "", "fps": 24, "resolution": [1280, 720], "shutter": 0.5, "samples": 24},
 "concept": "uma frase",
 "audio": {"file": "musica.mp3", "offset": 0, "bpm": 120, "first": 0.4, "fade": 0.6},
 "shots": [{"id": "", "source": "", "until": "bar:2", "clock": [], "channels": {}, "layers": [], "camera": {}, "join": {}}]}
```
`shutter` 0 a 1: fração do quadro com o obturador aberto (0 = sem desfoque). `samples` só vale em 3D. `offset` corta o começo do som; `bpm` e `first` corrigem o detector. Caminhos são relativos ao arquivo do filme; `$STUDIO` é a pasta do OMNIMORPH STUDIO.

## Plano
| Campo | Serve para |
|---|---|
| `source` | cena do Studio (`.json`), pasta de PNG, vídeo ou imagem |
| `duration` ou `until` | segundos, ou o instante do **filme** em que o plano acaba (`"beat:16"`) |
| `set` | ajusta a cena sem copiá-la: `{"meta.bg": "#123", "actors.0.stages.1.color": "#fff"}` |
| `clock` | que instante da cena se vê em cada instante do plano |
| `channels`, `layers` | movimento somado ao da cena |
| `camera` | sem ela, vale a câmera da cena, no relógio da cena |
| `watch` | ids que não podem sair do quadro, para a auditoria |
| `join` | como entrega o quadro ao plano seguinte; obrigatório, exceto no último |
| `why` | justifica pausa, volta no tempo |

## Instantes
Onde se pede tempo: segundos do plano, `"end"`, `"beat:8"`, `"beat:8.5"`, `"bar:2"` (= `beat:8`), um evento da cena (`"Asas.start"`, `"impact1"`, `"L0.move1.end"`, `"word:três"`) ou de um voo (`"voo.hit"`, `.hit2`, `.apex`, `.rest`). Folga: `"beat:8-0.1"`. `engine.py events` lista os da cena.

## Relógio
`"clock": [{"at": 0, "v": 0}, {"at": "bar:3", "v": "impact1"}, {"at": "end", "v": 7.9}]`: `at` é quando, `v` é que segundo (ou evento) **da cena**. A curva passa por todos sem parar. `[at, v]` é a forma curta. Dois pontos com o mesmo `v` congelam a cena. No relógio, `at` não aceita eventos da cena (seria circular): só segundos, batidas e `end`.

## Canais
| Forma | O que é |
|---|---|
| `3`, `[1, 2]` | constante |
| `[[0, 0], [1.2, 9, "out"]]` ou `{"keys": [{"at", "v", "ease", "feel", "speed", "hold"}]}` | quadros-chave. Sem `ease`, atravessa sem parar; com `ease`, aquele trecho tem curva própria |
| `{"spring": canal, "hz": 2, "zeta": .3}` | segue o outro com atraso, passa do ponto e assenta. `zeta` 1 não balança |
| `{"throw": {"at": [a, b], "from", "to", "height", "bounce", "friction", "feel"}}` | voo e quiques. `height` é o ápice acima do ponto mais alto; em 2D, y cresce para baixo |
| `{"kick": {"at", "amount", "hz", "decay"}}` | impulso que decai; `at` aceita lista |
| `{"noise": {"amount", "hz", "seed"}}` | deriva |
| `{"of": "nome", "gain", "delay", "deriv", "axis", "limit"}` | eco, reação ou derivada de outro. `deriv` 1 é velocidade, 2 aceleração |
| `{"sum": [...]}` | soma |

`ease`: `linear smoothstep quint in out in-out strike drop`, `[x1, y1, x2, y2]` ou `{"hz", "zeta"}`. `feel`: os materiais de `motion.py` do Studio (stone, metal, rubber, gel, paper...).

## Camadas
`{"on": "L*", "pivot": "base", "move": canal, "turn": canal, "scale": canal, "feel": "rubber"}`. `on` aceita `*` e lista. `pivot`: `center`, `base`, `top` ou coordenada, sempre do grupo todo. Em 2D, `move` em pixels da cena e `turn` em graus; em 3D, vetores de três. `feel` com `move` alonga na direção da corrida. Valem em `sequence2d` e 3D; no `kinetic2d`, as peças se dirigem no próprio filme explicativo.

## Câmera
- **`frame`** (sequence2d e 3D): `[{"at", "on", "fill", "place", "live"}]`. `fill` é quanto o sujeito ocupa do quadro (lado que aperta primeiro), `place` onde fica (`[.5, .5]` = centro), `live: false` trava no tamanho daquele instante. Em 3D, também `azimuth` (0 = frente, positivo = câmera à direita), `elevation`, `lens`, `roll`, `fstop`. O que não se repete continua valendo. `smooth` (0,3 s) é a calma do operador; se alisar cortaria o sujeito, a câmera recua antes.
- **`keys`**: 2D `{"at", "center", "zoom"}`; 3D `{"at", "pos", "target", "lens", "roll", "fstop"}`.
- **`add`**, por cima de qualquer uma: 2D `x`, `y`, `zoom` (1 = neutro); 3D `pan`, `tilt`, `roll` em graus e `dolly` em unidades. `handheld` em graus (3D).

## Emendas
| `type` | Campos | Entre |
|---|---|---|
| `match` | `from`, `to` (ids), `settle` | motores com geometria (2D e 3D) |
| `whip` | `dir` (para onde a imagem corre), `travel`, `seconds` | quaisquer |
| `dive` | `into` (id), `seconds`, `settle` | sequence2d e kinetic2d |
| `cover` | `shape` (`disc`, `box`, `glyph:X`, PNG), `font`, `color`, `dir`, `seconds`, `spin` | quaisquer |
| `flow` | nenhum | dois trechos da mesma cena |
| `cut` | `why` obrigatório | quaisquer |

## O que cada fonte aceita
| Fonte | relógio | camadas | `frame`/`keys` | `add` |
|---|---|---|---|---|
| `sequence2d` | exato | sim | sim | sim |
| `morph3d` | exato | sim | sim | sim |
| `kinetic2d` | exato | não | não | x, y, zoom |
| `infinite_zoom` | exato | não | não | x, y, zoom |
| PNG, vídeo, imagem | repete quadros | não | não | x, y, zoom |

Fora do contrato: `particles.py` e `morph2d.py` (renderize e traga os PNG) e cena 3D composta sobre filmagem (`plate`).
