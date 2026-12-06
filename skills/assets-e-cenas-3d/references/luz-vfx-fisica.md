# Iluminação, VFX, interiores destrutíveis e criaturas

## 1. Iluminação por rodadas

Repita até bater com a imagem-alvo (costuma levar várias rodadas; você decide quando parar, nota ≥ 8 de aderência):
1. Print da câmera do jogador, sempre do mesmo ponto.
2. Mande o print ao gerador de imagem (edição) pedindo como a cena deveria ficar, segundo as regras do moodboard.
3. **Diagnostique por que a versão gerada é melhor.** Liste diferenças mensuráveis: cor e temperatura de cada fonte, contraste, pontos focais, número de fontes, cor das paredes, reflexo no chão, neblina. Um erro clássico é ter dezenas de luzes iguais e paredes da mesma cor, sem nada que prenda o olho.
4. Corrija na engine:
   - varie cor e temperatura das fontes;
   - deixe poucos pontos focais fortes (neons, vitrines) sobre uma base escura;
   - varie a cor das paredes;
   - faça o chão molhado espelhar (SSR/probes, roughness baixa, poças por máscara);
   - use neblina volumétrica leve para separar os planos.
5. Tire um novo print e monte a prancha antes/depois/alvo.

## 2. Explosão a partir de vídeo

1. Estude uma explosão real quadro a quadro, só como estudo e nunca como asset. Típico: o fogo dura ~0,1 s e depois vem fumaça escura e poeira por ~2 s. Anote os tempos.
2. Gere um **vídeo curto de explosão realista sobre fundo preto** (gerador de vídeo disponível; o custo entra na etapa 0).
3. Um script (`ffmpeg` + Pillow) corta o vídeo em **64 quadros** e monta um flipbook 8×8, com alpha derivado do preto.
4. Monte o efeito em camadas com tempos próprios: flipbook principal, flash, luz pontual breve, detritos com física, poeira residual, decal de queimado e tremor de câmera (`game-feel`).
5. Ponha o resultado lado a lado com a referência real e ajuste ritmo, cor e volume até combinar.

Placas luminosas: gere 100+ variações, empacote num atlas e use como emissivo.

## 3. Interiores destrutíveis

- **Escala real e generosa.** Nada de móvel feito de caixa primitiva.
- **Vidro de verdade:** transparente e com reflexo. Ao ser atingido, ele se fratura em pedaços ao redor do ponto de impacto, e os pedaços recebem impulso na direção do tiro.
- **Prateleiras:** milhares de itens por instâncias (MultiMesh/GPU instancing, com variação de cor e rotação). Um item vira corpo rígido só quando é tocado, e o que cai acorda os vizinhos (dominó).
- Física: no Godot 4.4+, Jolt já vem embutido como motor 3D. Confirme a versão do projeto (`godot-physics`).
- **Portas** abertas pelas mãos do jogador (animação de mão + porta física), nunca deslizando sozinhas.

## 4. Criaturas

- Modelo gerado no gerador 3D do usuário (ou no Blender), passando pelo portão de qualidade.
- **Andar procedural em trípode alternado** (`creature-animation`):
  - três patas ficam no chão enquanto as outras três avançam;
  - pé apoiado nunca escorrega;
  - o passo seguinte começa quando o corpo já andou meio passo, então quanto mais rápido, maior o passo.
- **IA individual** (`game-ai`): dezenas a poucos milhares de criaturas, cada uma com seu próprio cérebro e o mesmo objetivo (o jogador). Elas chegam por lados diferentes, algumas flanqueiam por trás, e nunca vêm em fila.
- Teste o desempenho com o número máximo de criaturas na tela (`performance-optimization`).
