# Níveis Master, Master+ e Studio

Leia só quando um eixo estiver em Master, Master+ ou Studio. Estas regras prevalecem sobre qualquer outra referência para esses níveis.

## Master e Studio em cada eixo

`references/complexity.md`, `polish.md` e `expansion.md` descrevem os fluxos de Normal a Máximo+++. Para Master, Master+ e Studio, use o fluxo de **Alto** do eixo, com os papéis da tabela acima e estes acréscimos (no Master+, as frentes do Fable da seção "Nível Master+" abaixo entram na etapa de execução):

- **Complexidade (projeto novo):** moodboard e pesquisa → discussão criativa Fable × Opus → `MASTER_BRIEF.md` (pilares, identidade, arquitetura, metas) → Opus constrói a vertical slice (Studio: uma frente por sistema, em paralelo) → Fable avalia com evidência real → passes especializados dirigidos por Fable → revisão final do Fable.
- **Polimento (jogo existente):** Opus roda e captura o estado atual → Fable diagnostica contra o brief e o moodboard (se não houver brief, Fable cria um a partir do jogo real; no grau Agressivo, Fable faz o diagnóstico de fundação e decide o que reconstruir) → discussão → packets de maior impacto → Opus executa (Studio: frentes de polimento, com checkpoint de integração depois de cada leva para pegar regressões) → revisão final.
- **Expansão (conteúdo novo):** Fable desenha o que deveria existir a partir dos pilares (no grau Agressivo, Fable define a meta de horas e imagina as direções livremente, conforme "Expansão Agressiva") (capítulo, bioma, ecossistema, mecânica nova que conversa com as anteriores) → discussão → Opus executa (Studio: cada parte do capítulo vira uma frente) → Fable corta o que não serve aos pilares → a revisão confere se o novo parece o mesmo jogo.

Onde cada um rende: o Studio vale mais em Expansão e em Complexidade de projetos grandes. Para polimento de algo pequeno, sugira o Master em uma frase, mas siga o nível que o usuário pediu.

Regras de ativação:
- Só suba de nível quando o usuário escrever explicitamente (ex.: "Polimento: Alto", "Complexidade: Master", "Expansão: Studio"). Nunca suba por conta própria nem trate como preferência permanente.
- O nível (e o grau) vale só para o eixo, a etapa e o projeto em que foi pedido. Pode combinar: construir em Médio e polir em Alto, sem reiniciar o projeto.
- Se uma etapa tiver dois eixos em níveis diferentes, o mais alto prevalece naquela etapa.

Para os detalhes de Normal a Máximo+++ (cadência de revisão, escalonamento, regra de parada), leia `references/levels.md` (os apelidos entre parênteses nos títulos de lá estão aposentados; ignore). O Legendary usa as regras do Máximo desse arquivo (e os fluxos de Máximo de `complexity.md`, `polish.md` e `expansion.md`), trocando Opus por Fable 5.2 e o esforço pelo do grau. Esse arquivo **não** descreve o Master nem o Studio: para eles valem a tabela acima e as seções "Nível Master" e "Nível Studio", que prevalecem sobre qualquer referência.

## Nível Master (Fable 5.2 + Opus 5.5)

Objetivo: a mesma estrutura do **Alto**, com os papéis promovidos. **Fable 5.2 planeja, dirige, revisa e pontua; Opus 5.5 executa.** Fable é o agente criativo e o arquiteto do projeto e nunca põe a mão no jogo. Sonnet não entra na execução. Qualidade e identidade criativa pesam mais que economia.

### Como montar

