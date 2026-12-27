# Simulações e VFX

## Antes de simular
1. **Escala real.** A gravidade é 9,81 m/s²: um copo de 2 m derrama como piscina. Se precisar modelar maior, multiplique a gravidade pela mesma razão.
2. Dá para resolver sem simular? Ondas, balanço, vento em folhas e flutuação têm solução analítica ou por ruído, mais barata e controlável.
3. Orçamento: disco e tempo de cache medidos num teste com 1/4 da resolução.

## Estabilidade
| Sistema | Comece em | Se explodir ou atravessar |
|---|---|---|
| Rigid body | 60 Hz, 10 iterações | 240 Hz, margem 0,001 m, forma convexa em vez de malha |
| Tecido | qualidade 8, distância 0,003 m | qualidade 15+, autocolisão, colisor com espessura |
| FLIP | resolução 64, CFL 2, 2 a 4 subpassos | colisor com espessura ≥ 2 células; efetor `use_plane_init` em malha aberta |
| Fumaça | 64, dissolução lenta | ruído ampliado só depois do movimento aprovado |
| Partículas/cabelo | 5 subpassos | raio de colisão maior |

- Objeto rápido atravessa parede quando anda mais que a própria espessura por passo: subpassos = velocidade × dt / espessura.
- Velocidade inicial: inicie 10 a 20 quadros antes do plano para o sistema assentar.

## Cache
Pasta própria por versão (`cache/v03/`), nunca no diretório temporário. Asse até o fim antes de renderizar: `bpy.ops.fluid.bake_all()` (com o domínio ativo) ou `bpy.ops.ptcache.bake_all(bake=True)`. Renderização distribuída ou retomada sem cache assado dá quadros incoerentes. Mudou o colisor: apague o cache **que você criou** e refaça.

## Receitas
- **Destruição**: fratura por Voronoi com células menores na região do impacto, faces internas com outro material, cola por constraints com limite de quebra, poeira emitida nas faces novas.
- **Fogo**: `Principled Volume` com corpo negro de 1200 a 2200 K, intensidade medida contra a exposição; iluminação do entorno vem do próprio volume.
- **Névoa de solo**: volume homogêneo com densidade 0,005 a 0,03 e gradiente em Z.
- **Partícula energética**: emissão com cor saturada fora do 1,0; brilho no compositor, não no shader.
- **Bolhas**: esfera com IOR invertido (1/1,333), tamanhos em distribuição log-normal, subida com oscilação lateral.

## Integração
Contato é o que denuncia o efeito: sombra de contato, respingo molhando a superfície (rugosidade menor), poeira que se deposita. Renderize o efeito com o cenário como holdout quando precisar ajustar na composição.
