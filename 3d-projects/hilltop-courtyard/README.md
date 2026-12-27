# Pátio na colina

Ambiente original, gerado por código. Um só arquivo, `scripts/world_def.py`, descreve relevo, construções, vegetação, objetos e colisores. Dele saem dois produtos:

- **CINEMATIC MASTER**: `hilltop-courtyard.blend`, para Cycles.
- **INTERACTIVE WORLD**: `web/public`, para navegador com WebGL 2.

## Abrir o mundo
```bash
node web/serve.mjs        # depois abra http://localhost:8080
```
Só precisa de Node. Não usa internet nem serviço externo. Abrir o `index.html` direto do disco não funciona.

| Tecla | Ação |
|---|---|
| W A S D, mouse | mover e olhar |
| Espaço | subir; a pé, pular |
| Ctrl ou C | descer; a pé, abaixar |
| Shift | acelerar |
| 1 2 3 4 | caminhar, voo livre, drone, cinema |
| Esc | soltar o cursor |

`Ctrl+W` fecha a aba na maioria dos navegadores. Para descer andando, use `C` ou a tela cheia.

No modo cinema, escreva algo como "Sobrevoe o conjunto, aproxime-se da torre, contorne sua estrutura e atravesse o portão principal". A trajetória pode ser editada, gravada, exportada e renderizada no master:
```bash
A3D=.claude/skills/advanced-3d-studio      # a partir da raiz do repositório
$A3D/scripts/a3d $A3D/scripts/render_path.py hilltop-courtyard.blend config/path_demo.json --out renders/frames/voo
```

## Refazer do zero
```bash
$A3D/scripts/a3d scripts/01_textures.py        # texturas procedurais de 2K
$A3D/scripts/a3d scripts/02_build_master.py    # .blend, céu e névoa
$A3D/scripts/a3d scripts/03_build_web.py       # setores, LODs, luz indireta e colisão
node $A3D/engine-b/pack.mjs --raw cache/web_raw --textures textures --out web/public
node $A3D/engine-b/test_viewer.mjs web/public logs/viewer
```

## O que é real e o que é simulado
- Nenhuma foto, escaneamento ou modelo externo foi usado. Pedra, madeira e plantas são procedurais.
- No navegador, a luz indireta foi calculada antes, no Cycles, e gravada nos vértices. O sol e as sombras próximas são calculados na hora.
- O desempenho em placa de vídeo real não foi medido: os testes rodaram em Chromium sem GPU.
