# Estúdio de vídeo (Motion Master)

Produz **vídeo renderizado**. O estúdio web (`docs/studio/STUDIO.md`) continua responsável pelas páginas; os dois convivem e não se sobrescrevem.

## Como usar
Peça em linguagem comum: *"Use a skill motion-master e crie um vídeo vertical de 20 s sobre a separação dos Poderes, para candidatos iniciantes."* Ajudam: mensagem, público, formato, duração, material real (logo, fotos, telas) e referências. O que faltar de essencial será perguntado.

Pedidos parciais: "analise este vídeo de referência" · "dê cinco conceitos para esta cena" · "audite este mp4" · "refaça o som".

Para avaliação sem viés: "rode o agente quality-supervisor neste vídeo".

## Arquitetura
```
.claude/skills/        15 skills de vídeo (motion-master orquestra) + 10 de web, intactas
.claude/agents/        film-director · cinematic-camera-director · motion-architect · quality-supervisor (+ 6 de web, intactos)
.claude/motion-engine/ código executável, isolado do app
  setup.sh             recria o ambiente (.venv e node_modules não vão para o git)
  rendering/           capture.mjs (HTML/WebGL → mp4) · blender_scene.py · encode.py
  camera/              rig.py (plano) · qc.py (auditoria) · blender_rig.py · track.js · lens.js · retime.py · camera.js
  sound/ typography/ simulation/
  creative/            studio.py (memória, divergência, portão) · ledger.jsonl
  quality/             audit.py (vídeo pronto) · reference.py (referências)
  lab/                 dez experimentos: fonte, vídeos, notas
  lab/camera/          oito testes de câmera e o hiper zoom em 4K: plano, vídeo, curvas, auditoria
docs/studio/projects/  specs de cada vídeo
```

### Do pedido original ao que foi criado
Fundi módulos que seriam redundantes (regra 6 do STUDIO.md) ou que colidiriam com nomes existentes.

| Pedido | Onde está |
|---|---|
| motion-master, creative-intelligence, camera-cinematography, narrative-transformation, kinetic-typography, sound-design, reference-analysis, interface-motion, motion-quality-audit | skill de mesmo nome |
| cinematic-transitions | já existia (web). Para vídeo: `narrative-transformation` |
| advanced-vfx + procedural-animation | `vfx-simulation` |
| 3d-motion-design + product-visualization | `product-visualization` |
| glassmorphism-liquid-glass + lighting-and-depth | `lighting-materials` |
| viral-video-editing | `short-form-video` |
| art-direction | `video-art-direction` (a de web é `premium-art-direction`) |
| agentes creative-director, cinematography-director, typography-director | `film-director` (o nome `creative-director` já é do estúdio web) |
| agentes motion-architect, visual-effects-supervisor | `motion-architect` |
| references/ (sucessos e falhas) | `creative/ledger.jsonl` e `lab/README.md` |

### Câmera: quem manda em quê
| Papel | Quem | Decide |
|---|---|---|
| Creative Director do vídeo | `film-director` | conceito, emoção e **quais** cenas merecem câmera protagonista; aprova ou veta |
| Especialista de câmera | `cinematic-camera-director` + skill `cinematic-camera-master` | **como**: trajetória, lente, foco, velocidade, tempo, travessias |
| Produção | `motion-architect` | geometria, simulação, render, som |
| Qualidade | `quality-supervisor` | se o movimento visto é o declarado e se tem função |

Movimentos simples continuam em `camera-cinematography`. Peça assim: *"Use o cinematic-camera-director para a abertura: quero sair da ponta da caneta e terminar no auditório inteiro."* Ou: *"Faça um hiper zoom em 4K da fachada até a placa"* (com fotos reais, mande uma a cada 2× de aproximação, do mesmo ponto). Ou: *"Audite a câmera deste vídeo."*

## Fluxo
Entendimento → pesquisa → ≥5 conceitos → direção → storyboard → assets → implementação → teste em quadros-chave → render → auditoria → correção → entrega e registro. Detalhe na skill `motion-master`.

## O que roda aqui (verificado em 23/12/2026, container em nuvem, 4 CPUs, sem GPU)
| Recurso | Estado |
|---|---|
| Blender 5.3.1 como módulo (`bpy`): Cycles, Bullet, tecido | funciona |
| Mantaflow (fluido e fumaça do Blender) | **falha** no pacote `bpy`; líquido coberto por solver próprio |
| EEVEE, denoise e codificação por GPU | indisponível |
| Chromium + WebGL2 (SwiftShader), Three.js 0.180 | funciona, em CPU |
| ffmpeg 6.1: H.264, H.265, ProRes, VP9, AV1, loudnorm | funciona |
| OpenCV 5.1: rastreamento, pose, composição | funciona |
| After Effects, DaVinci Resolve | não existem em Linux de servidor; entregue ProRes ou PNG para finalização |
| Remotion | não instalado: `capture.mjs` cobre a função e o Remotion exige licença paga para empresas maiores |
| Runway (conectado) | disponível, **não usado**: consome créditos; só com autorização |
| Fumaça volumétrica 3D, rotoscopia automática | não implementadas |
| Câmera lenta por fluxo óptico (OpenCV DIS) | funciona até ~1,5% da largura por quadro; acima disso deforma (medido) |
| Interpolação e super-resolução neurais | sem modelos instalados |
| Hiper zoom 4K (`camera/hyperzoom.py`) | só zoom puro, com câmera e cena paradas; 12 níveis em Cycles levam perto de 2 h em 4 CPUs; com uma foto só, vale o limite da foto |
| Captura 360° real, drone real | não existem aqui: órbitas e voos são de câmera virtual |
| Ouvir áudio | impossível; só medições |

## Padrões
Nota mínima 8,5 por dimensão, com evidência. Autoavaliação é provisória. O que não foi verificado aparece como **não validado**. A evolução ocorre por registros, código e testes; nenhum parâmetro do modelo é treinado.

## Outros projetos
Skills do projeto só valem neste repositório. Para usar em outro, copie `.claude/motion-engine`, as 15 skills e os 4 agentes. A pasta global `~/.claude` deste container é descartável, por isso nada foi instalado nela.

## Usar em outras conversas e repositórios
- **Neste repositório:** abra uma sessão do Claude Code nele e peça o vídeo; a skill `motion-master` instala o motor quando falta.
- **Em outro repositório:** use o plugin `motion-master-studio`. Ele é gerado por `bash .claude/motion-engine/build-plugin.sh <pasta-nova>` e copia o motor para o projeto no primeiro uso. Depois de mudar skills ou motor aqui, gere e salve o plugin de novo.
- **Só a câmera, em qualquer conversa:** `bash .claude/motion-engine/build-skill.sh <pasta-nova>` gera `cinematic-camera-master.skill`, com o motor de câmera embutido.
