# Esfera 3D do Mentor

Referência: `MENTOR_APROVUM_ASSETS_CAMADAS.zip` (imagem achatada; as camadas são só gabarito, nunca textura).

## Conceito
Obsidiana dentro de vidro; a luz do estúdio faz os reflexos, filamentos rubi são geometria 3D com emissão por shader.

## Modo (decisão do cliente: 100% fiel à referência)
`criarEsfera(..., modo)`: **"referencia"** (padrão) usa a esfera aprovada como base e a anima por cima (neon, halo do neon e reflexos entram em soma de luz só com voz/toque/respiração; opacidade 0 em repouso, então o repouso é idêntico à imagem). **"procedural"** é a esfera reconstruída em 3D (vidro, filamentos, fitas), mantida como alternativa. Assets em `public/mentor-esfera/`.

## Código
`src/components/mentor-esfera/`: `esfera-3d.ts` (montagem), `casca.ts` (miolo, vidro, aro, halo), `ambiente.ts` (estúdio refletido pelo vidro),
`filamentos.ts` (curvas 3D, tubos, brilhos em estrela), `controles.ts` (um controle por efeito), `qualidade.ts` (leve/normal).
Integrada em `src/components/hero/mentor-stage-gl.ts` (interface `pulsar/inclinar/destruir` mantida; novo `controles`).

## Pendências
- Isotipo oficial (SVG/PNG transparente): hoje usa o logo 3D extrudado que já existia.
- Medir FPS em celular real.
- Ajuste fino contra a referência (fitas translúcidas largas, mais brilho no aro).