- **Claude Code (recomendado):** a sessão principal fica em **Opus** e executa. Fable roda como subagente com modelo `fable` (use um subagente `fable-architect` se existir; senão, a ferramenta Agent com `model: fable`). Instrua o Fable, em toda chamada, a só ler, avaliar e escrever documentos de direção, nunca editar o projeto. Continue o **mesmo** agente Fable com SendMessage ao longo do projeto, para ele manter o contexto criativo.
- **Sem subagentes** (chat comum ou ambiente sem a ferramenta Agent): não dá para ter os dois modelos conversando de verdade. Diga uma vez: "O Master pede Fable e Opus em paralelo, o que só funciona com subagentes (Claude Code). Prefere seguir em Máximo aqui ou abrir no Claude Code?" Nunca simule a discussão fazendo um modelo só escrever as duas falas.
- **Fable indisponível** (plano, acesso ou erro): avise em uma linha e pergunte se segue em Máximo. Não substitua Fable por Opus em silêncio.
- **Custo:** Fable é do tier Mythos e o mais caro. Antes de começar, avise em uma linha que o Master consome bem mais do plano. Use Fable para pensar, decidir e julgar; nunca para trabalho mecânico.

### 1. Discussão criativa interna (antes da execução)

Antes da discussão, o Opus coleta as imagens do moodboard e a pesquisa; o Fable faz a curadoria (escolhe, descarta, escreve as regras visuais do `REFS.md`). Depois, Fable e Opus discutem os aspectos criativos do que vai ser feito:

1. **Fable abre** com a proposta: fantasia do jogador, pilares (3 a 5), identidade visual e sonora (amarrada ao moodboard), momentos-assinatura, core loop, referências, arquitetura do projeto, o que cortar e os riscos. Em Polimento e Expansão, Fable parte do estado real do jogo (Opus roda e captura antes) e diz o que trai ou falta à identidade atual.
2. **Opus responde** como executor: o que é viável e quanto custa, riscos técnicos, contrapropostas e ideias próprias. Opus discorda quando tiver motivo; o valor da discussão está nisso. Se ele só concordar, Fable pede a objeção mais forte antes de decidir.
3. **Fable réplica e decide.** 2 ou 3 rodadas no total. Decisões criativas e de arquitetura são de Fable; viabilidade técnica é de Opus. Impasse real que mude o jogo vai para o usuário, em uma pergunta.
4. **Saída:** Fable consolida em `design/MASTER_BRIEF.md`: pilares, direção criativa, decisões tomadas (com o porquê), ideias descartadas, arquitetura, metas de qualidade por sistema crítico e os primeiros execution packets.
5. **Mostre ao usuário** um resumo curto do brief (pilares, 3 a 5 decisões principais, primeiros packets) junto com a montagem do moodboard, e siga. Se ele estiver presente e algo for irreversível ou caro, espere o ok.

### 2. Execução

Ciclo: Fable dirige → Opus constrói a vertical slice e se autorrevisa → Fable avalia o resultado com evidência → Opus corrige as falhas apontadas → Fable aprova. Fable entra no meio só quando o rumo pode estar errado.

- Fable entrega o trabalho em **execution packets** (problema, causa, impacto, resultado desejado, instrução, critério de aprovação), focados nas 3 a 7 mudanças de maior impacto.
- Opus executa tudo: pesquisa, coleta de referências, código, assets, sons (`references/sons.md`), Blender, animações, testes, capturas, pranchas de comparação, correções. Faz autorrevisão (implementar → rodar → observar → comparar com o moodboard → corrigir) antes de devolver a Fable.
- Opus pode propor mudanças de direção durante a execução, mas não muda pilar nem arquitetura sem passar por Fable.
- Quando Fable avalia (mudança de rumo e revisão final), recebe evidência real: capturas dos pontos fixos, pranchas lado a lado com o moodboard, logs, resultado dos testes headless e o que mudou. Nada de aprovar por descrição.
- Mantenha o brief vivo: decisão nova de Fable vai para `design/MASTER_BRIEF.md`. Erro relevante vai para `design/LESSONS.md`.

### 3. Revisão final de Fable

Ao fim da etapa pedida, Fable faz a revisão e a pontuação, num passe separado da execução e com evidência real:

