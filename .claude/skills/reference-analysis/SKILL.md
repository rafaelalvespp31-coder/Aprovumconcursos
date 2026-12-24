---
name: reference-analysis
description: Engenharia reversa de vídeos de referência — planos, câmera, ritmo, paleta, som, tipografia e transições, com o que dá para reproduzir, reconstruir ou melhorar. Use quando o usuário enviar um vídeo ou imagem de referência, ou pedir "igual a este".
---

# Reference Analysis

## 1. Medir
`.claude/motion-engine/.venv/bin/python .claude/motion-engine/quality/reference.py ref.mp4 --out <pasta>` gera JSON (planos, cortes, câmera por plano, paleta, ataques de áudio, sincronia) e uma folha com quatro quadros por plano.

## 2. Olhar
Abra a folha. Para transições e tipografia, extraia quadros densos do trecho: `ffmpeg -ss T -i ref.mp4 -t 0.6 -vf fps=30 q%03d.png`. Descreva só o que se vê.

## 3. Documento `reference.md`
| Tempo | Enquadramento | Câmera (medida) | Ação / transição | Texto | Luz e cor | Som |
|---|---|---|---|---|---|---|

Depois, classifique **cada** recurso:
- **Reproduzível** com o motor atual (qual módulo)
- **A reconstruir** (como, e a perda esperada)
- **Exige material externo** (filmagem, fonte, modelo, licença)
- **Indisponível** aqui (motivo)
- **A melhorar** sem perder a linguagem

E a pergunta principal: **qual princípio** faz a referência funcionar? É ele que se leva; copiar plano a plano só se o cliente detém os direitos ou pediu estudo.

## 4. Validar a recriação
Coloque quadros correspondentes lado a lado e compare enquadramento, tempo e cor. Só fale em "fiel" para o que foi comparado; liste as diferenças restantes.

## Limites da medição
Dolly e zoom óptico não se separam só por fluxo 2D (confira paralaxe). Dissoluções longas não contam como corte. Conceito, fonte e intenção são leitura, não medida. Vídeo em link pode estar bloqueado pela rede: peça o arquivo.
