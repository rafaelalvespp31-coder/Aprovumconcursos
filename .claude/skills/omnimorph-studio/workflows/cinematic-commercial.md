# Peça publicitária: revelação de marca ou produto

1. **Uma promessa.** A transformação demonstra o benefício. Se servir para o concorrente, refaça.
2. **Marca segura:** arquivo oficial, cor conferida em hex, área de respiro. Sem alegação de produto que o cliente não forneceu.
3. **Estrutura por duração** (0..1):

| | 6 s | 15 s | 30 s |
|---|---|---|---|
| Gancho: imagem estranha já em movimento | 0–0,15 | 0–0,10 | 0–0,08 |
| Origem legível | 0,15–0,25 | 0,10–0,20 | 0,08–0,20 |
| Transformação | 0,25–0,70 | 0,20–0,70 | 0,20–0,72 |
| Produto ou marca em repouso | 0,70–1 | 0,70–1 | 0,72–1 |

   Marca parada por 1,5 s ou mais.
4. **Formatos:** componha para 9:16, 1:1 e 16:9 desde o plano. Trocar o formato exige novos `camera`, não recorte. Em 9:16, mantenha livre o topo e o quinto inferior.
5. **Som** não é gerado pelos motores: marque no plano os instantes de impacto (`impacts`) para o editor.
6. **Rota de produção:**
   - controle total e marca exata → motor 3D ou 2D;
   - fotorrealismo → motor gera a **geometria e os quadros-chave**, vídeo por IA dá o acabamento, e a marca é **composta por cima** do arquivo original. IA não desenha logotipo confiável.
7. **Aprovação em degraus:** conceito e 3 a 6 stills → animatic em baixa → final.
8. **Entrega:** `ffmpeg -framerate 24 -i q/%05d.png -c:v libx264 -crf 16 -pix_fmt yuv420p -movflags +faststart peca.mp4`. Com transparência: ProRes 4444 (`-c:v prores_ks -profile:v 4444 -pix_fmt yuva444p10le`), a partir de PNG com alfa.
