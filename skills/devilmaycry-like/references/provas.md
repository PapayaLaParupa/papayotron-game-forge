# Provas de combate e game feel

Toda medição roda muda e em janela pequena (`--windowed --resolution 960x540 --position 20,20`) ou headless. Nunca use o mouse ou o teclado do usuário: o bot escreve as intenções.

| Sonda | O que mede | Passa quando |
|---|---|---|
| Bot de combate (`--sandbox --bot=combat --time=60`) | kills, melhor rank, perfeitos, especiais, erros | 0 `SCRIPT ERROR`; resumo `BOT_SUMMARY` impresso |
| Folha de quadros por golpe (`feel_sheet`) | hit-stop, recuo, vacilo, poeira, flash em sequência | o recuo e o vacilo se leem a olho; captura de perto, não só da câmera longe |
| Deslize do pé (`foot_slide`) | velocidade do pé de apoio no chão × do corpo, por ator e estado; sinal (OK / RÉ / SEM CLIPE) | < 0,15–0,5 m/s no apoio; nenhum RÉ ou SEM CLIPE em locomoção. Relate SEMPRE pelo mesmo método antes e depois, com o número de amostras |
| Direção da arma (`weapon_dir`) | lâmina × frente do herói em 25/50/75% de cada clipe | idle com a lâmina para a frente (dot > 0) |
| Stutter de câmera (`cam_stutter`) | girar a câmera 8 s e contar saltos da lente (2ª diferença), saltos do braço, trocas de modo | saltos da lente ≈ 0 (era 1.400 de 2.100 quadros com a lente filha do SpringArm) |
| Sonda de câmera (`camera_probe`) | fração do herói na tela por modo, par em quadro no lock, lente em malha/corpo | 0 quadros em malha/corpo; par em quadro ≥ 95% no lock |
| Bot da história por trechos (`--bot=story --segment=N`) | segmentos completos, travamentos | todos os segmentos até o fim, 0 erros (rode em paralelo por trechos e com tempo-limite) |
| Vigia de queda (`fall_watch`) e de aliado parado (`park_watch`) | quedas pelo chão, teleportes de aliado | 0 quedas; < 3 teleportes por minuto com o jogador parado |

Cuidados que custaram rodadas:
- Uma captura parada não prova nada de movimento: use folha de quadros.
- O bot pula cenas e se teletransporta: um humano leva bem mais tempo; estime a duração real à parte.
- Confira se o comportamento suspeito é mesmo regressão: faça o A/B com a mudança desligada (flag de linha de comando) antes de culpar uma frente.
