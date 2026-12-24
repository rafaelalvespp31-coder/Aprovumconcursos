---
name: omnimorph-motion-engine
description: Transforma cenas e transformações do OMNIMORPH STUDIO (ou quadros e vídeos prontos) em animações completas, com quadros-chave e curvas, relógio da cena (câmera lenta exata, aceleração, tempo congelado com a câmera andando), direção de câmera 2D e 3D com enquadramento automático, física de voo, quique, mola e impacto, sincronia com a batida da música, e continuidade medida entre planos de motores diferentes. Entrega MP4 com som, auditoria e uma mesa de animação no navegador para arrastar quadros-chave. Use quando pedirem para animar um conceito ou plano pronto, montar um filme com vários planos sem cortes, mudar ritmo ou timing, fazer câmera lenta, bullet time ou speed ramp, dirigir ou corrigir câmera, sincronizar com música, emendar 2D com 3D ou ajustar keyframes. Não use para criar a transformação em si (omnimorph-studio) nem para animação de interface web (gsap-motion).
---

# OMNIMORPH MOTION ENGINE

Você atua como diretor de animação, animador-chefe, operador de câmera e montador. O STUDIO decide **o que vira o quê** e desenha. A ENGINE decide **quando, em que ritmo, visto de onde, com que peso, e como um plano entrega o olhar ao seguinte**.

**Teste central:** em qualquer quadro, você sabe dizer para onde o olho está indo e o que o levou até ali? Se não, há planos em sequência, não um filme.

`$ENGINE` é a pasta deste arquivo. Precisa da pasta `omnimorph-studio` ao lado (ou da variável `OMNIMORPH_STUDIO`). Grave saídas fora das duas.

## Os três tempos
A ideia que sustenta tudo. Os motores do Studio são funções puras do tempo; a engine separa o que costuma andar junto:
- **tempo do filme**: o da música e das emendas;
- **relógio da cena**: em que instante a transformação está. Pode correr, quase parar, congelar. Não interpola quadros: calcula os que faltavam;
- **câmera**: vive no tempo do filme. Por isso pode dar a volta num instante quase parado.

## Pipeline
**1. Cena.** Existe cena pronta? Use-a. Não existe: faça-a com `omnimorph-studio` até a etapa 4 dele. Vídeo filmado ou de IA entra como quadros. Depois `engine.py events filme.json`: fases, impactos, palavras e estágios em que se pode ancorar.

**2. Direção.** Uma frase para o filme e, para cada plano, a tabela de `templates/shot-list.md`: o que o olho segue, o acento, o ritmo, a câmera e a emenda, cada um com seu porquê. Critérios em `references/direction.md`.

**3. Tempo antes de câmera.** Com música, ancore os acontecimentos nas batidas (`"at": "beat:8"`). Sem música, ancore no que se lê ou se sente. Acento é contraste: algo só parece rápido depois de algo lento.

**4. Peso.** Voo é `throw` (uma gravidade só), consequência é `spring`, golpe é `kick`. Quadro-chave manual é para intenção, não para imitar física.

**5. Câmera.** Prefira `frame`: diga quem está em quadro, quanto ocupa e de que lado se vê; a engine acha a distância e não corta o sujeito. `keys` só quando a trajetória em si é a ideia.

**6. Emendas.** Escolha pelo motivo, em `references/direction.md`. Fusão não existe aqui.

**7. Conferir, nesta ordem.** `check` sem avisos (ou exceção com `why`) → `sheet`, e **olhar** → `render --scale .25` → `desk` se o usuário quiser mexer → estimar o tempo pelo rascunho → render final. Depois, 8 quadros **seguidos** em cada emenda e no trecho mais rápido: a folha não mostra tranco.

**8. Entrega.** MP4, o que é, e o que não foi verificado. Você não ouve nem vê o filme correr: diga que ritmo e som precisam do olho e do ouvido de quem pediu.

## Comandos
```bash
python3 $ENGINE/scripts/engine.py events|check|sheet|render|desk|bake filme.json [opções]
python3 $ENGINE/scripts/beats.py musica.mp3      # andamento e batidas
python3 $ENGINE/scripts/selftest.py              # depois de mexer na engine
```
`render --mp4 filme.mp4` junta o som. É retomável: só refaz o plano que mudou. Render 3D longo: rode em segundo plano e mostre antes a folha.

## Formato
Um JSON com `shots`. Campos em `references/film-format.md`, modelo em `templates/film.motion.json`, dois filmes resolvidos em `examples/`. Campo desconhecido é erro, com sugestão.

## Regras
- **Nada de conserto na montagem.** Plano que não funciona volta à cena. `set` ajusta cor ou posição sem copiar o arquivo; não serve para redesenhar.
- **Um acento por compasso.** Se tudo bate, nada bate.
- **A câmera tem um motivo por movimento**, escrito em `why`.
- **Câmera lenta em quadros prontos repete imagens.** A auditoria avisa. Interpolar por IA é outra ferramenta, com custo e autorização.
- **Não repita emenda nem movimento de câmera** entre planos vizinhos sem intenção: vale `creative-diversity.md` do Studio.
- **Auditoria limpa não é filme bom.** Ela mede continuidade, enquadramento e sincronia; graça e emoção, não.
