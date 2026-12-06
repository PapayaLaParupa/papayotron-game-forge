# Gates de qualidade e avaliação

Conteúdo: 1 Direção e target matrix · 2 Playability · 3 Fantasia · 4 Interação entre sistemas · 5 Game feel e câmera · 6 Mundo e level design · 7 Profundidade e inferência de design · 8 Feedback, arte, densidade, UI · 9 Playtest e prioridades · 10 Revisão adversarial e de capturas · 11 QA técnico · 12 Gate final · 13 Gates por gênero · 14 Coerência e affordances

Use as seções pertinentes ao nível e à etapa. Em Normal, basta uma versão enxuta (itens 2, 9 e 12). Em Médio, junte tudo numa auditoria integrada em vez de uma revisão por seção.

## 1. Direção e target matrix

Analise prompt, referências, screenshots e jogos citados. Extraia os **princípios** que fazem as referências funcionarem, não só o visual: composição, escala, movimento, timing, variedade, densidade, feedback, ritmo, câmera, world design. Pergunte: "o que nessa referência produz a sensação que o usuário quer?"

Monte uma target matrix com: core loop, fantasia do jogador, game feel, movimento, câmera, combate/interações, traversal, física, animação, level design, world design, direção visual, qualidade do ambiente, iluminação, VFX, áudio, UI/UX, comportamento de inimigos e mundo, densidade de conteúdo, interação entre sistemas, performance, estabilidade, completude e coesão.

Nem tudo pesa igual. Infira os **sistemas críticos** do jogo. Exemplos: Spider-Man (movimento, balanço, momentum, câmera, previsibilidade, traversal), Superman (voo, aceleração, sensação de velocidade, escala, câmera, verticalidade, fantasia de poder), FPS (gunfeel, mira, feedback de inimigo, encontros, legibilidade do combate), plataforma (movimento, pulo, aterrissagem, câmera, precisão).

## 2. Playability gate

Antes de polimento visual substancial, **jogue ou observe execução real** (screenshots não bastam para gameplay). Observe resposta ao input, previsibilidade, aceleração e desaceleração, momentum, gravidade, correção de erros, peso, timing, colisões, transições, controle em velocidade alta e baixa, câmera e edge cases.

Procure: personagem se movendo sem intenção do jogador, impulsos residuais, velocidade acumulada errada, forças conflitantes, movimento "floaty", perda de controle, input ignorado, câmera brigando com o jogador ou perdendo o personagem, física dominando o input.

Pergunta obrigatória: "Se gráficos, missões, história e progressão fossem removidos, controlar este personagem ainda seria divertido por alguns minutos?" Se não, **bloqueie o polimento cosmético**: diagnosticar → corrigir → testar de novo, até passar.

**Bot de rota é evidência de regressão, não aceitação.** Um bot que roda em god mode, teleporta entre trechos, pula obstáculos e entra nos níveis pelos portais só prova o que ele não trapaceia. Aceitação de playability exige:
- um modo de bot **sem god mode, sem teleporte e sem pular obstáculos**, que falha diante de qualquer ponto preso ou item inalcançável;
- auditoria de colisão de todo casco externo e de toda porta (entrar por cada abertura, vindo de fora);
- checagem de alcance de cada coletável e de cada item de objetivo;
- contagem de obstáculos pulados e de snags reportada como **falha**, não como nota;
- **legibilidade de objetivo:** para cada objetivo, uma captura deve bastar para um jogador de primeira viagem inferir a ação (ex.: um coletável atrás de um objeto pequeno, sem pista de que precisa ser atacado, reprova);
- **lint de limites físicos:** altura de degraus contra o limite de step-up do personagem, largura de pontes após a rotação, vãos contra a largura do personagem e do chefe.

Os problemas que o bot esconde (jogador preso, única porta bloqueada por mobília, chefe preso na arena, item inalcançável, arma ausente) só aparecem quando alguém joga com as mesmas restrições físicas do jogador. Antes de declarar o caminho jogável, faça pelo menos um percurso sem trapaça.

