---
name: motion-replication-studio
description: Engenharia reversa e reconstrução fiel de motion design a partir de uma referência (vídeo, GIF, gravação de tela ou sequência de imagens). Mede quadro a quadro cenas, curvas, câmera, tipografia, transições e som, gera o Motion DNA e o mapa técnico, reconstrói em código ou vídeo e compara o resultado com o original. Use sempre que a pessoa enviar um motion e pedir para replicar, recriar, clonar, copiar, refazer igual, "fazer desse jeito", desmontar, analisar como foi feito ou extrair timing, easing, fonte ou movimento de câmera, mesmo sem citar a skill. Não use para criar motion original sem referência.
---

# Motion Replication Studio

A referência é a especificação. O trabalho é descobrir como ela funciona e reconstruir essa lógica, não produzir algo parecido. Cada motion é um caso novo: nenhum estilo, curva ou transição vem pronto daqui; tudo sai da medição.

Você não assiste a vídeo nem ouve som: lê quadros e números. Por isso a skill se apoia em ferramentas que medem **todos** os quadros, e o seu papel é interpretar as medidas, olhar as folhas de contato e decidir. Quando medida e olho discordarem, investigue; não escolha a versão mais cômoda.

## Preparar

```bash
SK=<pasta desta skill>
PY=$(bash "$SK/scripts/setup.sh")     # ambiente Python fora do projeto; imprime o interpretador
W=<pasta de trabalho>/<nome-da-peca>  # fora do git: o master sem perdas pode passar de 1 GB
```

Se a pessoa não anexou a referência, peça o arquivo. Um link de rede social raramente pode ser baixado; peça a exportação. Gravação de tela serve, mas avise que compressão e taxa variável reduzem a precisão.

Só pergunte o que muda o trabalho e não dá para medir: cópia idêntica ou mesmo movimento com outro conteúdo (textos, marca, cores)? Saída em vídeo ou para o navegador? Se a pessoa já disse, siga. Sem resposta, assuma cópia fiel em vídeo, no formato da referência.

## Fluxo

As fases são em ordem porque cada uma depende da anterior: curva medida sobre cena mal cortada sai errada, e reconstruir antes de mapear leva a corrigir às cegas.

| Fase | O que fazer | Ferramenta |
|---|---|---|
| 1. Ingestão | Normalizar e ler os avisos | `ingest.py REF --out $W` |
| 2. Decomposição | Cenas, transições, movimentos, microeventos | `frames.py analyze $W` |
| 3. Visual | Ler as folhas; tipografia, cores, luz, camadas | `frames.py sheet`, `fonts.py`, `assets.py palette` |
| 4. Temporal | Rastrear cada elemento; câmera | `track.py`, `camera.py $W` |
| 5. Áudio | Ritmo, efeitos, sincronia | `audio.py $W` |
| 6. Assets | Extrair, vetorizar, recriar ou pedir | `assets.py cutout / vector / plate` |
| — | Documentar | `dna.py build $W` |
| 7–8. Reconstrução e composição | Cena a cena, do fundo para a frente | `templates/composition/`, ver `references/reconstrucao.md` |
| 9. Som | Preservar, licenciar ou sintetizar | `sound.py`, ver `references/som.md` |
| 10. Render | Mesmos quadros, taxa e dimensão | `render.mjs` |
| 11–12. Controle e refino | Medir, corrigir, repetir | `compare.py`, `dna.py check $W` |

Todos os scripts têm `--help`. `camera.py`, `audio.py` e os vários `track.py` são independentes entre si depois de `frames.py`: rode-os em paralelo.

### Fases 2 e 3: olhar de verdade

1. Abra `analysis/sheets/auto_00_overview.png` para entender a peça.
2. Abra **cada** folha `auto_transition_*` e `auto_micro_*`. As marcadas `_AMOSTRADA` pulam quadros: gere folhas densas do intervalo com `frames.py sheet $W --from A --to B`, em blocos de até 48 quadros.
3. Para detalhe fino, use `--crop x,y,w,h`. Movimentos de 1 a 4 quadros (squash, flash, troca de forma) só aparecem assim, e são o que mais separa uma cópia fiel de uma aproximada.
4. Liste todos os elementos visíveis antes de rastrear. O que não entrar na lista não será reconstruído.

Os rótulos do script são hipóteses. Os testes para confirmar câmera ou objeto, morph ou corte, 3D ou 2D estão em `references/analise.md`: leia ao começar a análise.

### Fase 4: rastrear

Para cada elemento, escolha o quadro em que ele está completo e parado:

```bash
$PY $SK/scripts/track.py $W --name titulo --kind texto --at 65 --bbox 320,185,670,160 --color "#f8d8f2"
```

