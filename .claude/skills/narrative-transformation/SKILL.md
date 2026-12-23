---
name: narrative-transformation
description: Inventa transições de VÍDEO que nascem do conteúdo — uma cena vira a outra por forma, material, objeto, escala, oclusão, perspectiva ou significado. Use ao ligar cenas no storyboard ou quando uma transição parecer genérica. Para troca de rota ou estado no site, use cinematic-transitions.
---

# Narrative Transformation

A transição é uma frase: **sujeito** (o que atravessa) + **verbo** (o que acontece com ele) + **sentido** (o que o espectador passa a saber).

## Método
1. Liste, da cena A e da B: silhuetas, linhas dominantes, materiais, direção do movimento, cor, som.
2. Ache o **invariante**: o que pode ser igual nos dois lados. É ele que sustenta o olho.
3. Escolha o elo e escreva a frase. Sem frase, use corte seco: é honesto e muitas vezes melhor.

| Elo | Como o olho aceita | Técnica aqui |
|---|---|---|
| Forma | mesma silhueta e posição | casar contornos com `typography/glyphs.py`; alinhar o início do traço antes de interpolar |
| Material | mesma malha, outro material | máscara que avança por uma causa física (contato, calor) — lab 05 |
| Perspectiva | mesmo objeto, outro ponto de vista | anamorfose — lab 06 |
| Escala / travessia | a câmera entra em algo contido na cena | similaridade M^s em `camera/camera.js` — lab 02 |
| Oclusão | algo próximo cobre a troca | trocar só com 100% do quadro coberto |
| Interação | A empurra, corta, molha ou cobre B | corpo rígido e tecido — labs 01 e 07 |
| Tempo | a cena desfaz-se ao contrário | simular o colapso e exibir invertido — lab 04 |
| Som | o som de B começa em A | antecipação de 4 a 10 quadros |

Os labs são **provas de princípio**, não modelos: não copie a cena, use o elo.

## Execução
- Nada some: todo elemento sai por uma causa visível.
- Metamorfose de contorno: mesmo número de pontos, por comprimento de arco, e rotação do índice que minimize a soma das distâncias. Sem isso a forma se dobra sobre si.
- Velocidade contínua na emenda: iguale posição **e** derivada.
- Varie os elos ao longo do vídeo; o mesmo elo duas vezes seguidas vira tique.

## Conferência
Extraia cinco quadros da passagem. No do meio deve dar para dizer o que está acontecendo. Se for um borrão que serviria a qualquer vídeo, refaça.