- **Nota global de 1 a 10** e nota de cada sistema crítico, com justificativa curta.
- **Aderência ao moodboard**, com nota e as pranchas usadas.
- **Fidelidade ao brief:** o que cumpriu os pilares e o que se afastou.
- **Pontos que Fable gostaria de melhorar**, priorizados (P0 a P3), cada um com o porquê e uma direção de solução. Isso vai para o usuário mesmo quando o jogo passar nos gates.
- Entregue ao usuário as notas, os pontos de melhoria e os prints de evolução. O usuário decide se abre outro ciclo.

### Gates, escalonamento e parada

- Gates e regra de parada: os do Alto e Máximo (`references/levels.md` e `references/quality-gates.md`). Fable é o aprovador; como não implementa, conta como revisor independente.
- Escalonamento: o do Máximo, com uma diferença: no gatilho de três avaliações seguidas abaixo de 8, **Fable** diagnostica por que as tentativas falharam (consultando o `LESSONS.md`) e redesenha a abordagem (pode mudar a arquitetura do sistema), e Opus implementa a nova solução.
- Esforço: Opus roda no esforço atual da sessão. Se o usuário quiser mais, ele pede (ex.: "Master com xhigh"); você não troca sozinho.

## Nível Master+ (Fable 5.2 dirige e põe a mão no que pede olho)

Objetivo: o **Master** inteiro (discussão criativa, `MASTER_BRIEF.md`, revisão e nota do Fable, montagem e regras da seção "Nível Master" acima), mais uma mudança: o Fable deixa de só dirigir e passa a **executar o que o Opus executa no Alto**. O Opus continua executando todo o resto.

**O que o Fable executa:**
- **Animações:** cria, coreografa, ajusta e pole desde o primeiro passe (personagens, criaturas, ataques, câmera de cutscene), seguindo a `animacao-a-partir-de-video`. Não espera o Opus errar.
- **Modelos e assets de destaque:** personagens e criaturas (montagem das partes, limpeza, rig e partes soltas, pela `criacao-de-modelos-detalhados` e a `blender-para-jogos`), props de destaque (6B da `assets-e-cenas-3d`), VFX dos ataques principais e o look da cena (luz e materiais).
- **Bloqueios:** o que o Opus não resolveu em 2 tentativas materialmente diferentes, ou o que o Fable reprovou duas vezes na revisão.

**O que continua com o Opus:** sistemas e código de gameplay, integração, editor, UI, props em lote, import e export, builds, testes, capturas e todo trabalho mecânico. Mesmo no Master+, evite o Fable em trabalho mecânico: ele faz a parte autoral; o Opus prepara arquivos, importa, integra e roda as verificações técnicas.

**Como montar (Claude Code):** sessão principal em Opus; o Fable roda em **dois** subagentes com `model: fable`: o **diretor** de sempre (só lê, avalia e escreve documentos de direção, continuado com SendMessage) e um **executor** (`fable-builder` se existir; senão, Agent com `model: fable` e permissão de edição), chamado só para as frentes acima, com um brief que traz as regras do protocolo da tarefa. A frente que o Fable executou é revisada pelo Fable diretor num passe separado, com evidência (prancha, captura, números); o executor não se aprova. Sem subagentes ou sem Fable: mesmas regras do Master (avise e pergunte; nunca simule).

## Nível Studio (Fable 5.2 dirige um estúdio de Opus em ultracode)

Objetivo: o **Master com o Opus em ultracode** (o equivalente a um "Master+++"). Fable discute, planeja, divide o trabalho, avalia e pontua; vários Opus executam em paralelo. Tudo do Master vale aqui, inclusive a regra de que **Fable nunca executa**. O que muda está abaixo. É o nível mais caro do protocolo.

### Como montar

