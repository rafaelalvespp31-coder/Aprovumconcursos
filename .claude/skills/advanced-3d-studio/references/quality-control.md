# Controle de qualidade

**Aprove só o que você abriu e olhou.** Arquivo existente não é resultado aprovado. Não diga que inspecionou sem ter lido a imagem com a ferramenta de leitura.

## Ciclo
1. `validate_scene.py cena.blend`: normais, bordas abertas, escala, texturas ausentes, câmera, luz, orçamento de memória.
2. Render de teste pequeno. 3. `inspect_render.py`: preto, estourado, NaN, ruído, quadros faltantes ou repetidos, salto entre quadros. 4. **Abra a imagem** e responda o roteiro. 5. Corrija a maior falha. 6. Renderize de novo e compare lado a lado. 7. Final.

## Roteiro de leitura
- O olho vai para onde deveria? Dá para dizer de onde vem a luz?
- Algo flutua, atravessa ou não projeta sombra de contato?
- Existe repetição visível a 2 m? E a 30 m?
- As bordas têm brilho? As superfícies têm variação de rugosidade?
- O que denuncia o CG em três segundos? Corrija isso primeiro.

## Cinco vistas obrigatórias
`inspect_views.py cena.blend` renderiza geral, close, lateral, traseira e movimento. Em mundo navegável, some a vista aérea e a altura dos olhos. Reprovou em uma: reprovou.

## Vídeo
Folha de contato com 12 ou mais quadros, mais pares consecutivos em 100%. Procure cintilação, textura grudada na tela, foco que respira e quadro repetido. `ffprobe` confirma duração, fps e número de quadros.

## Mundo interativo
`engine-b/shoot.mjs` fotografa as mesmas câmeras do master no navegador; monte lado a lado. `engine-b/test_viewer.mjs` cobre o resto:

| Área | Prova |
|---|---|
| Visual | capturas nos quatro perfis, comparadas ao master |
| Continuidade espacial | sem buraco entre setores nem na troca de LOD |
| Geometria e materiais | close e vista aérea; texturas carregadas 10 de 10 |
| Desempenho | quadros por segundo **na GPU real do usuário**; software não serve de prova |
| Carregamento | tempo até o primeiro quadro, fila vazia, zero falhas |
| Colisões | andar contra parede, passar pelo portão, subir no banco |
| Navegação | caminhar, voo, drone, cinema, toque, Esc |
| Memória | setores distantes descartados |
| Compatibilidade | sem WebGL 2: mensagem clara |

## Relato honesto
Diga o que foi testado, onde e com que resultado; o que falhou; o que ficou por testar. Hiper-realista só depois da comparação com referência. Erro de execução vai no relatório com a mensagem original.
