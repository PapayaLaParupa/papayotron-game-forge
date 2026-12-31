# Combate, controle, câmera

## Comece pelo verbo

Descreva a intenção de cada verbo: andar explora, correr compromete controle ou stamina, desviar troca posição/risco, atacar cria compromisso e ameaça, defender negocia timing, mirar ganha precisão com custo. Para outro gênero, adapte o conjunto; simulação não deve impor mecânicas de soulslike a puzzle, plataforma ou horror. Faça matriz de input permitido/arma/estado: início, retorno, cancelar, buffer, rejeitar, morrer, reiniciar. Teste toque, retenção, soltar, toque duplo, direção oposta, inputs simultâneos e mudança de câmera.

### Movimento e câmera

- Use magnitude analógica, base horizontal da câmera (normalize e trate vertical), aceleração/desaceleração distintas do deslocamento, giro proporcional a intenção. Meça tempo até velocidade-alvo, freio e distância, deslocamento real por ciclo, erro de apoio do pé. Respeite escala física do personagem. Não alise input até ficar lerdo. Física resolve chão, declive, degrau, paredes e obstáculos; compare velocidade pedida vs real, NPC também.
- Faça ciclo parada→andar→correr→frear→girar; compare pés e direção de movimento vistos lateralmente. Strafe e recuo exigem poses próprias ou solução locomotora coerente, não forward-walk com slide.
- Câmera tem um dono: estados exploração, mirar, travar alvo, cutscene, morte e retorno. Colisão por volume, transição sem teleporte ou entrar na cabeça; em corredor pequeno, preserve leitura da personagem e ameaça. Teste zoom e lock em alvo alto/baixo, perto/longe, parede, canto, multidão, escada. Projete cabeça, mão, item, alvo e pontos relevantes na câmera; projeção dentro da tela não testa oclusão. Capture também a câmera real.
- FPS: separe câmera/arma visual (bob, sway, recoil, FOV) da mira/colisão e intenção. Tiro virtual e interação não devem herdar uma oscilação visual acidental; alinhe boca/traço/efeitos na configuração real de FOV/camadas. Ofereça redução de movimento, ajuste de sensibilidade, tremor e brilho conforme projeto.

## Partitura e janela de ação

Para cada ação em tabela: identificador, intenção, duração alvo, clip/fonte, preparação, ativa, recuperação, cancelamentos, deslocamento, marcadores, alvo, consequência, som, FX, condições de interrupção, casos negativos. Exemplo de golpe de teste (não regra universal):

| Fase | Pose e regra |
|---|---|
| input | resposta visível já, buffer apenas se janela permitir |
| preparação | peso desloca, ombro/cotovelo/punho levam o item; ameaça clara |
| aceleração | curva slow→fast; rastro só onde a velocidade exige |
| ativo/contato | trajetória real intercepta volume válido; registra uma vez por alvo |
| impacto | pausa local e resistência segundo alvo/material, reação direcional |
| recuperação | arco segue e desacelera, retorna do pose atual; próximo golpe não reseta em idle |

Use os tempos reais do clip, reparametrize pela tabela de fases e notifique por cruzamento de marcador. Não dependa de frame count de render; amostre o movimento entre ticks anteriores e atuais para evitar atravessar alvos em virtual combat. Contato pode usar volumes de tolerância calibrados para o jogo, mas coloque feedback no ponto plausível, não no centro de cápsula/25 cm no ar. Teste direção de impacto, ausência de hit fora da janela, alvo destruído, multi-hit intencional vs duplicado, contato com parede, parry e grupo. Hitstop congela pose e progressão do atacante/alvo relevantes, inclui filho/trailevento realmente ligado, não congela input/relógio global indiscriminadamente. Miss não simula hit; bloqueio distingue força, som e reação; materiais diferentes produzem sensação diferente.

### Exemplo causal
O dano e os testes passam, mas a reação aparece ~250 ms depois e o corte para antes de a arma chegar. A correção é uma trajetória única para visual e colisão, reação no mesmo contato lógico, aceleração de arco intencional, pausa local e saída contínua. Compare o perfil temporal, não só a duração; os valores dependem do gênero e do golpe.

## Adversários, boss e pressão

- Planeje estados observável→antecipação→ameaça ativa→abertura→recuperação; cada ataque tem silhouette, distância/ângulo, telegraph e contra-jogada claros no tempo disponível. Área, linha, anel ou trajetória usam a mesma fase da animação; desenhe aviso antes do risco, não depois. Evite dano vindo de fora do enquadramento sem aviso adequado.
- Faça adversário reagir na direção e ponto coerentes; ataques, miss, stagger, morte e interrupção têm retorno distinto. Não esconda falhas com HP exagerada ou dano imperceptível.
- Teste inimigo recuperando, aproximando, atacando, reposicionando e escapando de obstáculo, não apenas vivo. Limitar cinco atacantes não prova que algum ataca: observe pressão real, intervalos sem ação, concorrência e caminhos de fuga. Bot invulnerável ou IA desativada não prova equilíbrio.
- Para chefes, filmar todos os padrões, mostrar aviso/contato/punição, estados de transição, ataque interrompido, morte durante ação, cleanup. Teste distância e ângulo extremos e vias de fuga viáveis. Ataque difícil não é ataque ilegível.
- Ajuste dificuldade por estratégia e habilidade, com seeds, controles e latência declarados. Medir fracassos e causa por encontro, não apenas taxa final. A diferença entre estratégias não pode ser atribuída a uma única alteração visual.
