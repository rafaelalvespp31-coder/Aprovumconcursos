# Partículas ↔ tipografia e formas

**Justifique primeiro:** memória, dado, areia, enxame, estrelas, multidão. Sem motivo, volte a `references/universal-morphing.md`.

```bash
python3 scripts/particles.py glyph:A peixe.png --font F.otf --out quadrosP \
  --count 40000 --seconds 5 --release right --turbulence 1 --gravity 0.25 --sample-colors
```

1. **Defina o grão:** o que é cada partícula? Areia cai, vaga-lume paira, letra gira. Isso define `gravity` e `turbulence`.
2. **Desprendimento em frente**, nunca simultâneo: `--release` escolhe o lado, e a parte mais simbólica sai por último.
3. **Viagem com forma:** o voo deve compor uma figura própria (fita, espiral, cardume). Nuvem uniforme é dissolve com mais passos.
4. **Destino por parentesco:** o motor casa as nuvens por partição espacial, então vizinhos viajam juntos.
5. **Chegada legível:** contorno e parte característica primeiro.
6. **Assentar:** `erro_final_p99_%` abaixo de 2; o motor alerta acima disso.
7. **Fechar a superfície:** grão nunca vira sólido sozinho. Nos 15% finais, faça a malha ou o vetor real surgir sob os grãos, por região.

**3D com luz real:** `grains` em `morph3d.py` (`source`/`target` em `shape: "glyph:PALAVRA"`, `box` ou `sphere`), na mesma cena das letras sólidas: os grãos chegam e a letra real (`letters` ou `texts`) assume na mesma janela. Para partir de malha, amostre a superfície das malhas, reaproveite `assign()` e `curl()` de `particles.py`, e instancie no Blender (Geometry Nodes) ou em three.js (`Points` ou `InstancedMesh`). Mais de ~200 mil grãos no navegador: posição calculada em shader.

Custo medido: 30 mil grãos, 400 px, 75 quadros em ~10 s em 1 CPU.
