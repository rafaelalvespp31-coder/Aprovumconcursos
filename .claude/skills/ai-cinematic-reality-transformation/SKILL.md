---
name: ai-cinematic-reality-transformation
description: Reconstrói um vídeo gravado como cena de cinema — troca cenário, cor ou peça de roupa, personagem, objetos, voz, luz, câmera e atmosfera, com motor local executável, rota generativa (Runway) e controle de qualidade. Use quando pedirem para transformar um vídeo existente em outra realidade visual ou sonora.
---

# AI Cinematic Reality Transformation

Arquitetura híbrida: um **motor local** (CPU, gratuito, preserva a pessoa real) faz o que é possível fazer com precisão; o **Runway** entra só no que exige inventar imagem; o motor local finaliza e o `qc` decide se está pronto.

## Preparar
```bash
S=.claude/skills/ai-cinematic-reality-transformation/scripts
python3 -m venv --system-site-packages .acrt/venv && .acrt/venv/bin/pip install -r $S/requirements.txt
apt-get install -y libegl1 libgles2 ffmpeg      # se o audit pedir
.acrt/venv/bin/python $S/acrt.py audit
```
`.acrt/` é ignorada pelo git: vídeos do usuário ficam lá e nunca são commitados.

## Executar
| Passo | Comando | Resultado |
|---|---|---|
| 1. Analisar | `acrt.py analyze VIDEO .acrt/jobs/<slug>` | `analysis.json`: resolução, fps, cenas, rostos, mãos, voz, avisos |
| 2. Dirigir | escrever `brief.json` (modelo: `examples/night-office.brief.json`) | conceito em parâmetros |
| 3. Planejar | `acrt.py plan brief.json JOB` | rota de cada módulo, chamadas externas, créditos, bloqueios |
| 4. Gerar (se houver) | sessão principal executa `calls` **depois da autorização** | clipes baixados |
| 5. Juntar (se houver) | `acrt.py ingest JOB clipe1.mp4 ...` | trechos alinhados com a voz original |
| 6. Renderizar | `acrt.py render JOB` | `final.mp4` |
| 7. Inspecionar | `acrt.py qc JOB`, ver `contact_sheet.jpg`, escrever `review.json`, `qc` de novo | veredito em `qc.json` |

Render longo: rode em segundo plano. O recorte fica em cache, então mudar luz, cor ou câmera é rápido.

## O que roda onde
| Módulo | Local | Generativo |
|---|---|---|
| A Pessoa | não | `swap_character` |
| B Figurino | cor da roupa, com dobras (`recolor`) | peça nova (`replace`) |
| C Cenário | recorte + cenário 3D ou imagem | cenário descrito em texto, ou junto com a pessoa |
| D Objetos | não | `edit_video` |
| E Voz | timbre, altura, entonação, ambiente; sincronismo intacto | — |
| F Câmera | push-in, pull-out, travelling, dolly-zoom, reframe, cortes | orbit, fpv, drone, macro, perspective-change, bullet-time |
| G Luz e atmosfera | luz principal, contraluz, névoa, partículas, cor, grão | — |
| H Efeitos | não | `edit`, com `narrative_reason` obrigatório |

Detalhes, custos e alternativas descartadas: `references/technology-audit.md`.

## brief.json
- `mode`: `complete` (tudo muda), `hollywood` (direção elaborada, vários planos), `reality-swap` (outra realidade, mesma sequência; um só movimento de câmera).
- `consent`: `subjects_adult`, `subjects_authorized`, `public_figure`, `deceptive_use` e, com troca de voz, `voice_rights` (`own`, `licensed`, `authorized`, `synthetic`). **Pergunte; não deduza.** Campo ausente bloqueia o plano.
- `trim`: `[início, fim]` em segundos.
- `transform.person` / `wardrobe` (`{"type":"replace"}`) / `environment` / `vfx`: `description` em inglês; `vfx` também `narrative_reason`. `objects`: `[{"from","to"}]`.
- `transform.camera`: trechos contíguos cobrindo toda a duração, com `intent`. `zoom` 1–2,5, `x`/`y` centro, `drop` folga acima da cabeça, `bg_zoom` separado cria dolly-zoom. Dois trechos com enquadramentos diferentes formam um corte.
- `transform.lighting`: `ambient`, `key`, `rim` (cores) + `*_level`; `key_dir` `[x, y, z]`, x>0 = luz da direita. Combine com as fontes de luz do cenário.
- `transform.black_match` (0–1, padrão 0,85): remove o véu claro de câmera simples. Alto demais satura pele e barba; baixe para 0,6–0,7 e reduza `grade.saturation`.
- `transform.audio`: `voice` `{formant, pitch_median, pitch_range}` e `ambience`. Mais encorpada: formant 0,86–0,92 e pitch 15–20% menor. Fora de 0,8–1,2 soa artificial.

## Cenário 3D próprio
`scripts/plates/night_office.py` renderiza com Blender/Cycles (`pip install bpy`, Python 3.13): `python night_office.py saida.png 1440 810 40`. `beach_lounger.py` faz uma praia vertical com espreguiçadeira, para quem gravou reclinado. Copie e altere para outros lugares. Mantenha a câmera na altura dos olhos e o fundo desfocado, como numa lente de retrato.

## Rota generativa: regras
1. Rode `whoami` e `list_models` do Runway e atualize `references/runway-capabilities.json` se tiver mais de 14 dias.
2. Mostre ao usuário o total de créditos, o que será enviado e os bloqueios. Só siga com um "sim".
3. Gere **uma** imagem de referência e aprove antes do vídeo: errar no vídeo custa dezenas de vezes mais.
4. Use a mesma referência em todos os trechos; é ela que segura a identidade.
5. Suba com `init_upload`, use `arguments` do plano mais a mídia, consulte `get_task`, baixe e rode `ingest`.
6. Se a boca não acompanhar a voz original, refaça o trecho; não estique o vídeo.

## Qualidade
O `qc` mede sozinho cintilação, estabilidade do recorte, deriva de cor da roupa, atuação (rosto final × original), atraso do áudio, quadros pretos ou congelados e integridade. O resto exige olhar. Escreva `review.json` no job:
```json
{"notas": {"realismo_humano": 7, "figurino": 8, "cenario": 8, "iluminacao": 7, "camera": 8, "continuidade_temporal": 8, "qualidade_cinematografica": 7},
 "nao_se_aplica": ["voz", "sincronia_labial", "objetos"], "observacoes": ["o que ainda incomoda"]}
```
Nota final = a menor entre a medida e a visual. Qualquer falha grave ou nota abaixo de 7 reprova. Sem revisão, fica pendente. Olhe sempre: cabelo contra fundo claro, orelhas, ombros, dedos, boca em fala rápida, quadros antes e depois de cada corte, e o quadro de maior movimento.

## Limites conhecidos do motor local
- Todas as pessoas são um único primeiro plano. Coberta sobre o corpo é lida como roupa.
- `environment.contact_shadow` (`level`, `top`) projeta a sombra da pessoa no encosto ou parede próxima.
- Falhas no recorte do corpo (ombro, tatuagem, roupa atrás da mão): ligue `transform.color_matte`; exige fundo de cor diferente da pessoa.
- Fundo em movimento reduz a precisão do recorte.
- Não cria sombra de contato no piso: prefira planos do peito para cima.
- Ampliar não cria detalhe.

## Testes
`cd $S && python -m unittest discover -s tests` (sem rede paga, sem pessoas reais).
