# 2D → 3D (desenho → escultura, ilustração → cena)

1. **Leia a luz do desenho** (direção, sombras) e a perspectiva implícita. A cena 3D começa com a mesma luz e uma câmera que reproduz o quadro.
2. **Monte o casamento do primeiro quadro:** a silhueta 3D vista pela câmera inicial coincide com o desenho. Lente longa (85 mm ou mais) ou ortográfica.
3. **Projete o desenho** na malha a partir da câmera inicial (textura de projeção). Ele só se deforma quando a câmera sai do eixo: esse é o efeito.
4. **Escolha como o volume nasce:**
   - *inflar*: `volumes` com `profile: "inflate"` (bom para ícones e cartoon);
   - *extrudar* e chanfrar: `letters` com `shape` (tipografia, marca, contorno exato);
   - *relevo que sai do papel*: `surfaces` com `mode: "extruded"`;
   - *camadas* em parallax que ganham espessura (cenários);
   - *esculpir*: malha pronta emerge do papel.
   Com MCP de imagem para 3D disponível, gere a malha, confira custo e topologia, e alinhe-a ao desenho.
5. **Ordem:** linha → volume → sombra projetada → material → detalhe → ambiente. A sombra no papel é a prova de que saiu do plano: não a esconda.
6. **Câmera:** parada até o volume existir; então orbit de 25 a 40°.
7. **Tempo:** se o desenho é animado em 2, passe a em 1 durante a virada.

**3D → 2D:** o inverso, com a câmera voltando ao eixo e a luz achatando em 2 ou 3 tons antes de a linha aparecer.

**Só com imagem e sem malha:** mapa de profundidade e deslocamento permitem até ~15° de câmera. Acima disso aparecem buracos: declare o limite.
