# Tipografia espacial e ambiental

O texto pertence ao mundo: é feito do material dele, recebe a luz dele, é encoberto por ele e muda de perspectiva com ele.

## Duas rotas
| Situação | Rota |
|---|---|
| Cenário 3D criado aqui, ou malha do usuário | `morph3d.py` com `surfaces`, `blocks`, `letters`, `projections` |
| Foto ou vídeo **real** | `track_plane.py`: texto preso ao plano; ou a câmera reconstruída + letras 3D com sombra na filmagem |

As duas usam a câmera, os materiais, os grãos, o render e a auditoria dos outros motores. Um plano pode misturar superfície com texto, rig de criatura e grãos.

## 1. Superfícies: `surfaces[]`
O contorno da letra é triangulado **dentro** da malha: aresta viva, parede de verdade, sombra e oclusão físicas.
```json
{"font": "Inter-Bold.otf",
 "materials": {"asfalto": {"color": [0.05,0.05,0.055], "roughness": 0.72}, "concreto": {"color": [0.5,0.48,0.45], "roughness": 0.8}},
 "surfaces": [{"id": "rua", "kind": "asphalt", "material": "asfalto", "size": [26, 22], "at": [0,5,0], "facing": "up", "res": 220,
   "texts": [{"text": "RUA", "mode": "extruded", "height": 2.1, "depth": 0.8, "center": [0,-5], "material": "concreto",
              "window": [0.28, 0.74], "stagger": 0.55, "wear": 0.35,
              "heave": {"amount": 0.13, "reach": 0.3}, "cracks": {"window": [0.08, 0.34]}, "debris": {"count": 420, "size": 0.032}, "dust": 0.9}]}]}
```
**Superfície**
| Campo | Valores |
|---|---|
| `kind` | `smooth concrete plaster asphalt rock sand snow wood metal water`: relevo, grão e bump prontos; ajuste com `relief`, `scale`, `stretch`, `bump`, `contrast` |
| `facing` | `front` (parede), `up` (chão), `down` (teto), `left`, `right`, `back`, ou `{"normal": [...], "up": [...]}` para rampa e fachada inclinada |
| `size`, `at`, `res` | em unidades de cena; `res` = células no lado maior fora do texto |
| `radius` | curva em torno do eixo vertical: positivo convexo (coluna), negativo côncavo |
| `hills` | `{"amount", "scale"}`: encosta, duna, montanha baixa |
| `mesh` | malha do usuário (OBJ, GLB, FBX…), `mesh_height`; dispensa `size`; o texto é lançado sobre ela por raios e falha, com aviso, se cair fora. Sem `engraved` nem `inlaid` nesse caso: seria preciso abrir a malha original |
| `texture` | foto do material; `scale` vira a largura da foto em unidades |
| `catcher` | true: superfície invisível que só recebe sombra (filmagem) |

**Texto** (`texts[]`; `text` ou `shape` com a imagem do logotipo)
| `mode` | O que é | Letra do briefing |
|---|---|---|
| `engraved` | esculpido para dentro | A |
| `embossed` | relevo baixo | B |
| `extruded` | volume alto, nascendo da superfície | C |
| `inlaid` | outro material nivelado, com sulco de encaixe | D |
| `painted` | pigmento que falha onde a superfície é irregular (`wear`) | E, quando pintado |

`center` (na superfície, u direita, v acima), `rotate`, `height`, `depth`, `bevel`, `draft` (inclinação da parede), `detail`.
**Material:** `"match"` (padrão) herda o da superfície, com `tint` e `polish` para a diferença de acabamento; ou um nome de `materials`. `finish` 0–1: quanto o topo é mais liso que o entorno. `wear`: aresta gasta.
**Tempo:** `window` (nasce), `out` (volta a se integrar), `stagger`, `overshoot`, `order` = `letter | sweep | cells | together`; ou `reveal: {"near": 3, "far": 7}`: responde à distância da câmera.
**Ambiente reage:** `heave`, `cracks`, `debris` (`count, size, speed, gravity, floor, material`), `dust`, `ripple` (água).

