# Estilos

Um estilo é um conjunto de decisões coerentes sobre forma, superfície, luz, câmera e **tempo**. Escrever o nome no prompt não o executa.

| Estilo | Superfície e luz | Tempo e câmera | Erro típico |
|---|---|---|---|
| Hiper-realismo cinematográfico | imperfeição, micro-relevo, luz motivada | 24 fps, inércia real, 35–85 mm | tudo limpo e em foco |
| CGI de Hollywood | escala, atmosfera, contraluz, detritos | planos longos, câmera pesada | brilho em todo lugar |
| Animação 3D de alto nível | formas simples, subsurface, cor narrativa | poses claras, squash e stretch | realismo na pele, cartoon no resto |
| Cartoon profissional | contorno com peso variável, sombra em bloco | em 2, smear, exagero | interpolação lisa |
| Anime | linha fina, duas sombras, brilho pintado | em 2 ou 3, impacto com quadro parado | filtro sobre 3D sem redesenhar o tempo |
| Ilustração artística | pincel, papel, borda perdida | textura estável ou trocada a cada 2–3 quadros | textura "nadando" sobre a forma |
| Desenho 2D | traço e vazio | linha que se desenha | preencher tudo |
| Motion graphics | cor chapada, grade | easing marcado, precisão | muitos efeitos |
| Minimalismo geométrico | 2 ou 3 formas, muito espaço | lento, uma ação por vez | decorar o vazio |
| Surrealismo | matéria certa no lugar errado, luz realista | calma absoluta | aleatoriedade sem lógica |
| Fantasia cinematográfica | escala, névoa, material antigo | crane, revelação | paleta sem limite |
| Sci-fi | painéis com função, luz emissiva pontual | mecânico, preciso | neon genérico |
| Glassmorphism | desfoque atrás, borda clara, camadas | deslizar, parallax curto | contraste de texto ruim |
| Escultura metálica | metal, patina, chanfro | orbit lento, faixa de luz viajando | metal sem ambiente |
| Retrô | paleta curta, grão, registro desalinhado | em 2, cortes secos | só um filtro amarelado |
| Experimental | regra própria, declarada em uma frase | ritmo quebrado de propósito | estranheza sem regra |
| Mixed media | recorte, papel, foto e 3D com a **mesma luz** | cada mídia no seu tempo (em 1, em 2, em 3) | colagem sem sombra comum |
| Low poly | facetas grandes, cor por face | câmera lenta, poucas luzes | malha lisa com faceta por cima |
| Vetorial | curva limpa, cor chapada, sem textura | easing preciso | sombra realista |
| Publicitária premium | fundo controlado, recorte limpo | poucas ações, final longo | corte rápido demais |

## O que os motores entregam
Vetorial, motion graphics, minimalismo, cartoon e retrô: `sequence2d` e `morph2d` (`fill`, `outline`, `sketch`, `on_twos`). Realista, escultura, fantasia, sci-fi, publicitária: `morph3d` com Cycles. Anime, pintura e desenho com pincel: o motor dá forma e tempo; o acabamento pede redesenho ou IA. Low poly: malha externa facetada em `volumes` perde a faceta; monte no Blender. Glassmorphism: melhor em CSS ou no compositor.

## Misturar
1. **Um eixo por vez.** Mude na ordem forma → superfície → luz → tempo. Tudo junto vira ruído.
2. **A fronteira é visível e tem dono:** a frente de onda, um pincel, a borda de uma lente, a passagem da sombra.
3. **Um invariante:** paleta, silhueta ou ângulo de luz permanece.
4. **O tempo também migra:** de 2D em 2 (12 desenhos por segundo) para 3D em 1, durante a virada.
5. **Um lado domina** 60% ou mais do tempo de tela.

Escolha automática, sem indicação do usuário: marca → publicitária premium ou escultura metálica; letra → ser vivo: metálica para fantasia; interface ou app → motion graphics; infantil → cartoon; abstrato → minimalismo geométrico.

Peça "no estilo de" artista vivo ou estúdio: descreva as características visuais (linha, paleta, luz), sem copiar personagem ou obra.