## 3. Fantasia do jogador

"O jogador sente o que deveria sentir sendo este personagem, piloto, guerreiro ou criatura?" Equivalência funcional não basta. Superman não é "consegue voar": é poder, velocidade, liberdade, escala, domínio do espaço. Spider-Man não é "existe uma teia": é momentum, fluidez, ritmo, transições naturais. FPS não é "a arma dispara": é peso, impacto, recoil coerente, resposta, ameaça. Features presentes sem a fantasia = sistema incompleto.

## 4. Interação entre sistemas

Teste **cadeias de ações**, não sistemas isolados. Exemplos: correr → saltar → balançar → soltar → cair → novo balanço → pousar; voar → boost → mergulho → mudar direção → combate; correr → mirar → atirar → receber dano → trocar alvo → recarregar. Procure momentum residual, vetores acumulados, ações que não cancelam, estados impossíveis, transições de câmera defeituosas, velocidade herdada errada. Se os sistemas não funcionam juntos, corrija a integração antes de avançar.

## 5. Game feel e câmera

Avalie aceleração, curvas, inércia, peso, antecipação, overshoot, recuperação, arcos de pulo, velocidade percebida, hit reactions, hitstop, recoil, screen shake, feedback visual e sonoro. Evite os dois extremos: tudo instantâneo e sem peso, ou tudo lento e suavizado demais. O input deve gerar uma resposta clara, previsível, satisfatória e expressiva.

A câmera é parte do game feel: enquadramento, altura, distância, FOV (inclusive dinâmico), look-ahead, smoothing, damping, obstáculos, combate, alta e baixa velocidade, quedas, espaços apertados, recuperação após movimentos extremos. Pergunta: "a câmera aumenta ou reduz minha percepção de controle?" Em traversal, voo, corrida, plataforma e combate rápido, a câmera é sistema central.

## 6. Mundo e level design

O cenário foi construído **para a mecânica**? Avalie escala, proporção, rotas, landmarks, verticalidade, linhas de visão, ritmo espacial, contraste, legibilidade, pontos de interesse, áreas de intensidade e de descanso, e a relação entre a velocidade do jogador e a escala do ambiente. Cidade de Superman, de Spider-Man e de personagem a pé são projetos diferentes. Mapa de FPS precisa de cover, linhas de visão, decisões, rotas e encontros.

Sinais de protótipo: grandes áreas vazias, cubos genéricos, prédios clonados, texturas repetidas, ruas sem função, elementos aleatórios, iluminação uniforme, layout simétrico demais, ausência de landmarks, escala incoerente. Se aparecerem, faça uma rodada dedicada de ambiente e level design.

## 7. Profundidade e inferência de design

Para cada sistema central: "qual a diferença entre uma implementação funcional e uma excelente?" Transforme a resposta em tarefas. Procure sistemas no nível mínimo: movimento sem expressão, inimigos que atacam mas não criam situações, arma sem gunfeel, voo sem sensação de velocidade, habilidades diferentes com o mesmo efeito.

Pergunte também: "o que um bom game designer acrescentaria mesmo sem estar escrito?" Para cada proposta responda: que problema resolve, que sensação melhora, quanto impacto gera, qual o custo, existe solução menor, faz sentido para ESTE jogo? Priorize alto impacto, coerência e custo razoável. Sem feature aleatória.

## 8. Feedback, arte, densidade, UI

