# Continuidade temporal e plano-sequência

## O que os motores garantem
Cada quadro é função pura do tempo: mesma cena, mesmo `t`, mesmo resultado, em qualquer ordem e máquina. Identidade, geometria, material, luz e câmera não derivam porque não há estado acumulado. Exceção: `particles.py` integra forças e precisa rodar em sequência.

**Vídeo por IA não garante isso.** Nenhuma geração única promete continuidade perfeita: objetos trocam de proporção, texto se deforma, a luz muda. Diga isso ao usuário antes, e use o motor para o que precisa ser exato.

## Decidir: uma cena ou segmentos
- **Uma cena** `morph3d.py` com câmera contínua: sempre que tudo couber no mesmo espaço 3D. É a única rota sem emenda.
- **Segmentos conectados**: quando mudam o motor (2D → 3D), a escala (mais de ~3 ordens de grandeza) ou a ferramenta (IA). Cada emenda precisa de um contrato.

## Contrato da emenda (`templates/continuity-sheet.md`)
O último quadro de A e o primeiro de B coincidem em:
1. **Posição e escala** do sujeito (até 1% do quadro).
2. **Velocidade** da câmera e do sujeito: direção e módulo. É o item que mais denuncia. Emende em movimento ou em repouso total, nunca de um para o outro.
3. **Lente e perspectiva.**
4. **Cor e exposição** do sujeito e do fundo.
5. **Grão, nitidez e desfoque.**

Três emendas honestas, da melhor para a pior:
- **Coincidência:** B é construído a partir da câmera e do último quadro de A.
- **Oclusão motivada:** algo que pertence à cena passa rente à lente e cobre o quadro por 3 a 8 quadros.
- **Portal** (`infinite_zoom.py`): o próximo segmento já aparece dentro do anterior.

Dissolve não é emenda. Com a skill `omnimorph-motion-engine` instalada, `match`, `whip`, `dive` e `cover` resolvem e medem esse contrato entre motores diferentes.

## Conferir
```bash
ffmpeg -i final.mp4 q/%05d.png; python3 scripts/audit_frames.py q --sheet folha.jpg
```
`saltos_nos_quadros` aponta emendas ruins; `assinatura_de_dissolve`, truques. Depois abra em tamanho real os 3 quadros de cada lado: o script mede pixels, não percebe que o dragão perdeu um chifre.

## IA com continuidade
1. Quadros inicial **e** final de cada trecho vêm do motor.
2. O próximo trecho começa no último quadro **gerado**, não no planejado.
3. Trechos curtos, uma ação cada.
4. Texto e logotipo entram depois, rastreados (`track_plane.py`) ou em 3D.
5. Orce refações: conte com mais de uma tentativa por trecho e peça autorização do custo antes.
