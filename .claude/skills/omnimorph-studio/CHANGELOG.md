# Histórico

## 2.3.0: par com a OMNIMORPH MOTION ENGINE
- A skill `omnimorph-motion-engine` monta filmes com as cenas daqui: relógio, câmera, física de canal, som e emendas medidas.
- `motion.path` aceita a velocidade em cada quadro-chave (`speeds`).
- `look.floor.wrap`: fundo de estúdio que dá a volta, para a câmera orbitar.
- Corrigido: membrana que falhava em certos instantes entre quadros; reflexo falso no líquido cortado pela borda do quadro.

## 2.2.0: tipografia inteligente 2D e anti-repetição
- `kinetic2d.py` e `graphics2d.py`: texto, cards, botões, etiquetas, ícones, barras, rosca, tabela e linhas feitos da mesma matéria, que se transformam nos dois sentidos; travessia por letras, câmera 2D, ênfases, fonte escolhida pelo tom.
- `narrate.py`: fala, SRT, VTT ou JSON em momentos, relações e tempos, com rascunho tocável.
- `kinetic_audit.py`: leitura, contraste, correspondência, saltos (inclusive no meio da passagem), sincronia e matriz de diversidade medida.
- `physics2d.py`: colisão entre letras e chão que racha em 2D; `sequence2d.py` ganha líquido com gotas e avisa campos desconhecidos em física, chão e líquido.
- Modo 12, workflow `narration-to-explainer`, matriz de diversidade e seis exemplos.

## 2.1.0: movimento natural
- `motion.py`: 15 comportamentos de material, molas integradas em Hz reais, queda com quique, bézier; velocidade e aceleração contínuas em todos os motores.
- Câmera 3D e 2D com aceleração contínua (antes, degrau no 3D e freada em cada quadro-chave no 2D); opção de câmera na mão.
- `rigid.py`: colisão real entre letras, com volta à pose exata ou fita reversa.
- `motion_audit.py`: mede o movimento antes do render e corrige o que é seguro corrigir. `audit_frames.py` passa a medir cintilação e quadro repetido.
- `morph2d.py --feel`: contorno 2D com comportamento de material.
- `word` + `letter` em 2D e em traços 3D: a palavra sai com o kerning e a base da fonte (erro medido: até 0,8% da altura).
- `grains` com `soft` (nuvem de borda rala) e traços com `thicken` (fio fino até chegar).
- Corrigido: `volumes` com borda serrilhada e letra almofadada que pulava de célula em célula.
- Corrigido: risco na emenda de letras em anel (O, 0) e luz torta na ponta dos traços 3D.
- Corrigido: tremor em `volumes` (a grade andava com o objeto), pé que saltava ao apoiar, `mesh` sem `size`, estilo 2D no nível da cena ignorado.

## 2.0.0
- `morph3d.py` (antes `strand_morph.py`): uma cena com traços, volumes, grãos, superfícies com texto, blocos, letras e projeções; desfoque de movimento; destino que também é letra ou curva; quinas vivas entre traços.
- `volume_morph.py`: qualquer topologia e número de estágios, volume conservado, líquido, malhas externas.
- `spatial_type.py`: texto entalhado, em relevo, extrudado, embutido, pintado, projetado, construído com peças e solto no espaço; fissuras, estufamento, lascas, ondulação; auditoria de integração.
- `track_plane.py`: texto em foto e vídeo reais, com oclusão, relevo com paralaxe e câmera reconstruída.
- `sequence2d.py`: letras que atuam umas sobre as outras, com golpes medidos.
- `infinite_zoom.py`: viagem contínua entre escalas.
- Referências, workflows, templates e exemplos reorganizados; 11 modos.
- Mudança incompatível: planos antigos continuam válidos; só o nome do script mudou.

## 1.0.0
- Contorno 2D, traços 3D, partículas, validador, auditor e exemplo S → dragão.