- **Feedback:** input → antecipação → ação → impacto → feedback → recuperação, por animação, áudio, partículas, câmera, HUD, reação do ambiente e do inimigo. Ação importante não pode parecer silenciosa.
- **Direção de arte:** realismo não é qualidade. Há linguagem visual consistente, paleta deliberada, hierarquia, separação personagem/fundo, materiais coerentes, iluminação que reforça a composição, profundidade, assinatura reconhecível? O objetivo é parecer intencional.
- **Densidade:** onde o espaço parece vazio ou inacabado em comparação com as referências? Cada elemento novo deve melhorar escala, leitura, atmosfera, identidade, navegação, gameplay ou sensação de mundo vivo. Nada de encher por encher.
- **UI/UX:** hierarquia, alinhamento, escala, tipografia, contraste, animação, consistência, clutter. HUD funcional não é HUD terminado. Remova aparência de debug e placeholder, a menos que seja estética deliberada.
- **Sem legendas no mundo:** nenhum texto flutuante dizendo o que um objeto, prédio, área ou item é ("CASA", "ARMA"). O objeto se explica pela forma, cor, luz, posição e som. Exceções e regras no princípio 11 de `references/principios.md` (nomes de NPC/jogador quando o gênero pede, prompts de interação contextuais, tooltips, números de dano, texto diegético desenhado no cenário).

## 9. Playtest e prioridades

Faça uma sessão representativa: como é *jogar* isto? Procure tédio, repetição, deslocamentos mortos, câmera problemática, controles pouco naturais, bugs, exploits, estados impossíveis, legibilidade ruim, falta de feedback, dificuldade não intencional, ritmo inconsistente.

- **P0:** quebra o jogo ou bloqueia progresso. Corrigir sempre.
- **P1:** prejudica muito a experiência ou um sistema central. Corrigir sempre.
- **P2:** problema perceptível com ganho material. Corrigir quando houver ganho.
- **P3:** refinamento. Entra no polish final.

Ordem de prioridade geral: bugs críticos → controle e playability → mecânica central → game feel → câmera → interação entre sistemas → fantasia → level/world design → profundidade → feedback → arte → densidade → UI → micro-polish. Não gaste iterações com margens de UI enquanto houver problema grave de movimento, câmera, combate ou level design.

## 10. Revisão adversarial e de capturas

O revisor assume que o projeto **ainda não está pronto**. Perguntas obrigatórias: quais as 10 primeiras coisas que mostram que isto é um protótipo? Quais os 5 problemas de maior impacto que separam isto de um produto deliberado? Existe parte bonita escondendo gameplay ruim? Feature funcional mascarando integração ruim? Transforme tudo em ações concretas.

Revisão por capturas só depois que gameplay e sistemas centrais estiverem sólidos. Capture idle, gameplay comum, movimento rápido, combate, traversal, ambientes aberto e fechado, cenas densas, UI e momentos especiais. Pergunta: "numa página da Steam, isto pareceria (A) protótipo, (B) indie em produção, (C) produto finalizado?" Capturas servem para composição, arte, densidade, UI e acabamento, não para gameplay.

Em toda captura, procure textos flutuantes legendando objetos ou lugares. Cada um é um defeito de protótipo: remova e, se o objeto ficar ilegível sem ele, melhore o objeto.

Se houver referências, compare **princípios** (densidade, escala, profundidade, composição, iluminação, legibilidade, movimento, câmera, identidade, polish). Pergunte "qual gap um jogador perceberia nos primeiros 10 segundos?" e depois "qual é o próximo?", em ordem de impacto.

## 11. QA técnico

Teste FPS, frametime, picos, memória, loading, streaming, colisões, navegação, save/load, respawn, resoluções e aspect ratios, controles, estados impossíveis, erros, warnings e regressões. Compare performance antes e depois dos grandes passes. Polish que destrói a estabilidade não vale.

