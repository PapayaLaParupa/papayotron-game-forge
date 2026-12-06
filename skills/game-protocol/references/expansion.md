# Expansão

Expansão responde: "o que deveria existir neste projeto que ainda não existe?" Não é polimento (melhorar o que existe) nem só "adicionar mais conteúdo". O prompt original é a **fundação, não o limite**. Pergunte o que o usuário provavelmente *espera receber*, e depois o que um ótimo game designer acrescentaria para levar a ideia bem além do pedido literal.

Objetivo: transformar "uma boa demo" em "uma experiência mais ampla, profunda, conectada e surpreendente". Se o resultado for "a mesma demo, só que mais bonita", a expansão falhou.

## Três dimensões

- **Horizontal:** mais coisas para fazer (regiões, capítulos, missões, inimigos, bosses, armas, habilidades, personagens, biomas, modos, atividades).
- **Vertical:** mais profundidade no que existe (combate → builds, sinergias, counters, inimigos especializados; exploração → segredos, atalhos, upgrades; loot → raridade, trade-offs).
- **Conectiva:** sistemas que alimentam outros (exploração → dungeon → miniboss → item → habilidade → nova região → boss → equipamento que muda o combate). Prefira poucos sistemas que se combinam a muitos independentes. Uma feature importante deve tocar o core loop e pelo menos outro sistema.

## Oportunidades a avaliar (escolha só as que servem ao projeto)

Cutscenes, introduções e payoffs; novos mapas, áreas, biomas, interiores, fases e capítulos; novas mecânicas, habilidades, modos e interações entre sistemas; menus e telas **com função real** (inventário, progressão, seleção, mapa, diário); personagens jogáveis, NPCs, companheiros, inimigos e bosses; missões, diálogos, eventos, desafios e segredos que conectem o conteúdo. Uma tela sem função, um cenário decorativo ou só um modelo novo não contam como expansão concluída. Use as ferramentas de assets para produzir o material de fato (ver `assets-3d.md`).

## Passos

1. **Expansion audit.** Qual o teto atual da experiência? Quanto tempo até o jogador "ver tudo"? O que começa a repetir? Onde faltam progressão, descoberta, surpresa? Existe mecânica boa sem conteúdo para explorá-la? Há começo, desenvolvimento e clímax?
2. **Player promise.** O que o jogo promete? ("Ser Spider-Man numa cidade" implica mais que balanço + prédios.) Expansão entrega a promessa, não só as palavras do prompt.
3. **Experience map.** Início, desenvolvimento, midgame, clímax e pós-clímax/replay, quando fizer sentido ao gênero.
4. **Blueprint.** Core promise, estado atual, teto atual, camadas que faltam, 3 a 7 pilares de expansão (objetivo, impacto, sistemas, novas experiências, dependências, custo, prioridade), conexões entre sistemas, wow moments, estado final desejado.
5. **Recombinação sistêmica antes de sistema novo.** Voo + combate + cidade = interceptações aéreas; traversal + cronômetro = corridas; loot + boss + build = recompensa que muda o estilo de jogo.
6. **Variedade** (ritmo, objetivo, ambiente, inimigos, escala) sem sair da identidade do jogo, e **wow moments** coerentes, jogáveis e ligados a sistemas existentes.
7. **Progressão que altera possibilidades**, não só números subindo.
8. **Ecossistemas:** um inimigo novo traz comportamento, habitat, fraqueza, papel tático, drop, encontro. Um bioma novo traz arquitetura, inimigos, traversal, hazards, música, loot, landmarks, boss.
9. **Coesão:** mais conteúdo sem parecer vários projetos colados.

Filtro para cada feature: que fantasia melhora, que loop enriquece, que possibilidade cria, produz variedade real ou só quantidade, o jogador percebe, gera conteúdo reutilizável, cria decisões, produz momento memorável? Sem resposta convincente, perde prioridade. Isso não é feature creep.

## Fluxo por nível

**Normal:** Sonnet expande o que o pedido e o bom senso indicam, com avaliação mínima por capturas.

**Médio:** Opus faz audit, promise, map, blueprint e priorização → Sonnet executa grandes **expansion packets** (ex.: "mundo": região + landmarks + ecossistema + desafio + atividade + segredos + boss + conexão com progressão; "progressão": upgrades + unlocks + ritmo + integração com exploração e combate) e testa → Opus faz um checkpoint ("o jogo ficou maior ou só mais cheio? há mais gameplay ou só mais assets? as features estão conectadas?") → packets de correção → auditoria final. Evite ciclos pequenos.

