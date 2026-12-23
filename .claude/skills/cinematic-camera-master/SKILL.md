---
name: cinematic-camera-master
description: Direção de câmera avançada para VÍDEO renderizado — aproximação extrema e macro, hiper zoom em 4K, drone e FPV, órbita de 180°/360°, viagem entre cenários, speed ramp e câmera lenta, impacto, óptica e transições feitas pela câmera, com plano medido e auditoria. Use quando a câmera for protagonista da cena, quando pedirem zoom, hiper zoom, dolly, órbita, drone, slow motion ou "movimento de cinema", e para conferir uma tomada. Para um enquadramento simples, basta camera-cinematography.
---

# Cinematic Camera Master

## Três coisas que nunca se confundem
| | O que muda | Perspectiva | Como conferir |
|---|---|---|---|
| **Zoom** | a distância focal, ou a ampliação da imagem | **não muda**: assunto e fundo crescem juntos | paralaxe = 0 |
| **Dolly** | a câmera se desloca no espaço | **muda**: o assunto cresce mais que o fundo | distância até o assunto varia |
| **Órbita** | a câmera percorre um arco em volta do assunto, mirando nele | muda o **lado** visto; o tamanho não | ângulo percorrido; luz e sombra ficam parados |

Também não são sinônimos: girar o **objeto** (a sombra gira junto) não é órbita; **panorâmica** gira sem sair do lugar; **truck** desloca de lado sem mirar um ponto; *dolly zoom* é dolly **mais** zoom em sentidos opostos. Órbita de 360° não é captura esférica: não a apresente como vídeo 360°.
No plano são canais separados (`focal`, `pos`, arco). `camera/qc.py` mede cada um e acusa a tomada que declara um e executa outro.

## Método
1. **Leia a cena** e responda: assunto? emoção? o que revelar e o que esconder? melhor ângulo e lente? onde fica o momento de impacto? onde a câmera desacelera? o que ela pode atravessar? como a próxima cena entra? Cabem aproximação extrema, órbita ou voo, ou seriam enfeite?
2. **Complete:** "a câmera se move porque ______". Sem resposta, câmera parada e bem enquadrada.
3. **Três propostas** nas cenas importantes, de naturezas diferentes (não três velocidades do mesmo dolly). Escolha por: narrativa > legibilidade > viabilidade > surpresa. Registre as recusadas e o motivo.
4. **Planeje com números** em `camera/rig.py` e grave `track.json`: trajetória, focal, foco, abertura, relógio da cena, `declared`, `events`, `intent`.
5. **`qc.py track.json`** antes de renderizar: custa um segundo e já reprova tranco, partida seca, foco perdido e nome errado.
6. **Quadros-chave**: início, pico de velocidade, evento e fim. Abra as imagens.
7. **Render**, depois `qc.py --video` e leitura da folha de contato. Defeito volta ao passo 4, não vira efeito por cima.

## Orçamento de câmera
A câmera serve ao filme. Por vídeo: **um** movimento extraordinário a cada 10 a 15 s, no ponto de virada; os demais planos sustentam (parados, dolly lento, reenquadramento). Speed ramp: no máximo um por sequência. Não repita coreografia: consulte `creative/studio.py memory`. Texto na tela pede câmera quase parada durante a leitura.

## Ferramentas (`.claude/motion-engine/camera/`)
| Arquivo | Faz |
|---|---|
| `rig.py` | `Path` (curva C2 por comprimento de arco), `speed`/`progress` (curva de velocidade por chaves), `orbit`, `dolly_zoom`, `bank` (inclinação de voo), `shake` (resposta a um golpe), `handheld`, `Track`, `measure`, `classify`, `dof`. `python rig.py 6000 1920 4` calcula o orçamento de zoom digital |
| `blender_rig.py` | `apply` (Cycles) e `clearance` (folga e travessia de geometria) |
| `track.js` · `lens.js` | o mesmo plano no Three.js · foco e desfoque reais por acumulação |
| `retime.py` | speed ramp em vídeo pronto, por fluxo óptico; informa quanto é sintetizado |
| `hyperzoom.py` | hiper zoom de centenas a milhares de vezes em 4K: planeja os níveis, encaixa fotos reais, monta com desfoque verdadeiro e mede a nitidez |
| `qc.py` | auditoria da câmera e gráfico das curvas |

Receitas por técnica: [references/moves.md](references/moves.md). Hiper zoom: [references/hyperzoom.md](references/hyperzoom.md). Tempo, lentes e limites medidos: [references/time-optics.md](references/time-optics.md). Nove tomadas completas em `lab/camera/`: provas de princípio, não modelos para copiar.

## Regras
- Distância, escala e focal se interpolam em **log**; posição, por comprimento de arco; rotação, por quatérnio.
- Partida e parada com aceleração zero. Freada mais longa que a arrancada. Movimento uniforme do começo ao fim é mecânico (exceto loop).
- Aproximação em 3D é **dolly**, com detalhe real na geometria. Zoom digital só dentro do orçamento da fonte; além dele, hiper zoom por níveis, nova foto ou outro plano. Não invente detalhe de produto, marca ou texto reais.
- Todo tremor nasce de uma causa, com direção e amortecimento.
- Toda travessia é declarada; as outras são erro, e `clearance` as encontra.
- Diga a origem da câmera lenta: captada, renderizada ou sintetizada.
- Som, luz, texto e efeitos entram no mesmo plano: o vento segue a velocidade medida; a trilha usa os tempos de `events`.