- Só no **Claude Code**. A sessão principal fica em **Opus**, com **ultracode ligado** (`/effort ultracode` ou o toggle do menu `/effort`) e esforço xhigh no mínimo. Você não liga sozinho: se não estiver ativo, diga uma vez "O Studio pede ultracode com o Opus. Ajuste em /effort e responda 'continuar'."
- Fable roda como no Master: um único subagente `fable` (ou `fable-architect`), continuado com SendMessage, só lendo, avaliando e escrevendo documentos de direção. Fable não é worker de nenhum workflow.
- Os workers dos workflows rodam em **Opus**. Não use Sonnet nem Haiku como executores no Studio.
- **Custo:** antes de começar, avise em uma linha que o Studio é o nível que mais consome do plano (Fable mais vários Opus em paralelo). Acompanhe o gasto por agente em `/workflows` e interrompa se disparar; parar não perde o trabalho concluído.
- Sem ultracode, sem subagentes ou sem Fable: avise e pergunte se segue em Master (sem ultracode) ou em Máximo+++ (sem Fable). Não finja o Studio.

### 1. Discussão criativa e plano de estúdio

A mesma discussão do Master (moodboard e pesquisa antes; Fable abre, Opus contesta, Fable decide, 2 ou 3 rodadas), com três saídas a mais no `design/MASTER_BRIEF.md`:

1. **Frentes de trabalho:** Fable divide a etapa em frentes paralelas e independentes (ex.: fase e level design, personagem e moveset, inimigos e chefe, câmera e controle, som, UI, VFX e iluminação). Cada frente tem objetivo, packets, as referências do moodboard que deve seguir e critério de aprovação.
2. **Contratos entre frentes:** o que todas precisam respeitar para o jogo não virar colagem: as regras visuais do `REFS.md`, escala e unidades, nomes e pastas, interfaces de código (sinais, eventos, APIs), estilo sonoro, paleta, ritmo.
3. **Ordem de integração:** o que entra primeiro no build e quais frentes dependem de quais.

Mostre ao usuário o resumo do brief com as frentes e o moodboard antes de disparar os workflows.

### 2. Execução em paralelo

- O Opus principal orquestra: dispara um workflow por frente seguindo os packets de Fable e integra os resultados no projeto, na ordem definida. Cada worker recebe o `REFS.md`, o `LESSONS.md` e as regras de "Antes de construir".
- Workers não mudam pilares, arquitetura nem contratos. Se um worker precisar quebrar um contrato, ele para e o pedido sobe para Fable, que decide.
- Cada frente faz autorrevisão (implementar → rodar → observar → comparar com o moodboard → corrigir). Consenso entre workers não aprova nada.
- **Checkpoints de integração:** depois de cada leva integrada, o Opus principal roda o build completo de forma headless, captura os pontos fixos, monta as pranchas com o moodboard e leva a evidência ao Fable. Fable avalia **cada frente** e, principalmente, **o conjunto**: se tudo parece o mesmo jogo, se as frentes conversam, se algum contrato foi quebrado. Fable devolve novos packets por frente.
- Ciclo: Fable dirige → workers constroem e se autorrevisam → Opus integra → Fable avalia o conjunto ao fim de cada leva → workers corrigem as falhas apontadas → Fable aprova.

### 3. Revisão final de Fable

A do Master (nota global, notas por sistema crítico, aderência ao moodboard, fidelidade ao brief, pontos que Fable gostaria de melhorar), mais:

- **Nota por frente**, com o que cada uma entregou e o que faltou.
- **Nota de coesão:** o quanto as frentes viraram um jogo só. Coesão abaixo de 8 é reprovação mesmo que todas as frentes passem individualmente.

### Gates, escalonamento e parada

- Os do Master. A regra de parada exige também coesão ≥ 8 e nenhum contrato quebrado.
- No escalonamento, Fable pode redistribuir as frentes (juntar, dividir, cancelar ou criar uma frente de integração) em vez de só trocar a solução de um sistema.
- Ao fim da etapa pedida, desligue o ultracode (ou peça ao usuário para desligar) e avise.
