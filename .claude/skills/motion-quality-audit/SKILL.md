---
name: motion-quality-audit
description: Controle de qualidade de VÍDEO renderizado — inspeção de quadros, medições objetivas de imagem e áudio, notas com evidência e nota mínima 8,5. Use após qualquer render, antes de aprovar ou entregar. Para QA do site, use visual-quality-control.
---

# Motion Quality Audit

Nota sem evidência não vale. O portão recusa.

## 1. Quadros-chave antes do render longo
Renderize 4 a 8 quadros (`--stills`) em 50% e **abra a imagem**. Procure: texto cortado ou fora da margem, objeto atravessando outro, objeto flutuando, borda de cenário visível, estouro, repetição involuntária, mensagem contrária ao conteúdo.

## 2. Medição do arquivo final
`.venv/bin/python quality/audit.py video.mp4 --out <pasta> [--loop]` (em `.claude/motion-engine/`): formato, quadros pretos, congelamento, saltos, flashes por segundo, curva de movimento, exposição, LUFS, pico real, ataques, durações, folha de contato. Cada item em `pontos_a_conferir` é explicado ou corrigido.

Se a cena tem `track.json`, rode também `camera/qc.py track.json --video video.mp4 --out <pasta>`: compara o movimento declarado (zoom, dolly, órbita) com o medido e acusa trancos, foco perdido e travessias.

## 3. Olhar a folha e os trechos críticos
Folha de contato inteira e quadros consecutivos de cada passagem. Sincronia: compare `ataques_s` com o quadro do evento.

## 4. Notas — `studio.py gate scorecard.json`
Doze dimensões; cada nota traz `evidencia` (`arquivo:...` ou medida). O que não pôde ser verificado recebe `null` e aparece como **não validado**: timbre do som, por exemplo.

| Nota | Significa |
|---|---|
| 9–10 | seria escolhida para o portfólio; alguém perguntaria como foi feita |
| 8,5 | nível profissional, sem ressalva visível |
| 7–8 | correto, com fraqueza que um diretor apontaria |
| ≤ 6 | template, erro ou mensagem confusa |

Comece em 7 e suba com argumento. Autoavaliação tende a inflar: `avaliador: auto` é sempre provisória. Com autorização do usuário, use o agente `quality-supervisor`, que não viu a produção.

## 5. Abaixo de 8,5
Corrija a **causa** e renderize de novo. Não cubra erro com grão, blur, glow ou corte. Depois de duas rodadas sem melhora, o problema é o conceito: volte a creative-intelligence. Registre a reprovação na memória.
