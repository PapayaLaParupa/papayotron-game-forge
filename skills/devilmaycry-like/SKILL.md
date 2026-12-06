---
name: devilmaycry-like
description: Combate de ação estilo Devil May Cry / character action (combos, peso dos golpes, hit-stop, reações dos inimigos, lançador e juggle, esquiva e parry perfeitos, medidor de estilo, telegraphs, câmera de combate e lock-on), com os números de partida e as provas que funcionaram num jogo real em Godot. Use sempre que o usuário pedir combate estilo DMC, Bayonetta, Kingdom Hearts ou "character action", combos, game feel de golpe, "o golpe não tem peso", hit-stop, juggle, lançador, rank de estilo, lock-on, câmera de combate, ou reclamar de moonwalk, câmera travando ou arma virada, mesmo sem citar a skill.
---

# Devil May Cry-like: combos e game feel

Destilado de um projeto real em Godot 4.5 (4 heróis jogáveis). Os números são **pontos de partida medidos**, não leis: ajuste olhando folhas de quadros e com o usuário jogando. Complementa `game-protocol` (rodadas e gates).

## Regras de ouro
1. **Peso é uma tabela, não uma sensação.** Cada golpe tem uma classe (leve, pesado, lançador, finalizador) e cada classe tem hit-stop, congelamento extra do alvo, flash, tremor, recuo e som próprios. Nada de "um valor para tudo".
2. **O inimigo responde ao golpe.** Vacilo na direção do golpe, deslize com poeira, cambaleio no pesado, voo no lançador. Sem reação, não há impacto, por mais partícula que tenha.
3. **Telegraph legível sempre.** Vermelho = vai doer. Acende até o golpe e dá um segundo brilho ~0,15 s antes de bater. O vermelho é reservado para isso (nem luz decorativa vermelha forte).
4. **A câmera serve ao combate:** enquadra herói e alvo, recua nos impactos pesados, nunca fica dentro de corpo ou parede, e nunca treme sozinha.
5. **Pé no chão.** Clipe de locomoção com ritmo casado com o deslocamento; moonwalk e patinação destroem o peso mais que qualquer número de hit-stop.
6. **Prove com sonda e folha de quadros.** Foto parada não prova game feel. Cada sistema abaixo tem uma medição.

## 1. Classes de golpe (números de partida)

| Classe | Hit-stop | Congela o alvo a mais | Flash | Tremor (trauma) | Recuo |
|---|---|---|---|---|---|
| Leve | 0,05 s | +0,02 s | 0,7 | 0,14 | curto |
| Pesado | 0,11 s | +0,04 s | 1,0 | 0,32 | ~1,5 m + cambaleio 0,75 s |
| Lançador | 0,10 s | +0,03 s | 0,95 | 0,28 | sobe (juggle) + poeira |
| Finalizador | 0,14 s | +0,05 s | 1,35 | 0,40 | ~2,4 m |

- Hit-stop congela atacante e alvo; o alvo fica um pouco mais (vende o impacto).
- 2ª camada de som grave no lançador e no finalizador.
- Faíscas por classe (6 a 14) a partir de **sprites gerados** (nunca primitivas; ver `gerando-assets-de-jogo` 4.0).
- Vacilo do modelo do inimigo na direção do golpe: 9° leve, 16° pesado, 7° lançador, 20° finalizador; metade com armadura ou chefe.
- Respeite a opção "tremor da tela" do jogador; o punch de câmera (distância/FOV) não é tremor e continua.

## 2. Combos, juggle e reações
- Combo de 3 no leve; **leve-leve-pesado = lançador**; segurar pulo no lançador sobe junto; no ar, combo aéreo.
- Cortes de golpe vêm de clipes reais: marque os quadros de pico de velocidade (`anim_marks`) e gere os dados do golpe a partir deles, em vez de chutar janelas.
- Esquiva perfeita (no último instante): congela o atacante ~0,25 s + anel e faíscas + câmera lenta curta. Parry perfeito: abre a reação COUNTER.
- Reações contextuais (COUNTER, REFLECT, EXECUTE, MOUNT): prompt curto perto do evento. **O callback nunca captura um nó direto:** use `weakref()` e confira antes de agir (lambda que capturou nó liberado gera erro ao ser chamada).
- Medidor de estilo (ranks D→SSS) premia variedade; o bot de combate reporta o melhor rank.
- Ataque de time e invocação: anel que enche, um momento assinatura por luta, não a cada golpe.

## 3. Inimigos e chefes
- Grupo: só 2 atacam ao mesmo tempo, os outros circulam. Elite com contorno/rim de outra cor.
- Patrulha **toca andar** com ritmo casado (inimigo deslizando em idle é o defeito mais visível).
- Chefe com fases por % de vida, ponto fraco legível e, se for montado em peças rígidas, braços e pernas cortados com pivôs (senão fica em T-pose). Pernas rígidas precisam de **plantio procedural do pé** (apoio parado no mundo, voo que sobe e avança, cadência pela velocidade).
- Espera de "todos os inimigos mortos" nunca conta o mapa inteiro: só os acordados e perto, senão o jogador trava para sempre (o bot só passa pelo tempo-limite).

## 4. Câmera de combate
- Modos: exploração, combate, lock (enquadra o par), chefe; braço curto e pitch próprio em corredor estreito.
- **Quem posiciona a lente é um dono só.** Lente filha de `SpringArm3D` e posicionada também por código = lente alternando entre duas distâncias a cada quadro (stutter ao girar). Faça o cast você mesmo e deixe a câmera fora do braço.
- Ator a < 0,7 m da lente some por dither; sprite de VFX a < 1 m some; cartões de atmosfera (`fx_*`) com fade por distância.
- Trilha de arma e sprite grande do herói ficam translúcidos quando cobrem mais de 35% da tela ou o alvo travado.
- Recuo (punch) de distância e FOV nos pesados; mantém o recuo durante o hit-stop.

## 5. Locomoção e armas
- Andar ou correr **pela velocidade**; rate do clipe = velocidade do corpo ÷ velocidade nativa da passada (medida). Não passe o rate a `play()` e a `speed_scale` ao mesmo tempo (travou a corrida em 65% e virou moonwalk).
- Recuar = clipe em ré. Personagem sem andar que pise (anjo, fantasma): flutuar e deslizar, coerente com o design.
- **Orientação da arma se mede:** direção da lâmina × frente do herói em todos os clipes (no idle a lâmina estava −0,85 = para trás desde a primeira calibração, feita olhando um quadro).

## 6. Provas e ferramentas
Leia `references/provas.md` para os scripts de sonda (deslize do pé, direção da arma, stutter de câmera, sonda de câmera, folhas de quadros, bots) e o que cada um deve dar para passar.
