# Laboratório de câmera

Oito testes independentes da skill `cinematic-camera-master`, mais o hiper zoom em 4K (C9). Cada pasta tem: o script, `track.json` (configuração da câmera quadro a quadro), `folga.json` (distância até a geometria, nas cenas em Blender), o vídeo, `*.curvas.png` (curvas de movimento), `*.camera.json` (auditoria da câmera), `*.audit.json` e `*.sheet.jpg` (auditoria do vídeo).

São provas de princípio, não modelos: não repita estas coreografias.

## Medido em cada teste
"Zoom" é variação de focal; "dolly" é razão entre a maior e a menor distância até o assunto; "órbita" é o ângulo percorrido em volta dele. Valores calculados por `camera/rig.py`, não declarados à mão.

| Teste | Duração | Zoom | Dolly | Órbita | Outros | Menor folga |
|---|---|---|---|---|---|---|
| c1 aproximação extrema | 5,0 s | 1,0× | **80,9×** | 57° | foco em 100% do tempo | 6,5 mm |
| c2 órbita completa | 6,0 s, loop | 1,0× | 1,2× | **360°** | volta fecha no quadro 1 | 0,94 m |
| c3 drone FPV | 6,5 s | 1,4× | 16,6× | 203° | 26 m de voo, 6,6 m/s, inclinação 24° | 0,35 m |
| c4 dois cenários | 5,5 s | 1,0× | 1,1× | 0° | **4,6 m de lateral** | 0,24 m |
| c5 speed ramp | 6,3 s | 1,25× | 2,0× | 112° | **cena de 1,7× a 0,03×** | não se aplica |
| c6 mudança de escala | 7,5 s | 1,0× | **15 000×** | 0° | de 3,6 mm a 54 m | não se aplica |
| c7 transição por movimento | 5,5 s | 1,6× | 16,5× | 11° | entra pela porta | 6 cm |
| c8 impacto | 4,8 s | 1,4× | 2,7× | 112° | **cena a 0,045×** | 3 cm |
| c9 hiper zoom | 7,5 s, 4K a 60 qps | **1.197×** | 1,0× | 0° | campo de 17 m a 14 mm, paralaxe zero | câmera parada |

## Fichas

### C1 · A ponta da caneta — aproximação extrema até o macro
**A câmera se move porque** tudo o que a pessoa estudou passa por uma esfera de 0,7 mm. **Configuração:** focal fixa de 60 mm; de 39 cm a 4,6 mm, em log; abertura proporcional à distância. **Curva:** um segundo de calma, pico aos 2,3 s, freada até 4,2 s. **Por que não é zoom:** a focal não muda, o fundo cresce menos que o assunto e o detalhe final (esfera, tinta, fibra) é geometria, não pixel ampliado. **Limite:** nenhuma lente real focaliza assim; é câmera virtual.

### C2 · A balança — volta de 360°
**Porque** de cada ângulo a balança parece pender para um lado diferente; só a volta inteira mostra que livros e tempo pesam igual. Ela não se mexe: quem muda é o ponto de vista. **Configuração:** 48 mm; raio entre 1,26 e 1,58 m; altura mínima quando a balança está de perfil. **Curva:** quase uniforme, por ser loop; a variação de raio e altura evita o aspecto mecânico. **Prova de que é a câmera que gira:** sombra e luz ficam presas ao chão. **Limite:** é órbita de câmera virtual, não captura esférica.

### C3 · Voo na sala — FPV
**Porque** entre 54 carteiras iguais, uma é a sua: o voo procura, acha, circula e freia. **Configuração:** 17 → 24 mm; trajetória por 13 pontos com curvatura contínua; inclinação calculada da aceleração lateral. **Curva:** 6,6 m/s na reta → 3,6 m/s antes da curva → 5,7 m/s na saída → parada em 1,8 s. **Falhas corrigidas:** travessia de uma carteira apontada por `clearance`; panorâmica de 134°/s no fim, resolvida ao travar o olhar no assunto assim que ele aparece.

### C4 · Dois lados da parede — viagem entre cenários
**Porque** quem estuda à noite e quem trabalha de dia são a mesma pessoa, na mesma mesa. **Configuração:** 36 mm em trilho reto; dois quartos reais lado a lado; a parede cortada cobre a passagem. **Curva:** quase um segundo de calma, arrancada, pico aos 2,4 s, freada em 2,4 s. Nenhum corte. **Falhas corrigidas:** objetos com o dobro do tamanho faziam a câmera cruzar a parede; o corte da parede era preto e não se lia.