## 2. Construído com peças: `blocks[]`
Tijolo, prédio, painel, pixel, capim. As **mesmas peças** mudam de altura, então cidade → palavra → cidade não troca nada.
```json
{"id": "cidade", "kind": "metal", "size": [10.56, 6.24], "cell": [0.12, 0.12], "gap": 0.035, "vary": 0.18, "facing": "up",
 "stages": [{"outside": {"depth": [0.12, 1.5], "material": "torre"}},
            {"text": "METRO", "height": 1.75, "outside": {"depth": [0.04, 0.16], "material": "torre"}, "inside": {"depth": [0.62, 0.7], "material": "aceso"}}],
 "moves": [{"window": [0.3, 0.82], "front": "center", "stagger": 0.55}]}
```
`depth` fixo ou `[min, max]` sorteado; `bond: true` amarra fiadas de tijolo; `back` prolonga a peça para dentro do muro; `assemble: {"window", "scatter", "from", "spin", "front"}` faz as peças chegarem e encaixarem; `element: "blade"` com `count` cria capim (texto por altura e cor). A haste precisa de **2 ou mais peças** de largura: `--check` mede.

## 3. Soltas no espaço: `letters[]`
Volume com contorno exato, uma a uma. `moves` com `from` (de onde vêm) ou `to` (para onde vão): `offset`, `rotate` em graus, `scale`. `sway` (amplitude) e `rate` (Hz) para flutuar e vento. `ease: "drop"` cai e quica; `physics` colide de verdade (`natural-motion.md`). É a escolha para atravessar com a câmera, vidro e gelo (`transmission`).

## 4. Projetado: `projections[]`
```json
{"text": "LUZ", "from": [2.5,-4,2.2], "to": [1,0,0.8], "width": 2.2, "power": 900, "color": [0.5,0.8,1], "window": [0.1,0.3]}
```
Refletor com máscara: distorção, queda e sombra de quem passa na frente são físicas. Precisa de ambiente escuro.

## 5. Foto e vídeo reais: `track_plane.py`
```bash
python3 scripts/track_plane.py filmagem.mp4 --quad "210,80;520,60;530,300;205,290" --aspect 1.6 \
  --text ABRIL --mode engraved --height 0.4 --light "-0.6,-0.7,0.6" --lens 28 --out quadros
```
1. Extraia o 1º quadro e **olhe**. Ache um retângulo real (janela, placa, porta, piso) e dê os 4 cantos e a proporção.
2. `--mode painted | engraved | embossed | light`. A luz vem da sombra que você vê na imagem.
3. O texto herda a luz e a textura da superfície; oclusão é detectada pelo que difere dela. Confira a borda das pessoas.
4. **Letras 3D na filmagem:** `--pose camera.json` reconstrói a câmera a cada quadro. Copie `camera`, `look.plate` e a superfície `catcher` para um plano com `letters` ou `surfaces`, e renderize com `morph3d.py`: as letras saem compostas, com sombra no chão real.

Limites: um plano por vez; sem distorção de lente; superfície sem textura, espelhada ou muito borrada não rastreia (o script diz); oclusor da mesma cor da parede escapa; `--lens` errado distorce o relevo. Rastreio de cena inteira (vários planos, câmera livre): use o Motion Tracking do Blender ou COLMAP e traga a câmera como quadros-chave.

## Direção
- **Escala com medida humana.** Letra de 2,1 unidades com asfalto de grão fino lê como 2 m; grão grande faz a rua virar maquete.
- **Luz rasante** (10 a 25° da superfície) revela entalhe e relevo; luz frontal os apaga.
- **Material igual pede sombra; material diferente pede encaixe.** Concreto em concreto só se lê pelo relevo.
- **Água e vidro** não sustentam palavra sozinhos: dê espuma, borda clara ou fundo com contraste.
- **Chão visto de baixo:** alongue a palavra na direção da câmera, ou suba a câmera antes da leitura.
- Uma causa por palavra: empurrada, escavada, erodida, montada, acesa. Depois disso, silêncio.

## Texto ↔ ambiente
| Pedido | Como |
|---|---|
| Palavra ↔ cidade, muro, painel | `blocks` com estágios |
| Texto ↔ montanha, duna | `surfaces` com `hills`, `mode: extruded`, `material: "match"`, `finish` 0 e `out` |
| Letra → edifício | `letters` ou `rig` até a forma, depois `blocks` na fachada |
| Texto → estrada | `rig` com `target.path` seguindo o traçado |
| Logotipo ↔ paisagem | `volumes` com malha da paisagem, ou `blocks` vistos do alto |
| Letra ↔ pó, areia, folhas | `grains` com `source: {"shape": ...}` e `letters`/`texts` saindo pela mesma janela |

## Auditar
`morph3d.py plano.json --check` e a tabela "integrado ou adesivo" de `quality-control.md`. Prefira reprovar cedo: texto fora do quadro ou com ângulo rasante abaixo de 12° não se salva na luz.