- Dê `--color` ou `--roi` quando houver outro elemento por perto; sem isso os dois se misturam.
- Texto que entra por letra ou palavra pede uma faixa por unidade (ou ao menos primeira, segunda e última) para medir o stagger.
- Confiança baixa ou várias curvas em "também cabe": decida pela coerência com os outros elementos. Uma peça costuma usar poucas curvas, repetidas.
- `FIM CORTADO` e `INÍCIO CORTADO`: a duração vale só para a parte visível. Use a linha "para sair do quadro".
- Rode `dna.py build` depois dos rastreamentos: os mapas usam os arquivos gerados por eles.

### Documentos

`dna.py build` cria `motion-dna.json` (curvas, velocidades, timing, transições, tipografia, câmera) e `docs/A` a `I`, com os números preenchidos. Os pontos `[OBSERVAR]` pedem o que só a inspeção visual dá: preencha todos. Comece pelo "Como esta peça funciona" do documento A; se não conseguir explicar em um parágrafo a lógica que gera o movimento, a análise ainda não acabou.

### Fases 7 a 10: reconstruir

Leia `references/reconstrucao.md` para escolher a técnica por elemento. O caminho padrão é uma página com `window.frame(t)`, renderizada quadro a quadro:

```bash
cp -r $SK/templates/composition $W/composition
node $SK/scripts/render.mjs $W/composition --out $W/render/out.mp4 --fps 30 --frames 102 --size 1280x720 --audio $W/audio.wav
```

Passe `--frames` e `--fps` exatamente como estão em `analysis/ingest.json` (`fps_fraction`). Se a referência tem borrão de movimento, acrescente `--samples 8` e ajuste `--shutter` até o rastro ter o mesmo comprimento. Construa e compare uma cena por vez: erro de base em todas elas custa caro.

### Fases 11 e 12: comparar e corrigir

```bash
$PY $SK/scripts/compare.py $W $W/render/out.mp4 --regions $W/regions.json
```

Crie `regions.json` com cada texto, senão a tipografia fica "não medido". Depois:

1. Comece pela dimensão indicada em "Corrigir primeiro" e abra `qa/worst.png`.
2. Leia a coluna de diferença. Contorno duplo uniforme é posição ou tamanho; contorno só de um lado é deslocamento; diferença que cresce no meio do movimento é curva; mancha cheia é elemento ausente, sobrando ou de cor errada.
3. Para saber quanto corrigir, rode `track.py` no projeto `qa/render` com a mesma caixa e subtraia os valores. É mais rápido que tentar no olho.
4. Repita até as metas serem atingidas ou restar só uma limitação real, que você saiba explicar.

As notas são medidas do script, não "porcentagem de fidelidade". Nunca anuncie 100%, e nunca chame de concluído o que `dna.py check` recusa. Uma dimensão não medida é declarada como tal.

## Não inventar

Numa reprodução fiel, não modernize, não simplifique, não troque transformação contínua por fade, não acrescente elemento, efeito ou som, não mude duração, fonte ou trilha. A criatividade vai para a engenharia. Se algo não puder ser igual, diga o que é, por quê e qual a melhor alternativa, e só então substitua. Melhorias que você enxergar são sugestão à parte.

Se a pessoa pediu a linguagem com outro conteúdo, o que se preserva é o Motion DNA: curvas, tempos, stagger, câmera e transições. Texto de outro comprimento muda distâncias; mantenha curva e duração e refaça a composição.

## Direitos

Reproduzir para estudo, para a própria peça da pessoa ou com autorização é o uso normal. Música, fonte comercial, logotipo e imagem de terceiros precisam de licença para publicar: registre no Asset Manifest e avise uma vez, sem travar o trabalho. Não refaça uma peça para se passar por outra marca ou pessoa.

## Em projetos com o estúdio (`docs/studio/STUDIO.md`)

Se a reconstrução for entrar no app, os documentos D, E e F alimentam o `motion-spec.md` e a implementação segue as skills `gsap-motion` e `immersive-webgl`, inclusive a versão com movimento reduzido. Vídeo avulso não passa pelo pipeline do estúdio.

## Entregar

O vídeo ou a experiência primeiro. Depois, curto: o que a peça faz (o DNA em duas ou três frases), as notas por dimensão com o ponto mais fraco, o que não foi medido, o que não ficou idêntico e por quê, e o que depende da pessoa (fontes, música, licenças). Junto vão `docs/`, `motion-dna.json`, `qa/side_by_side.mp4` e a pasta da composição. Declare sempre que o som foi conferido por medida, não por escuta.

## Referências

- `references/analise.md` — como confirmar câmera, transições, transformações, tipografia, 2D ou 3D. Leia na fase 3.
- `references/reconstrucao.md` — técnica por tipo de elemento, escolha de ferramenta e o que roda ou não neste ambiente. Leia na fase 7.
- `references/som.md` — leitura do som, deixas e mixagem. Leia se houver áudio.
- `scripts/selftest.py` — gabarito sintético que mede o erro dos próprios scripts. Rode após alterá-los.