**Alto:** Opus atua como diretor criativo, de sistemas e de conteúdo, e participa com frequência. Inclui um **ambition pass** ("qual seria a versão muito mais ambiciosa desta ideia e que parte dela dá para construir agora?"), um **beyond-the-prompt pass** (o que o usuário espera sem saber pedir, e o que nem pensou em pedir), um **orçamento de surpresa** (segredos, mecânicas inesperadas, bosses secretos que nascem da identidade do projeto, não de aleatoriedade), estrutura de campanha quando o jogo for só uma demo livre, e reatividade do mundo quando couber. O roadmap pode mudar durante a execução (construir → jogar → descobrir possibilidade → avaliar → expandir → integrar). Checkpoints de qualidade aplicam o escalonamento de `levels.md` aos gaps que bloqueiam a qualidade necessária.

**Máximo:** o mesmo, todo executado por Opus. Máximo+, Máximo++ e Máximo+++ seguem esse fluxo com esforço xhigh, max ou ultracode (`levels.md`).

**Em todos os níveis, em jogos com visual:** a cada checkpoint de expansão, envie ao usuário prints dos pontos fixos e das áreas novas, conforme `evolution-shots.md`.

## Não polir demais durante a expansão

Se uma feature está funcional, compreensível e estável o bastante, ela pode avançar. O polimento profundo vem depois, com Polimento Médio ou Alto. Mas o conteúdo novo precisa de qualidade mínima: jogável, testável, comunicar a intenção, integrar-se e não quebrar sistemas existentes. Não deixe detalhes adiáveis paralisarem a expansão.

## Expansão Agressiva

Vale quando o usuário pede o grau Agressivo (ver "Grau" no SKILL.md). Tudo acima continua valendo, com estas mudanças. O objetivo deixa de ser "mais profundo e conectado" e passa a ser **mais jogo: horas novas de duração, em todas as direções**. Mecânicas e eventos novos jogados no mapa antigo não contam como expansão.

1. **Medir antes.** Jogue ou estime quanto dura hoje uma partida completa (e com 100%, se houver), quantas fases, capítulos, regiões e chefes existem. Registre em `design/EXPANSION_PLAN.md` com a **meta**: no mínimo uma fase ou capítulo novo completo para cada 3 ou 4 existentes (4 fases viram 5 ou 6), e a duração nova estimada, em horas sempre que o tamanho do jogo permitir. A meta é escrita antes de construir e conferida no fim.
2. **Direção.** Se o usuário disse para onde expandir, siga. Se não disse, **asas soltas à imaginação**: decida sem perguntar e registre o porquê. Vale ousar (novo ato da história, novo mundo, personagem jogável, segunda campanha, pós-jogo, chefes secretos, modo novo), desde que nasça da identidade e dos pilares do jogo, não de aleatoriedade.
3. **Todas as direções que o gênero comporta:**
   - horizontal: fases, capítulos, regiões, biomas, chefes, inimigos;
   - vertical: progressão, upgrades, builds, segredos;
   - narrativa: cutscenes, arco novo, final estendido ou novo;
   - replay: modos, desafios, pós-jogo, colecionáveis, dificuldade extra;
   - conectiva: o novo conversa com o antigo (atalhos, retorno a áreas antigas com habilidades novas).
4. **Conteúdo completo.** Cada fase ou capítulo novo tem layout próprio (não cópia com outras cores), ambiente e arte próprios ou variação forte, inimigos e obstáculos com papel, música e áudio, começo, desenvolvimento e clímax ou chefe, integração à progressão e ao save, e o mesmo acabamento das fases existentes. Placeholder, área vazia ou fase recolorida não contam para a meta.
5. **Mecânica nova serve ao conteúdo novo.** Cada mecânica criada é ensinada, explorada e cobrada nas fases novas. Mecânica sem fase que a use não conta.
6. **Parada.** Meta de conteúdo e duração atingida e medida; cada unidade nova jogada do começo ao fim (playtest real, não captura); coesão com o jogo original. Reprovação automática: "só entraram mecânicas e eventos no conteúdo antigo" ou "as fases novas são curtas e vazias perto das antigas". A seção "Não polir demais durante a expansão" continua valendo, mas o acabamento mínimo é o das fases existentes.

No Master e no Studio, Fable define a meta e imagina as direções; no Studio, cada fase, capítulo ou região nova vira uma frente.

## Parada

(Grau Normal. Para o grau Agressivo, vale a parada da seção "Expansão Agressiva".)

**Médio:** pilares implementados, ganho substancial de conteúdo ou profundidade, sistemas principais conectados, novas mecânicas e áreas com função clara, sem gap estrutural óbvio de baixo custo. **Alto e Máximo:** a promessa principal foi explorada de forma significativa, os grandes sistemas têm conteúdo suficiente, há variedade e progressão ligando a experiência, existe começo → desenvolvimento → payoff quando couber, e novas expansões dariam retorno menor que polimento. Nesse ponto, recomende mudar de Expansão para Polimento.
