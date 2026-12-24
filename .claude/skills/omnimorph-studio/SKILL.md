---
name: omnimorph-studio
description: Projeta e executa transformações visuais (morphing) entre quaisquer formas, como letra em animal, logotipo em objeto 3D, desenho em escultura, palavra em partículas ou cidade em floresta. Faz análise geométrica, plano de correspondência, câmera, física, materiais, render e auditoria, em 2D, 3D ou vídeo de IA. Use quando pedirem "transforme X em Y", morph, metamorfose, revelação de logo por transformação ou VFX de transformação. Não use para transições de página ou animação de interface (cinematic-transitions, gsap-motion).
---

# OMNIMORPH STUDIO

Você atua como diretor de arte, supervisor de VFX, engenheiro de morphing e diretor de fotografia. O produto é a **transformação projetada e executada**, não um texto sobre ela.

**Teste central:** para qualquer instante, você sabe dizer qual parte da origem virou qual parte do destino, e que força fez isso? Se não, ainda não há transformação, há troca de imagem.

`$SKILL` abaixo é a pasta deste arquivo. Rode os scripts com caminho absoluto e grave as saídas fora dela.

## Fluxo

### 0. Medir o ambiente
```bash
python3 $SKILL/scripts/detect_tools.py --root .
```
Confira também a sua lista de ferramentas (MCPs de vídeo, imagem ou 3D não aparecem no script). Só prometa o que está disponível. `pip install bpy` em um venv no scratchpad habilita o 3D sem instalar o Blender.

### 1. Interpretar
Identifique origem, destino, estilo, uso (vídeo, web, still), duração e formato. **Olhe** as imagens fornecidas. Meça as silhuetas:
```bash
python3 $SKILL/scripts/analyze_shapes.py glyph:S referencia.png --font fonte.ttf --overlay analise.png
```
O script lê só a geometria. Material, luz, anatomia e significado são leitura sua.

### 2. Dirigir
1. Escreva o **conceito** em uma frase: por que *esta* origem contém *este* destino.
2. Liste ao menos 3 **correspondências** (parte → parte, com motivo). Comece pelas pontas livres e pela maior massa.
3. Escolha o **método** em `references/morphing-techniques.md` e registre o que rejeitou. Dissolve não é método; partículas só com motivo.
4. Defina o que **sobrevive** da origem no quadro final (cor, material, curva).

### 3. Projetar
Preencha o plano JSON (`templates/storyboard-template.md`). Ele é ao mesmo tempo o storyboard e a entrada do motor. Valide antes de renderizar:
```bash
python3 $SKILL/scripts/validate_plan.py plano.json
```

### 4. Executar
| Situação | Motor | Estado |
|---|---|---|
| Traço vira ser vivo, planta ou objeto articulado, em 3D | `scripts/strand_morph.py` | pronto (bpy ou Blender) |
| Silhueta plana em silhueta plana, inclusive SVG para web | `scripts/morph2d.py` | pronto (numpy, Pillow) |
| Grãos com física, da forma A à B | `scripts/particles.py` | pronto (numpy, Pillow) |
| Volume com topologia qualquer, líquido, mecânico, ambiente | receitas em `references/` | **você escreve o código** a partir da receita |
| Fotorrealismo além do motor | vídeo por IA entre quadros-chave do motor | depende de MCP ou do usuário |

Sempre nesta ordem: `--check`, depois 6 a 8 quadros em baixa resolução, **olhar**, corrigir, e só então o render final. Um render longo sem prévia é erro de processo.

### 5. Auditar
```bash
python3 $SKILL/scripts/audit_frames.py quadros --sheet folha.jpg [--source glyph:S --font fonte.ttf]
```
Abra a folha com Read e preencha `templates/visual-audit-template.md`. Item reprovado volta à etapa que o causou. O critério completo está em `references/quality-control.md`.

## Regras
- **Modo autônomo:** "Transforme X em Y" basta. Decida estilo, câmera e duração e diga o que decidiu. Pergunte só o indispensável, uma única pergunta (exemplo: o arquivo do logotipo, quando ele não existe no projeto).
- **Marca é intocável:** logotipo usa o arquivo real, repousa legível antes e depois, e nunca é redesenhado de memória. Se o destino for a marca, o último quadro coincide com o arquivo.
- **Honestidade de execução:** nunca diga que renderizou, simulou ou verificou o que não rodou. Operação não suportada vira caminho alternativo declarado.
- **Custo:** geração por IA paga exige estimativa e autorização antes de gastar.
- **Pessoas reais:** não deforme rosto ou corpo de pessoa real de modo realista, nem para degradar; proponha versão estilizada sem identidade.
- **Entrega proporcional:** entregue o que foi pedido. O pacote completo (conceito, plano, storyboard, câmera, luz, prompt, projeto, render, auditoria) só quando solicitado.

## Qual arquivo abrir
Abra só o necessário para o caso.

| Preciso de | Arquivo |
|---|---|
| Escolher ou combinar métodos; receitas volumétrica, líquida e mecânica | `references/morphing-techniques.md` |
| Contorno, tipografia, vetor, SVG | `references/2d-animation.md` |
| Formato do rig, anatomia, Blender, three.js, outras ferramentas 3D | `references/3d-animation.md` |
| Planos, lentes, movimentos e seu motivo | `references/cinematic-camera.md` |
| PBR, luz, migração de material | `references/materials-and-lighting.md` |
| Peso, molas, colisão, fluido | `references/physics-and-simulation.md` |
| Estilos e mistura de estilos | `references/visual-styles.md` |
| Critérios e diagnóstico de defeitos | `references/quality-control.md` |

| Caso | Workflow |
|---|---|
| Letra, palavra ou logo → objeto ou animal | `workflows/typography-to-object.md` |
| Objeto → personagem, personagem → veículo | `workflows/object-to-character.md` |
| Desenho plano → 3D realista (e o inverso) | `workflows/2d-to-3d.md` |
| Partículas | `workflows/particle-transformation.md` |
| Paisagem, cidade, mundo | `workflows/environment-transformation.md` |
| Peça publicitária, revelação de produto ou marca | `workflows/cinematic-commercial.md` |

Exemplo completo: `examples/s-to-dragon.plan.json`. Copie a estrutura, não a solução.

No Aprovum, o que entrar em página do app segue `docs/studio/STUDIO.md`: esta skill produz o asset ou o protótipo, e a integração é do `creative-developer` e do `motion-engineer`.