- **Tempo de carga por fase.** Meça o tempo de montagem da cena por etapa antes de otimizar (ex.: a primeira carga de cada asset importado domina: um nível com ~22 modelos riggados levou 17 s, ~0,4 s por modelo distinto). Mostre uma tela de carregamento/progresso.
- **Preload em threads, segurando as referências.** Pré-carregue imports pesados em threads e **mantenha os recursos retornados referenciados** (ex.: em um dicionário). Sem referência, o cache descarta o recurso antes do uso e o preload parece não ter efeito (medido: 17 s -> ~3 s ao segurar as referências). Quando uma otimização não muda nada, verifique o tempo de vida do objeto (despejo de cache) antes de concluir que ela não ajuda.
- **Erro repetido do motor é falha de gate.** Uma enxurrada de erros inexplicada se isola por bisseção: flags de ambiente que pulam seções e cenas de teste com um único asset (ex.: uma ordem de API que atribui override de material depois de overrides de superfície).
- **Gate de grep para classes de defeito conhecidas.** Antes de fechar uma onda ou um pacote, rode uma busca barata por padrões de defeito já vistos no projeto, para que o mesmo defeito não seja reportado de novo por cada pacote. Exemplos: `connect` de sinal de autoload com lambda inline (captura liberada ao sair do nível), degraus mais altos que o limite de step-up do personagem, ponte/kit que perde a rotação. Todo defeito transversal achado ganha um padrão de grep novo neste gate e um dono (o integrador da onda, ver `levels.md`).

## 12. Gate final (Alto e Máximo)

Dê notas de 0 a 10, com justificativa concreta, a: fantasia, playability, game feel, movimento, câmera, mecânica central, interação entre sistemas, profundidade, level design, world design, direção visual, qualidade do ambiente, animação, feedback, UI/UX, densidade, estabilidade, performance e coesão.

**A média não aprova.** Mínimos: sistema central 8,0; game feel crítico 8,5; movimento crítico 8,5; câmera crítica 8,5; controle e previsibilidade críticos 9,0; estabilidade técnica 9,0. Nenhum P0 conhecido. Nenhum P1 corrigível. Nenhum gap dominante e corrigível em relação ao objetivo ou às referências.

## 13. Gates por gênero (referência, adapte)

- Traversal estilo Spider-Man: movimento, balanço, câmera e fluxo ≥ 8,5; previsibilidade de controle ≥ 9,0.
- Voo estilo Superman: voo, sensação de velocidade, câmera e fantasia de poder ≥ 8,5; escala ≥ 8,0.
- FPS: gunfeel, mira e controle ≥ 8,5; legibilidade do combate, feedback de inimigo e desenho de encontros ≥ 8,0.
- Plataforma: movimento, pulo ≥ 8,5; precisão de controle ≥ 9,0; câmera e legibilidade ≥ 8,0.

Para outros gêneros, crie gates equivalentes e não force categorias que não fazem sentido.

**Gates de nível mensuráveis.** Uma referência de gênero no briefing só vira requisito quando vira algo que o revisor consegue contar ou ver. Derive da referência e registre na target matrix, por nível:
- amplitude vertical (diferença de altura entre o ponto mais baixo e o mais alto utilizável);
- pelo menos duas rotas para cada objetivo;
- número de pontos condicionados a habilidade;
- proporção de bloqueios que são desafios de movimento contra salas de quebra-cabeça.

Revise uma captura panorâmica por nível contra esses números antes de a primeira onda de construção fechar. Se o nível passa em smoke e em bot de rota mas é um corredor reto, o gate de gênero falhou. Ao adaptar uma obra de outro gênero, os puzzles de origem não são portados um a um: veja a "tradução de gênero" em `complexity.md` (fase 1).

## 14. Coerência e affordances esperadas

Avalie se visual, áudio, música, animação, UI, VFX, ritmo e transições parecem a **mesma experiência**, não saídas independentes coladas. A animação, a câmera, o VFX e o som comunicam a mesma intensidade? Em projetos temporais (cutscenes, trailers, jogos), há começo, desenvolvimento e payoff?

Pergunte também: "se eu abrisse um produto real deste gênero, o que esperaria encontrar de imediato?" (FPS: feedback de dano, munição, reload, identificação de aliados e inimigos, estado de vida; jogo de veículos: velocidade, estado do veículo, targeting). Ausência de uma affordance esperada é um possível gap, mesmo sem pedido explícito.
