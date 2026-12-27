# Workflow: mundo interativo (Engine B)

Sem Unreal, sem serviço externo. WebGL 2 é a base; WebGPU é detectada e informada, mas não usada: os materiais dependem de GLSL injetado no renderer WebGL.

```bash
bash $A3D/engine-b/setup_web.sh                                        # uma vez, em pasta isolada
a3d scripts/02_build_master.py                                         # master, céu e névoa
a3d scripts/03_build_web.py [--samples 40] [--reuse-gi]                # setores, LODs, GI, colisão -> cache/web_raw
node $A3D/engine-b/pack.mjs --raw cache/web_raw --textures textures --out web/public
node web/serve.mjs                                                     # http://localhost:8080
node $A3D/engine-b/shoot.mjs web/public renders/preview/web --views config/views_web.json --q HIGH
node $A3D/engine-b/test_viewer.mjs web/public logs/viewer [--only caminhada,voo]   # grupos independentes, podem rodar em paralelo com --port
node $A3D/engine-b/bundle_glb.mjs --raw cache/web_raw --textures textures --out exports/mundo.glb   # opcional
```

## O que o `world.json` precisa conter
`sectors` (caixa, 3 LODs, instâncias), `assets` (LODs e distâncias), `props` (objetos independentes), `far` (horizonte), `heightmap`, `colliders` (caixas e cilindros), `pois` (lugares com sinônimos e passagens), `sun`, `atmosphere`, `sky`, `textures`, `materials`, `cover`, `spawn`. Para outro mundo, troque `world_def.py`; o viewer não muda.

## Decisões
- **Luz**: irradiância de céu e rebatidas assada por vértice no Cycles, sem o sol. O sol é dinâmico, com mapa de sombra perto e visibilidade assada longe.
- **LOD**: três níveis por setor, trocados só quando o próximo já carregou. Instâncias decidem LOD por célula de 4 m.
- **Memória**: orçamento por perfil. Ao passar dele, as distâncias encolhem; setores longe descartam LOD0, LOD1 e vegetação.
- **Perfis**: BASIC, STANDARD, HIGH, MAXIMUM. Escolha automática por teste de GPU em área fixa, independente do monitor. Troca manual no painel ou `?q=high`. A escala de resolução é ajustada sozinha; o perfil, nunca.
- **Navegação**: caminhar (colisão, degrau, pulo), voo livre (atravessa), drone (inércia, não atravessa), cinema (trajetórias). `Ctrl+W` fecha a aba em navegadores: `C` também desce, e em tela cheia o atalho é bloqueado onde houver suporte.

## Hospedar depois
`web/public` é estático: serve em qualquer hospedagem de arquivos. Sirva `.wasm` como `application/wasm`, ative compressão para `.json`, `.js` e `.bin`, e cache longo para `world/`. Não funciona por `file://`.

## Aprovação
`test_viewer.mjs` sem falhas, comparação lado a lado com o master e uma volta de verdade: caminhar pelo portão, voar por cima, girar em volta. Quadros por segundo só valem medidos na máquina do usuário.
