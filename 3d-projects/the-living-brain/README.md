# The Living Brain

Cérebro humano em líquido transparente dentro de uma esfera de cristal, com luz de estúdio e aproximação macro de 5 segundos.

- **Anatomia**: superfície cortical de uma ressonância real, de domínio público (CC0). Origem em `assets/SOURCES.md`. Não foi esculpida nem gerada por IA.
- **Inventado sobre ela**: vasos, fólias do cerebelo, cor, umidade e microrrelevo são procedurais. É visualização artística, sem valor clínico.
- **Líquido**: superfície com menisco e oscilação calculada pelos modos lineares de um recipiente circular. Não é simulação de fluidos.
- **Óptica**: interfaces ar, vidro, líquido e tecido com índices de refração relativos.

```bash
A3D=.claude/skills/advanced-3d-studio
bash scripts/00_fetch_reference.sh                 # baixa a superfície CC0
$A3D/scripts/a3d scripts/01_brain_geometry.py
$A3D/scripts/a3d scripts/02_build_scene.py
$A3D/scripts/a3d $A3D/scripts/render_scene.py living_brain.blend --preset animation_cpu --samples 28 --animation --out renders/frames/shot01
$A3D/scripts/a3d $A3D/scripts/export_assets.py --video renders/frames/shot01 --fps 24 --out renders/final
```
O render retoma de onde parou se for interrompido.