### C5 · O calendário — speed ramp
**Porque** o ano inteiro passa voando, menos um dia. **Configuração:** dois relógios; a cena cai de 1,7× a 0,03× em 0,65 s enquanto a câmera segue orbitando a folha parada no ar. Desfoque e profundidade de campo por acumulação (26 a 72 instantes por quadro). **Origem da câmera lenta:** renderizada, sem quadros sintetizados. **Continuidade:** a retomada cobre a lente com a folha e entrega um ponto de corte.

### C6 · O gabarito — mudança de escala
**Porque** um ponto de grafite, visto de longe, é uma pessoa; e o salão é um gabarito. **Configuração:** focal fixa de 35 mm; de 3,6 mm a 54 m numa única subida, com razão de escala constante. O papel foi redesenhado em três resoluções (até 400 pixels por milímetro) e as trocas são graduais: nenhum pixel é ampliado. Quem está sentado onde corresponde ao que está marcado na folha. **Limite:** pessoas e móveis são estilizados.

### C7 · A página que é porta — transição por movimento
**Porque** a página vira e o que está atrás dela é o lugar de que ela fala. **Configuração:** 42 → 26 mm; o corredor existe em escala 1:12 dentro do livro; a câmera entra nele. É dolly com zoom de abertura: os dois canais aparecem separados nas curvas. **Travessia:** passa pelo vão deixado pela página; nenhuma malha é cruzada. **Falha corrigida:** uma fresta de 5 mm na parede do fundo aparecia como risco preto nos últimos segundos; a geometria foi fechada e os quadros 50 a 132, refeitos. **Limite:** o corredor é genérico, não representa um prédio real.

### C8 · O carimbo — impacto
**Porque** meses de espera terminam num golpe. **Configuração:** 42 → 58 mm; aproximação que acelera até o contato, resposta de tremor única e amortecida, cena a 0,045× no choque, órbita lenta pelo estrago. **Consequências:** poeira, gotas de tinta e clipes calculados a partir do instante do contato. **Ordem da informação:** a palavra só aparece quando o carimbo sobe.

### C9 · Iguais — hiper zoom em 4K
**Porque** entre milhares de livros diferentes, a palavra que importa é "iguais". **Configuração:** zoom puro de 32 mm a 38.000 mm (lente que não existe: é câmera virtual); 12 níveis de 3840×2160 em 16 bits, montados por `camera/hyperzoom.py` a 60 qps. **Curva:** meio segundo de espera, arrancada de 1,5 s, freada de 3 s, mais de 1 s para ler. **Por que não perde nitidez:** cada nível é renderizado na própria aproximação; página, linha e palavra têm texturas de 36, 110 e 330 pixels por milímetro, e a tinta e o lápis pegam nas fibras do papel, que têm relevo. **Medido:** `c9-hiperzoom.hiperzoom.json`. O pico de fluxo óptico perto de 3,5 s em `curvas.png` é erro do medidor nas linhas de texto repetidas: compensado o zoom, os quadros coincidem com desvio de até 0,13 px. **Falhas corrigidas:** vãos sem parede, refletores espelhados no piso, papel sem relevo por luz frontal, borda do encaixe que sumiria de uma vez, quadro-chave da compressão caindo na parada final (a nitidez piscava 2%). No repositório fica a versão em 1080p; a de 4K é refeita pelos comandos abaixo.

## Refazer
```bash
cd .claude/motion-engine; P=.venv/bin/python
$P lab/camera/c1-caneta/scene.py --stills 1,60,120      # prévia de quadros
$P lab/camera/c1-caneta/scene.py                        # c1, c2, c3, c4, c7, c8 (Cycles, 10 a 15 s por quadro)
$P lab/camera/c5-calendario/plan.py && node rendering/capture.mjs lab/camera/c5-calendario/scene.html .work/c5-calendario/video.mp4   # c5, c6
$P lab/camera/c9-hiperzoom/page.py && $P lab/camera/c9-hiperzoom/scene.py && bash lab/camera/c9-hiperzoom/finish.sh        # c9: cerca de 2 h em 4 CPUs
bash lab/camera/finish.sh c1-caneta                     # som, codificação e as duas auditorias (c2: acrescente 2, para dois ciclos)
```

## Som
O ar de cada cena segue a velocidade medida no `track.json`; no C5 e no C8 papel e clipes tocam no relógio da cena e desaceleram junto. Tudo é sintetizado e medido (volume, picos, sincronia). **Não foi ouvido por ninguém.**
