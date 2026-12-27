# Workflow: animação cinematográfica

| Etapa | Saída | Porta de aprovação |
|---|---|---|
| 1. Conceito | uma frase, duração, formato, referência | a frase cabe em uma tomada |
| 2. Decupagem | lista de planos: intenção, lente, movimento, duração | 2 a 6 s por plano |
| 3. Animatic | clay em 480p, `--step 4` | ritmo aprovado antes de material |
| 4. Assets | geometria final, `validate_scene.py` sem erros | cinco vistas |
| 5. Animação e câmera | curvas, `cinematic-camera.md` | folha de contato |
| 6. Lookdev e luz | três quadros a 100%: início, meio, fim | leitura da imagem |
| 7. Simulação e VFX | cache assado e versionado | teste em 1/4 de resolução |
| 8. Render | sequência PNG ou EXR, retomável | `inspect_render.py` na pasta |
| 9. Composição, montagem, exportação | MP4 + sequência original | ffprobe e leitura de 12 quadros |

```bash
a3d render_scene.py plano.blend --preset animation_cpu --animation --estimate          # prazo medido
a3d render_scene.py plano.blend --preset animation_cpu --animation --out renders/frames/shot01
a3d inspect_render.py renders/frames/shot01 --sheet logs/shot01.png
a3d export_assets.py --video renders/frames/shot01 --fps 24 --out renders/final
```
- Render interrompido: repita o mesmo comando; quadros prontos são pulados.
- Prazo acima do aceitável: reduza resolução, depois duração. Amostras por último: ruído não tem conserto.
- Nunca renderize direto em MP4. Um quadro ruim numa sequência custa um quadro.
- Mudou a cena no meio: pasta nova (`shot01_v02`). Não misture versões.
- Ponto de partida: `templates/cinematic_template.py`.
