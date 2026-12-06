# Prints de evolução

Conteúdo: quando enviar, pontos fixos (âncoras), como capturar, onde guardar, como entregar, limites.

Objetivo: o usuário acompanha o jogo melhorando vendo **o mesmo lugar** a cada etapa. Vale em Normal, Médio, Alto, Máximo e variantes, para jogos e projetos com visual. Projetos sem visual (texto, CYOA) não usam.

## Quando

Uma **etapa** é cada ciclo concluído: um execution packet integrado, uma volta de "audita → corrige → reavalia", um checkpoint de expansão ou um passe especializado.

- **Round 0:** antes de mexer, capture o estado atual. É o "antes".
- **Fim de cada etapa** em que algo visual mudou: capture e envie. Se a etapa foi só código ou física, sem mudança visível, diga isso em uma linha e pule os prints.
- **Normal:** basta "antes" e "depois", mais as etapas que houver.
- Não espere resposta do usuário para seguir: envie e continue na etapa seguinte, salvo se ele pedir para parar ou o checkpoint exigir uma decisão.

## Pontos fixos (âncoras)

No round 0 escolha de 3 a 5 pontos representativos e mantenha os mesmos até o fim:

1. visão geral (spawn ou menu inicial)
2. área principal de gameplay
3. closeup do personagem ou asset principal
4. combate ou momento de ação, quando existir
5. UI/HUD ou tela relevante

Registre em `evolution/ANCHORS.md`: cena ou mapa, posição, rotação, FOV, resolução, horário e clima, seed, estado do jogador e o comando, script ou atalho que reproduz o enquadramento.

Prefira um modo de captura determinístico (flag `--capture`, comando de debug ou script de teste): câmera travada, seed fixa, hora fixa ou relógio pausado, HUD de debug desligado, mesma resolução (1280x720 ou 1920x1080).

Se uma âncora deixar de existir (mapa refeito, personagem trocado), use o equivalente mais próximo, registre a troca e avise. Pode acrescentar âncoras para conteúdo novo; nunca remova uma sem avisar.

## Captura

- Rode o jogo de verdade. Não monte mockups nem edite imagens para "melhorar" o resultado.
- Salve em `evolution/round-NN/<ancora>.png` (round-00 é o antes).
- Atualize `evolution/LOG.md`: round, o que mudou, nota global se houver, observações.
- Se o driver de captura teletransporta o jogador entre áreas sem avançar o estado do jogo (missão, objetivo, rádio, flags), o revisor independente tende a reportar o comportamento correto como bug (ex.: objetivo defasado dentro de uma área, fala de rádio que não sumiu). Faça o driver passar pelas transições reais de estado **ou** rotule os quadros teletransportados e passe essa nota ao revisor junto com as capturas. Toda evidência entregue a um revisor leva sua proveniência.
- Se não for possível capturar (sem display, crash, build quebrada), diga e não substitua por outra coisa sem avisar.
- Print mostra composição, arte, densidade, UI e acabamento. Não prova gameplay, animação nem game feel; apresente como evidência visual, não como aprovação.

## Entrega ao usuário

Ao fim de cada etapa, uma mensagem curta com: número do round, 1 a 3 linhas do que mudou, nota se houver e os prints. Se a interface permitir exibir imagens, mostre-as; senão, liste os caminhos. Coloque sempre o print anterior da mesma âncora ao lado do novo quando for útil para comparar.

A partir de 3 rounds, gere (só se for barato) `evolution/index.html`, uma página estática local com linha do tempo por âncora, do round 0 ao atual.

## Limites

- Tudo fica em arquivos locais do projeto. Sem commit, push ou publicação sem autorização.
- Mantenha PNGs em tamanho razoável. Se o projeto usa git, avise uma vez que a pasta `evolution/` pode ir para o `.gitignore`, e só altere se o usuário pedir.
- Não relate uma etapa como "evoluiu" sem comparar com o print anterior da mesma âncora.
