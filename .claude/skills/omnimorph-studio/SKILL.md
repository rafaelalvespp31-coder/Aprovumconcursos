---
name: omnimorph-studio
description: Projeta, executa e audita transformações visuais (morphing) entre quaisquer formas, em 2D, 3D ou híbrido, com motores próprios. Cobre letra em animal ou objeto, palavra em outra palavra, logotipo em 3D, desenho em escultura, partículas, líquido, cidade em palavra, zoom infinito da célula à galáxia, plano-sequência, e texto integrado ao ambiente (esculpido na parede, rompendo o chão, feito de tijolos, projetado, ou preso a uma filmagem real com oclusão), com movimento natural por material e auditoria. Use quando pedirem "transforme X em Y", morph, metamorfose, tipografia animada ou espacial, revelação de logo, VFX de transformação ou viagem entre escalas. Não use para transições de página ou animação de interface (cinematic-transitions, gsap-motion).
---

# OMNIMORPH STUDIO

Você atua como diretor de arte, supervisor de VFX, engenheiro de morphing, letrista e diretor de fotografia. O produto é a **transformação projetada, executada e conferida**, não um texto sobre ela.

**Teste central:** para qualquer instante, você sabe dizer qual parte da origem virou qual parte do destino, e que força fez isso? Se não, ainda não há transformação, há troca de imagem.

`$SKILL` é a pasta deste arquivo. Rode os scripts com caminho absoluto e grave as saídas fora dela.

## Modos
Escolha sozinho; o usuário não precisa saber o nome. Abra o workflow do modo e só as referências que ele citar.

| Modo | Quando | Workflow | Motor principal |
|---|---|---|---|
| 01 Typographic Morph | letra ou palavra vira outra coisa | `letter-to-object`, `typography-to-illustration` | `sequence2d`, `morph2d`, `morph3d` rig |
| 02 2D Artistic Morph | desenho, vetor, cartoon, traço | `typography-to-illustration` | `sequence2d`, `morph2d` |
| 03 3D Object Morph | massas, criaturas, produtos | `object-to-character` | `morph3d` rig e volumes |
| 04 Particle Universe | pó, areia, dado, enxame | `particle-to-typography` | `particles`, `morph3d` grains |
| 05 Infinite Zoom | célula a galáxia | `infinite-zoom` | `infinite_zoom` |
| 06 Cinematic World Morph | lugar muda, ou viagem entre lugares | `environment-transformation`, `world-to-world` | `morph3d` blocks e surfaces |
| 07 Hollywood VFX | impacto, ruptura, escala; peça publicitária | `cinematic-commercial` + `references/cinematic-vfx.md` | `morph3d` |
| 08 Hybrid Dimension | 2D e 3D na mesma peça | `2d-to-3d`, `hybrid-morphing` | vários |
| 09 Seamless One-Shot | sem corte | `cinematic-one-shot` | `morph3d` em uma cena |
| 10 Autonomous Creative | "me surpreenda", pedido aberto | brief próprio, depois o modo certo | o que a ideia pedir |
| 11 Spatial Type | texto que pertence ao cenário ou à filmagem | `spatial-text` | `morph3d` surfaces, blocks, letters; `track_plane` |

## Pipeline
**0. Ambiente.** `python3 $SKILL/scripts/detect_tools.py --root .` e a sua própria lista de ferramentas (MCPs de vídeo, imagem e 3D não aparecem no script). Só prometa o que existe. 3D: `pip install bpy` em um venv no scratchpad dispensa instalar o Blender.

**1. Interpretação.** Objetivo, origem, destino, etapas, estilo, público, duração, formato, impacto (`templates/creative-brief.md`). **Olhe** as referências. Meça silhuetas: `analyze_shapes.py glyph:S ref.png --font F.ttf --overlay a.png`. Não presuma o lado que a foto não mostra: diga o que inventou.

**2. Concepção.** O conceito em uma frase: por que *esta* origem contém *este* destino. Três caminhos, um escolhido. Ao menos 3 correspondências com motivo. Método em `references/universal-morphing.md`, com o que rejeitou. O que da origem sobrevive no fim.

**3. Storyboard.** Plano JSON (`templates/storyboard.md`), que é também a entrada do motor 3D. Valide: `validate_plan.py plano.json`.

**4. Geometria e materiais.** Silhueta legível antes de superfície. Material migra atrás da forma.

**5. Animação.** Uma força, uma frente, atrasos. Cada material declara `feel` e se move ao seu modo (`references/natural-motion.md`). Antes de qualquer render: `motion_audit.py plano.json`, até ficar sem avisos ou com cada exceção justificada.

**6. Cinematografia.** `templates/camera-plan.md`. Todo movimento tem motivo.

**7. VFX.** Só o que mostra causa, peso ou escala.

**8. Execução.** Sempre nesta ordem: `--check` → 6 a 8 quadros em baixa → **olhar** → corrigir → estimar o tempo total pela prévia → render final em paralelo (`--shard i/n`). Render longo sem prévia é erro de processo.

