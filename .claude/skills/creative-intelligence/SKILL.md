---
name: creative-intelligence
description: Motor de concepção para vídeo — análise semântica, divergência em cinco ou mais conceitos de famílias distintas, seleção pontuada e veto a soluções genéricas. Use no início de qualquer vídeo ou sequência importante, e sempre que uma cena parecer template.
---

# Creative Intelligence

O conceito vem antes da ferramenta. Se a primeira frase da ideia cita um efeito ("partículas que..."), ainda não é uma ideia.

## 1. Análise semântica
Responda por escrito, em uma linha cada: mensagem única · o que o público sente antes → depois · verbo central do conteúdo (*acumular, revelar, resistir, ligar...*) · objetos do universo do tema · **propriedade física** de cada objeto (papel dobra, tinta espalha, lei tem artigos numerados) · o que o público já espera ver.

O verbo é a chave: a melhor animação executa o verbo da mensagem com um objeto do tema.

## 2. Divergência
Mínimo de cinco propostas, **cada uma de uma família** (o validador recusa variações): transformação física, metamorfose, escala, dimensão, travessia espacial, interação entre objetos, tipografia narrativa, fluido, deformação, composição impossível, perspectiva, câmera experimental, híbrido, procedural, som-imagem.

Geradores, quando travar:
- **Literalizar a metáfora:** "revisar fixa" → a palavra é um organismo que morre sem revisão.
- **Trocar a causa:** o som desenha a imagem; a sombra comanda o objeto.
- **Inverter o tempo:** a poça se reúne em frasco.
- **Tirar o objeto e deixar o efeito:** só o pano mostra a cadeira.
- **Um conjunto, duas leituras:** as mesmas peças dizem ERRO e ACERTO.
- **Restrição absurda:** sem cortes, uma só linha, um só material.

Descarte as duas primeiras ideias se forem as que qualquer pessoa teria.

## 3. Seleção
Grave `concept.json` (formato no docstring) e rode `python3 .claude/motion-engine/creative/studio.py concept concept.json`. Nota abaixo de 5 em coerência, clareza ou viabilidade elimina. Escolha a **melhor**, não a mais complexa. O cálculo organiza o julgamento, não o substitui: se discordar, escreva por quê.

## 4. Teste do template
Uma resposta "sim" devolve a cena para a etapa 2:
- Trocando logo e texto, a cena serviria a outra marca?
- O efeito continuaria igual com outro tema?
- A descrição usa "surge", "flutua" ou "brilha" sem dizer por quê?

Zoom em toda cena, whip pan repetido, fade como solução padrão, partículas decorativas, glow, cards flutuantes e texto entrando sempre igual só entram com função escrita no storyboard.

## 5. Memória
Consulte `studio.py memory <termo>` antes; registre com `studio.py add` depois, **incluindo o que reprovou**. Repetir uma família recente exige `justificativa_reuso`. A evolução do sistema é este registro documentado; não há treinamento do modelo.
