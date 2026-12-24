---
name: sound-design
description: Sound design e mixagem para VÍDEO — foley sintetizado, impactos, texturas, ambiência, espacialização, ducking, sincronia por dados e normalização de loudness. Use ao criar, sincronizar ou corrigir o áudio de um vídeo.
---

# Sound Design

Cada vídeo tem **um material sonoro** (madeira, seda, vidro, tinta...). Os sons derivam dele. Whoosh em toda transição está proibido.

## Método
1. Defina o material e a tonalidade. 2. Liste os eventos **da imagem** com o tempo exato; se a cena é simulada, exporte os tempos da simulação em vez de marcar no olho. 3. Contato antes de música. 4. Planeje onde há **silêncio**: é o que dá tamanho ao impacto. 5. Camadas de um evento: ataque (contato), corpo (tamanho), cauda (espaço).

## Síntese — `.claude/motion-engine/sound/synth.py`
`modal` (corpos ressonantes), `wood`, `glass`, `tick`, `impact`, `sweep_noise` (ar deslocado), `texture` (granular: papel, tecido, areia), `riser`, `pad`. `Mix.add(som, instante, ganho, pan, bus, pan_to)`, `.reverb`, `.duck(bus, por)`, `.export(caminho, lufs)`. Exemplos por material em `lab/sound.py`.

- Afinação conta a história: sobe quando progride, desce quando elimina, resolve em consonância no acerto.
- Varie a semente por repetição; som idêntico repetido denuncia o computador.
- Pan segue a posição horizontal na tela, até ±0,7.
- Som físico chega **no** quadro do contato; o corpo grave pode chegar 1 quadro depois. Nunca antes.

## Mixagem
Hierarquia: voz > efeito que conta a história > trilha > ambiência. Trilha cai 8 a 12 dB sob a voz (`duck`). Alvos: −14 LUFS redes sociais, −16 geral, −23 TV; pico real ≤ −1,5 dBTP. Graves abaixo de 80 Hz somem no celular: o evento precisa existir também acima de 200 Hz.

## Limites
O áudio é **medido, não ouvido** pelo Claude: loudness, pico, ataques e sincronia são verificáveis; timbre e agrado exigem ouvido humano. Marque "não validado" e peça escuta. Trilha e efeitos externos só com licença informada pelo cliente. Voz sintetizada por serviço pago exige autorização.
