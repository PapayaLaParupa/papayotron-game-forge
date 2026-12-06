# Polimento: projeto existente

Trate o estado atual como **Draft 1**. Preserve o projeto, não necessariamente as implementações: sistemas existentes podem ser refatorados, reescritos, simplificados ou aprofundados quando isso gera melhoria significativa. Não reinicie sem necessidade e não aceite uma implementação medíocre só para evitar reescrita.

Pergunta guia: **"o que mais separa este projeto de parecer realmente bom?"** Elimine essa diferença por ordem de impacto. Não busque só mais features: busque mais controle, game feel, coerência, intenção, profundidade, identidade, feedback e polish.

## Fluxo por nível

**Normal:** Sonnet corrige e melhora o que a nota mínima apontar. Avaliação por capturas (≥ 8).

**Médio:** Opus faz uma **auditoria inicial integrada** (todos os critérios relevantes numa só passada) e entrega 3 a 7 problemas de maior impacto como execution packets → Sonnet executa o grande passe, roda e faz self-playtest → Opus faz a **auditoria final** (os problemas principais sumiram? qual o maior sinal de protótipo agora? há problema dominante de custo razoável? gameplay, visual, áudio, UI e conteúdo parecem a mesma experiência?) → se restar pouco, um último packet e Sonnet implementa. Não continue indefinidamente.

**Alto:** Opus audita o estado real (use o trecho mais representativo como vertical slice de auditoria) → Sonnet corrige por prioridade → Opus joga, desafia e reavalia → ciclos até os gates de `quality-gates.md`, seção 12. Animações a cargo de Opus desde o primeiro passe. Escalonamento conforme `levels.md`.

**Máximo:** o mesmo, todo executado por Opus. Máximo+, Máximo++ e Máximo+++ seguem esse fluxo com esforço xhigh, max ou ultracode (`levels.md`).

**Em todos os níveis, em jogos com visual:** capture os pontos fixos no round 0 (antes de mexer) e ao fim de cada ciclo, e envie ao usuário conforme `evolution-shots.md`.

## Ordem de trabalho

1. Inspecione o estado real: rode o jogo, capture telas, leia código e logs.
2. Rode a direção e a target matrix sobre o projeto existente (seção 1).
3. Playability e fantasia primeiro (seções 2 e 3). Se o jogo é desagradável de controlar, nada de polimento cosmético.
4. Interação entre sistemas, game feel e câmera (4 e 5).
5. Mundo, level design, profundidade e inferência de design (6 e 7).
6. Feedback, arte, densidade, UI (8).
7. Playtest, revisão adversarial, capturas e QA técnico (9 a 11).
8. Gate do nível (12).

Cada ciclo: "qual modificação produz o maior aumento de qualidade percebida agora?" Escolha as 3 a 7 maiores. Entregue o jogo integrado e os defeitos verificados que ainda restarem, em vez de só recomendações.

## Polimento Agressivo

Vale quando o usuário pede o grau Agressivo (ver "Grau" no SKILL.md). Tudo acima continua valendo, com estas mudanças. A pergunta guia passa a ser: **"se fizéssemos este jogo de novo, sabendo o que sabemos hoje, o que seria diferente?"** E então mude.

1. **Diagnóstico de fundação, antes de mexer.** Rode o jogo, capture, leia o código. Classifique cada camada (arquitetura do código, controle e física, câmera, core loop, mapas e level design, direção de arte e assets, animação, UI, áudio, performance) em: **sólida** (ajuste fino), **fraca** (reescrever a camada) ou **fundamentalmente quebrada** (reconstruir do zero). Cada classificação precisa de evidência (captura, log, medição, trecho de código). Registre em `design/AGGRESSIVE_POLISH.md`.
2. **Reconstrua quando a fundação não aguenta.** Arquitetura que impede qualidade, controle sem conserto, mapas sem estrutura, estilo visual incoerente: reconstrua a camada do zero, ou o jogo inteiro se várias camadas centrais estiverem quebradas. Manter uma base ruim para "aproveitar o que existe" é a falha aqui, não a reescrita. Regras:
   - Backup completo antes (commit e branch no git, ou cópia em `_pre-rebuild/`). Ele não entra na limpeza de fim de sessão até o usuário aprovar a versão nova.
   - Diga ao usuário em uma linha o que será reconstruído e por quê, e siga (o grau Agressivo já autoriza).
   - Preserve a identidade (conceito, nome, personagens, pilares, história, assets aprovados que estão no padrão), salvo se o usuário disser o contrário.
   - Paridade primeiro: liste tudo que a versão antiga fazia (features, fases, itens, opções) e use como checklist. A versão reconstruída cobre a lista inteira antes de ir além. Nada some sem decisão registrada.
3. **Ajuste finíssimo em tudo, não só no que mais aparece.** A regra das 3 a 7 mudanças por ciclo vira ordem de ataque, não limite. Monte em `design/AGGRESSIVE_POLISH.md` um inventário de **todos** os itens e revise cada um:
   - cada asset (modelo, textura, sprite, animação, efeito, som, música) contra o moodboard, refeito se abaixo do padrão;
   - cada mapa ou fase (fluxo, ritmo, leitura, densidade, landmarks, segredos, colisões, pontos de travamento);
   - cada mecânica (números, curvas, timings, feedback, casos extremos, interação com as outras);
   - UI e menus, câmera, áudio, performance, save, textos.
4. **Parada.** Os gates do nível pedido, mais: inventário 100% revisado (nenhum item sem marca), checklist de paridade completo, antes e depois nos pontos fixos para cada camada reconstruída, e o revisor confirmando que nenhuma camada continua "fraca" ou "quebrada".

No Master e no Studio, Fable faz o diagnóstico de fundação e decide o que reconstruir; no Studio, cada camada reconstruída vira uma frente, com checkpoint de integração e de paridade depois de cada leva.

## Regressões

Antes e depois de grandes passes, compare comportamento e performance. Não aceite polish que quebre o que funcionava. Preserve assets aprovados que ainda funcionam e registre substituições sem destruir trabalho útil.
