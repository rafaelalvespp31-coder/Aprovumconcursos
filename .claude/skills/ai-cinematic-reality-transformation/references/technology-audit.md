# Auditoria de tecnologias (2026-12-23)

Verificada no ambiente de execução. Refaça ao mudar de máquina ou de plano: `acrt.py audit` e `whoami` do Runway.

## Ambiente
4 CPUs, 15 GB de RAM, **sem GPU**. ffmpeg 6.1 com x264, `rubberband`, `minterpolate`. Rede limitada: `huggingface.co` e a API direta do Runway bloqueadas; o Runway responde pelo conector MCP.

## Abordagens comparadas
| Abordagem | Decisão | Por quê |
|---|---|---|
| Composição tradicional (recorte + fundo) | **usada, local** | preserva rosto e atuação reais; sem custo; estável no tempo |
| Renderização 3D (Blender/Cycles, CPU) | **usada, local** | cenário próprio, com lente e luz físicas; ~2–3 min por imagem em 1440×810 |
| Conversão vocal (Praat) | **usada, local** | não altera duração, então o sincronismo labial original se mantém |
| Troca de personagem | rota externa | não há modelo local viável sem GPU |
| Vídeo para vídeo / edição (Aleph, Seedance) | rota externa | única forma de trocar peça de roupa, objeto ou perspectiva |
| Transferência de movimento (Act-Two, 5 créditos/s, mín. 15) | alternativa externa | boa para rosto falando; perde o cenário original |
| Imagem para vídeo | só como referência | não preserva a atuação |
| Lip-sync gerado | evitado | só faz falta se a fala mudar |
| Clonagem de voz | fora | exige modelo e autorização; Runway aqui oferece síntese de texto, não conversão de voz |
| Difusão de vídeo local | descartada | exige GPU com muita memória e pesos em host bloqueado |

## Runway na conta conectada
Plano gratuito, **5 créditos**. Liberado: imagem. **Bloqueado até o plano Standard:** todo vídeo, voz, música, efeitos sonoros e ampliação.

| Uso | Modelo | Créditos | Limite |
|---|---|---|---|
| Imagem de referência | nano-banana-3 | 4 por imagem (1K) | — |
| Troca de personagem | seedance-2.5 | 45/s em 720p (30 saída + 15 entrada) | 30 s por trecho |
| Edição ampla / nova câmera | seedance-2.6 | 48/s em 720p; 108/s em 1080p | 4–30 s |
| Edição pontual | aleph-2 | 28/s, mín. 56 | 2–30 s, até 1080p e 30 fps |

Exemplo: 10 s com outro personagem em 720p ≈ **454 créditos** (referência + vídeo), sem contar repetições. O valor em dinheiro depende do plano; consulte a página de preços do Runway.

## Licenças
| Componente | Licença | Observação |
|---|---|---|
| MediaPipe e modelos | Apache 2.0 | |
| OpenCV | Apache 2.0 | |
| praat-parselmouth, Blender (`bpy`) | GPL-3 | usados como ferramenta, fora do app; não embutir no produto sem avaliar |
| ffmpeg com x264 | GPL | idem |
| Vídeo da demonstração | CC BY 4.0, Intel IoT DevKit, `head-pose-face-detection-male.mp4` | atribuição obrigatória |
Confirme as licenças nas versões instaladas antes de uso comercial.