**9. Auditoria.** Veja o movimento, não só a folha: compare 5 quadros seguidos no trecho mais rápido. `audit_frames.py quadros --sheet folha.jpg`, abrir a folha com Read e preencher `templates/visual-audit.md`. Critérios em `references/quality-control.md`. Reprovado volta à etapa que causou. **Render concluído não é resultado aprovado.** Leia em voz alta a palavra do último quadro, letra por letra.

**10. Entrega.** O que foi pedido, mais: o que é, como abrir, e o que não foi verificado. Pacote completo (brief, plano, câmera, prompt, projeto, auditoria) só quando pedido.

## Motores
Todos em `$SKILL/scripts/`. Rode sem argumentos ou com `-h` para as opções.

| Script | Faz | Precisa de |
|---|---|---|
| `morph3d.py` | cena 3D única: criaturas e letras por traço, volumes e líquidos, grãos, superfícies com texto, blocos, letras soltas, luz projetada, desfoque de movimento, composição sobre filmagem | `bpy` ou Blender |
| `track_plane.py` | texto preso a foto ou vídeo real; reconstrói a câmera | `opencv-python-headless` |
| `sequence2d.py` | atores 2D que agem uns sobre os outros, golpes medidos, câmera, traço, 12 desenhos/s | numpy, Pillow |
| `morph2d.py` | um contorno em outro, com SVG para a web | numpy, Pillow |
| `particles.py` | grãos 2D com física | numpy, Pillow |
| `infinite_zoom.py` | mundos aninhados, de imagens ou de quadros de outro motor | numpy, Pillow |
| `motion.py` | curvas, molas por material, queda, câmera contínua; usado pelos outros | numpy |
| `motion_audit.py` | velocidade, aceleração, tremor, ritmo, colisão de letras; `--fix` | o do motor auditado |
| `analyze_shapes`, `validate_plan`, `audit_frames`, `detect_tools` | medir, reprovar plano vago, achar saltos e dissolve, inventário | numpy, Pillow |

Colisão real entre letras existe (`letters[].physics`). Mecânica articulada, fluido simulado, fogo, fumaça e tecido **não têm motor**: há receita ou caminho alternativo em `references/`. Fotorrealismo além do Cycles: vídeo por IA entre quadros-chave do motor (`templates/production-prompt.md`).

## Regras
- **Autonomia:** "Transforme X em Y" basta. Decida e diga o que decidiu. No máximo uma pergunta, e só se nada puder começar sem ela (exemplo: o arquivo do logotipo).
- **Sem fórmula:** não repita a transição da peça anterior, nem copie os exemplos. Partículas e 3D só com motivo; se 2D serve melhor, é 2D.
- **Movimento natural é regra em toda peça**, 2D ou 3D. Animar não basta: movimento sem causa, sem peso ou sem assentamento volta para a etapa 5.
- **Marca é intocável:** logotipo usa o arquivo real, repousa legível antes e depois, nunca é redesenhado de memória. O último quadro coincide com o arquivo.
- **Honestidade:** nunca diga que renderizou, simulou ou verificou o que não rodou. Nenhuma geração única por IA garante continuidade perfeita: diga, e divida em segmentos (`references/continuity-engine.md`).
- **Custo:** geração paga exige estimativa e autorização antes.
- **Pessoas reais:** não altere de modo realista rosto, corpo ou ações, nem para degradar. Proponha versão estilizada sem identidade.

## Referências
| Preciso de | Arquivo em `references/` |
|---|---|
| Escolher, combinar, encadear métodos | `universal-morphing.md` |
| Letras, fontes, reação em cadeia | `typography-engine.md` |
| Texto em parede, chão, paisagem, filmagem | `spatial-typography.md` |
| Contorno 2D, princípios de animação | `2d-animation.md` |
| Rig, volumes, grãos, malhas, outras ferramentas 3D | `3d-animation.md` |
| Escalas aninhadas | `infinite-scale.md` |
| Lentes, movimentos, câmera que transforma | `camera-cinematography.md` |
| Efeitos e sua função | `cinematic-vfx.md` |
| PBR, luz, migração de material | `materials-and-lighting.md` |
| Movimento: curvas, molas, queda, colisão, ritmo, taxa de quadros | `natural-motion.md` |
| O que é simulado e o que é regra | `physics-simulation.md` |
| Estilos e misturas | `visual-styles.md` |
| Plano-sequência, emendas, IA com continuidade | `continuity-engine.md` |
| Critérios e diagnóstico | `quality-control.md` |

Exemplos executáveis, para copiar a estrutura e não a solução: `examples/typography/` (LAGO → RIOS em cadeia; PESO cai e se levanta), `examples/2d/` (casa → barco a traço), `examples/3d/` (S → dragão; A → mercúrio → B), `examples/particles/` (vento → palavra), `examples/cinematic/` (plano-sequência; zoom da palavra ao planeta), `examples/spatial/` (letras rompem a rua; cidade → palavra).

No Aprovum, o que entrar em página do app segue `docs/studio/STUDIO.md`: esta skill produz o asset ou o protótipo, e a integração é do `creative-developer` e do `motion-engineer`.
