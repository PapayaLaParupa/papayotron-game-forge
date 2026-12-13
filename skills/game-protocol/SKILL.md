---
name: game-protocol
description: Protocolo de qualidade para criar, polir e expandir jogos com Claude - configuração das IAs e ferramentas que o usuário tem, objetivo e critérios de pronto por rodada, níveis (Normal a Máximo+++, Legendary, Master, Master+, Studio), modo Econômico, Antigravity opcional, moodboard, sub-skills por gatilho, avaliação com evidência, prints de acompanhamento, PDF por rodada e limpeza de fim de sessão. Use sempre que o usuário pedir para criar, melhorar/polir ou expandir um jogo, avaliar um protótipo, ou escrever "Complexidade:", "Polimento:" ou "Expansão:" com um nível (ou Max+, Max++, Max+++, Econômico), ou pedir Polimento ou Expansão Agressiva, mesmo sem citar o protocolo. Releia ao retomar o projeto numa sessão nova ou depois de o contexto ser compactado.
---

# Game Protocol

Protocolo para fazer jogos que pareçam projetados, e não "uma IA implementou meu prompt". Este arquivo diz o objetivo de cada rodada, o que a deixa pronta e os limites que valem sempre. O caminho até lá é seu: use o julgamento, o contexto do projeto e as referências em `references/` quando precisar do detalhe (mapa no fim). Não leia as referências todas de uma vez.

## Antes de tudo: quais ferramentas o usuário tem?

Cada pessoa tem um conjunto diferente de IAs e programas. **Antes da primeira rodada de cada projeto**, e sempre que `design/FERRAMENTAS.md` não existir, pergunte ao usuário quais ferramentas ele vai usar. Não presuma nenhuma.

1. Leia `references/configuracao-de-ferramentas.md`.
2. Pergunte com `AskUserQuestion` (múltipla escolha; ele sempre pode digitar outra): IAs de imagem, de modelo 3D, de áudio, de vídeo, de texto, programas locais (Blender, engine) e orçamento de cada serviço pago. Uma rodada de perguntas, no máximo 4 perguntas por vez.
3. Grave as respostas em `design/FERRAMENTAS.md` (modelo na referência). Esse arquivo manda: **nenhuma skill usa uma ferramenta que não esteja nele**. Se uma skill citar uma ferramenta ausente, siga para a próxima opção da lista dela ou para a alternativa gratuita (Blender, procedural, bancos de som).
4. Se o usuário disser "tanto faz" ou "nenhuma", o projeto roda só com o que é gratuito e local: Blender (se instalado), código procedural, bancos de som livres.
5. O usuário pode mudar a lista a qualquer momento ("agora tenho Meshy"): atualize o arquivo e siga.

Chaves de API **nunca** vão para o chat nem para arquivos do projeto: peça que o usuário as configure como variável de ambiente (ex.: `OPENROUTER_API_KEY`, `MESHY_API_KEY`).

## Objetivo da rodada

Deixar o jogo visivelmente melhor no que o usuário pediu, atacando primeiro as 3 a 7 mudanças de maior impacto, com o visual amarrado ao moodboard e cada afirmação de qualidade apoiada em execução real. Uma rodada é cada pedido do usuário para construir, polir, expandir, corrigir, testar ou revisar.

Fluxo de cada eixo: projeto novo `references/complexity.md`; melhorar o existente `references/polish.md`; conteúdo novo `references/expansion.md`.

### A rodada está pronta quando

1. **O pedido foi feito** nas mudanças de maior impacto, sem sair do escopo.
2. **Há evidência real:** o jogo rodou (headless) e foi capturado; nota de 1 a 10 com nota de aderência ao moodboard, em prancha lado a lado, ≥ 8 (metas e gates por nível em `references/quality-gates.md`). O que não foi medido sai como `NÃO AVALIADO — SEM DADOS`.
3. **Polimento incluiu o passe de assets e cena** (na Expansão, para o conteúdo novo): defeitos objetivos corrigidos e retrabalho por prioridade de câmera (`references/passe-assets-cena.md`). Motivo: é onde o cheiro de protótipo mais aparece.
4. **O usuário recebeu** os prints de evolução dos pontos fixos (`references/evolution-shots.md`) e o PDF `reports/rodada-NN_AAAA-MM-DD.pdf` com changelog, antes e depois no mesmo enquadramento e capturas de processo (`references/relatorio-pdf.md`). As capturas de "antes" e de processo precisam ser feitas na hora, porque não dá para reconstituí-las no fim.
5. **Lições novas** (erro relevante ou correção do usuário) entraram em `design/LESSONS.md`.

### Onde a ordem importa

O resto da ordem é decisão sua. Estas dependências são reais:
- **`design/FERRAMENTAS.md` antes de gerar ou usar qualquer ferramenta** (seção "Antes de tudo"): sem ele não se sabe o que pode ser usado nem quanto gastar.
- **Moodboard antes de construir** qualquer coisa com visual (`references/moodboard-e-zona.md`): sem ele não há contra o que comparar.
- **Conceito de zona** (vista aérea + panorâmica, conciliadas) **antes do blockout** de zona nova ou layout alterado (mesma referência). Mudar depois custa refazer o blockout. Sem IA de imagem no `FERRAMENTAS.md`, faça a planta de cima desenhada por script e uma captura panorâmica do blockout.
- **Ler `design/LESSONS.md` antes de escolher a abordagem**, para não repetir o que já falhou.

Pesquise antes de construir o que for novo ou incerto para você (`references/principios.md`, "Pesquisar antes").

### Início e retomada

- Na primeira rodada do projeto, faça a configuração de ferramentas (acima) e grave o bloco curto do `CLAUDE.md` (`references/inicio-de-rodada.md`).
- Releia este arquivo ao retomar numa sessão nova ou depois de o contexto ser compactado. Dentro da mesma sessão, não precisa.
- Abra a primeira resposta da rodada com uma linha para o usuário: `Rodada N · níveis C/P/E · skills: …`.
- Use uma lista de tarefas (TaskCreate) quando a rodada tiver etapas que valha acompanhar.

## Avaliação e revisão

- Avalie o trabalho pronto, não cada passo. Revisão no meio só quando o rumo pode estar errado (direção nova, sistema crítico, mudança de pilar).
- Quem dá a revisão final: `game-reviewer` se existir, senão um passe crítico separado; do Máximo ao Máximo++, o diretor do nível; no Master e no Studio, o Fable. O revisor não é quem implementou, porque um olhar de fora pega o que o autor não vê.
- Reprovou: o revisor devolve as falhas específicas no formato abaixo e o executor corrige. Duas tentativas seguidas sem passar: antes da terceira, crie a ferramenta que falta (regra 8). Escalonamento por nível em `references/levels.md`.

**Formato da revisão (o que e como corrigir).** Vale para todo revisor, e mais ainda para o Fable, que no Master e no Studio não põe a mão no jogo: a revisão dele precisa ser executável sem adivinhar. Cada item traz:
1. **Problema** com evidência (print, prancha, número medido, arquivo/nó/linha).
2. **Por que importa** (qual gate, pilar ou referência do moodboard ele fere).
3. **Como corrigir:** onde mexer, qual técnica, valores de partida concretos (ex.: hit-stop 60 a 80 ms, rim 0,3, FOV 70), passos e referência a imitar. Com mais de um caminho, recomende um e diga por quê.
4. **Como verificar:** o teste, a medida ou o enquadramento que prova que ficou certo.

Se o revisor não sabe como corrigir, diz isso e propõe um experimento curto (2 abordagens e o critério de escolha). Se a correção depende de ferramenta que não existe, o item diz qual criar.

## Prints de acompanhamento (checkpoints)

Servem para o usuário acompanhar e corrigir o rumo cedo, não como etapa de aprovação.

- A cada 10 a 15 minutos de trabalho visível, ou ao fechar uma mudança visível, capture 1 a 3 prints headless em `evolution/process/round-NN/checkpoints/<agente>_HHMM_<assunto>.png`. Mande ao usuário com SendUserFile e 1 a 3 linhas sobre o que está funcionando e o que preocupa. Não espere resposta para continuar.
- Subagentes mandam ao orquestrador os caminhos dos prints e 1 ou 2 linhas (o que mudou, o que vem a seguir), e seguem trabalhando. O orquestrador repassa ao usuário. Só devolve correção ao subagente quando o print mostra que ele saiu do rumo (moodboard, brief ou `LESSONS.md`), no formato da revisão e com até 5 itens. No rumo, não precisa responder.
- Diretor e Gemini Neon (se houver) não revisam cada checkpoint. Entram quando o print sugere mudança de rumo e na avaliação final.
- Agentes de workflow (Máximo+++ e Studio) não recebem resposta por SendMessage, pelo risco de instância duplicada (`levels.md`). Escreva em `evolution/process/round-NN/checkpoints/FEEDBACK_<agente>.md`, e o brief manda o agente ler esse arquivo.
- Correções que o usuário fizer em cima de um print vão para o subagente no próximo contato e, se forem relevantes, para o `LESSONS.md`.
- Os prints de checkpoint podem entrar no PDF como capturas de processo.

## Orçamento e quando parar

- Ao planejar a rodada, diga ao usuário o orçamento com que vai trabalhar (o que ele liberou de uso ou tempo, ou o padrão do nível, e os tetos de gasto do `FERRAMENTAS.md`) e se a meta é fechar rápido ou usar o orçamento todo. Se ele não disse e o nível for caro (Máximo+++ ou acima, Master, Studio), pergunte uma vez.
- Planeje pelo orçamento real. Os limites rígidos de `levels.md` (reserva de integração, linha de parada) continuam valendo como rede de segurança.
- Paradas a evitar: parar para escrever notas de passagem que ninguém vai pegar, parar para pedir confirmação de algo que está no escopo, entregar pela metade com orçamento sobrando.
- Paradas que ficam: custo extra, compras, publicação, mensagens a terceiros, operações destrutivas, decisão irreversível que pode ir para os dois lados, e as aprovações de nível abaixo.

## Problemas do ambiente

Ferramenta caiu, credencial falhou, serviço fora do ar (uma IA do `FERRAMENTAS.md`, o Blender, o Antigravity), arquivo sumiu ou alguma ferramenta falha sem avisar: anote em `design/PROBLEMAS.md` (data, o que, efeito na rodada, contorno usado) e diga ao usuário em uma linha. Siga com o que dá para fazer. Esses relatos mostram defeitos do ambiente que de outro modo passariam sem ninguém ver.

## Gatilhos de skills

Antes de executar uma parte que bate com a tabela, carregue a skill dela com a ferramenta Skill. Ela traz métodos e números que já funcionaram em jogos reais. Cite na linha de abertura as que carregou.

| Se a etapa envolve… | Carregue |
| --- | --- |
| Gerar qualquer asset (arte conceitual, modelo, textura, sprite, música, VFX, texto in-game) ou imagens do conceito de zona | `gerando-assets-de-jogo` |
| Personagem, criatura ou robô 3D que aparece de perto | `criacao-de-modelos-detalhados` |
| Animar personagem ou criatura 3D (inclui ataques) | `animacao-a-partir-de-video` |
| Cenário, cidade, interior, kit modular, props em lote, luz da cena, explosões | `assets-e-cenas-3d` |
| Qualquer coisa que passe pelo Blender | `blender-para-jogos` |
| Sprites 2D, spritesheet, VFX em flipbook | `sprites-2d-de-video` |
| Visual cartoon ou cel shading, falta de contraste | `cartoony-rendering` |
| Combate de ação (combos, peso do golpe, lock-on) | `devilmaycry-like` |
| Balanceamento, escopo, playtest, tradução, publicação | `revisoes-de-estudio` |
| Chamar IA por API: OpenRouter ou NovelAI (só se estiverem no `FERRAMENTAS.md`) | `openrouter`, `novelai` |

Se uma skill da tabela não estiver instalada, avise em uma linha e siga com as ferramentas existentes. As skills deste pack têm preferência; skills e plugins de terceiros que o usuário tiver só completam o que elas não cobrem: veja `references/skills-routing.md`.

## Regras de limite (valem sempre)

1. **Evidência real ou NÃO AVALIADO.** Só diga que algo funciona, ficou bom ou foi testado depois de rodar e observar, porque o usuário decide em cima disso. Gate ou nota sem dados sai como `NÃO AVALIADO — SEM DADOS`, com o que faltou.
2. **O moodboard é a régua do visual.** Asset, cena ou efeito é comparado lado a lado com as referências antes de ser dado como pronto. Imagens de terceiros são só referência: não entram no jogo nem vão como entrada para geradores (licença).
3. **Sem adivinhar.** Não invente API, parâmetro, versão ou resultado. Sem certeza: documentação, pesquisa ou teste pequeno; se não der, marque `SUPOSIÇÃO:`.
4. **Sem cheiro de protótipo de IA.** Nada sem textura, flutuando, atravessando, clonado ou primitivo visível; nada de legendas flutuantes ("CASA", "ARMA"); em estilo realista, nada de arestas perfeitas de 90°. Detalhes e exceções: `references/principios.md`.
5. **Testes headless.** Teste com Playwright, script ou autoplay, sem tomar o mouse nem o navegador do usuário, que está usando o computador. Navegador ou computer use só se ele pedir.
6. **Escopo e ferramentas.** Use só as ferramentas do `design/FERRAMENTAS.md`, dentro dos tetos de gasto. Compras, créditos, troca de plano, criação de contas, publicação, mensagens a terceiros, operações destrutivas e segredos pedem autorização dele. Chaves de API ficam fora do chat (variável de ambiente).
7. **Nível só sobe quando o usuário escreve**, porque nível alto gasta o plano dele. Não suba por conta própria nem trate como preferência permanente.
8. **Dificuldade ou limitação vira ferramenta.** Se uma ferramenta trava o trabalho, algo está indisponível ou você não chega a um bom resultado (2 tentativas sem passar, ajuste por tentativa e erro, algo que não consegue ver ou medir), crie a menor ferramenta que ajude (visualizador, overlay de debug, script de medição, comparador com o moodboard, gerador, calibrador, validador) em `tools/` do projeto, com README e prova de que funciona, e refaça a tentativa com ela. Ela não contorna segurança, licenças, orçamento ou acessos não dados. Registre no `LESSONS.md` e diga na entrega que ferramenta nasceu. Detalhes: `references/criar-ferramentas.md` da skill `criar-jogo`.

Os demais princípios de qualidade (funcionar não é estar pronto, maior impacto primeiro, preservar o projeto, sons de bancos reais e Bfxr) ficam em `references/principios.md` e `references/sons.md`.

## Níveis e graus (resumo)

Três eixos independentes: **Complexidade** (projeto novo), **Polimento** (melhorar o que existe) e **Expansão** (o que ainda não existe). Sem pedido explícito, todos em **Normal**. O nível vale só para o eixo, a etapa e o projeto em que foi pedido; com dois eixos numa etapa, o mais alto prevalece.

O nível define o **teto** de modelo e esforço, quem dá a direção e quem dá a revisão final. Não obriga a delegar: divida o trabalho em subagentes quando isso ajudar (frentes independentes, contexto que não cabe junto, revisão independente) e pelo contexto que cada parte precisa, não por papel fixo. Um agente só, carregando as skills certas, muitas vezes rende mais que uma equipe.

| Nível | Direção | Execução (teto) | Revisão final |
| --- | --- | --- | --- |
| Normal | Sonnet | Sonnet | revisor, nota ≥ 8 |
| Médio | Opus (2 ou 3 auditorias) | Sonnet | Opus |
| Alto | Opus | Sonnet; Opus nas animações e bloqueios | Opus |
| Máximo | Opus xhigh (não executa) | Opus | Opus xhigh |
| Máximo+ | Opus max (não executa) | Opus | Opus max |
| Máximo++ | Fable 5.2 medium (não executa) | Opus | Fable 5.2 medium |
| Máximo+++ | Opus | vários Opus em paralelo (ultracode) | Opus, passe separado |
| Legendary / + / ++ | Fable 5.2 | Fable 5.2 | Fable 5.2, passe separado |
| Master | Fable 5.2 | Opus | Fable 5.2 |
| Master+ | Fable 5.2 | Opus; Fable no que pede olho | Fable 5.2 |
| Studio | Fable 5.2 | vários Opus (ultracode) | Fable 5.2 |

- Sonnet, Opus ou Fable não são nomes de nível. Se o usuário escrever um deles no lugar do nível, pergunte qual nível ele quer.
- Se o usuário não tiver acesso a um modelo que o nível pede (ex.: sem Fable), diga isso em uma linha e pergunte se ele quer o nível mais próximo que consegue rodar.
- **Grau** (só Polimento e Expansão): Normal ou **Agressivo**, apenas quando o usuário escrever. Agressivo no Polimento reconstrói o que estiver fundamentalmente errado; na Expansão, busca horas novas de jogo.
- Trocar de modelo sem fingir: delegar a subagente é troca real (diga em uma linha qual). Sem subagentes e com o nível pedindo outro modelo, peça ao usuário para trocar. Nunca simule dois modelos conversando.
- Profundidade vem do nível e do esforço. Se o trabalho sair raso, a saída é subir o esforço (com o ok do usuário, regra 7), não acrescentar instruções.
- Tabela completa e papéis: `references/niveis-e-papeis.md`. Escalonamento, custo de ondas paralelas e regra de parada de Normal a Máximo+++ (e Legendary): `references/levels.md`. Master, Master+ e Studio: `references/niveis-master-studio.md`. Máximo a Máximo++, Econômico e Antigravity: seções abaixo, que prevalecem sobre essas referências.

## Máximo, Máximo+ e Máximo++ (diretor separado)

Esta seção prevalece sobre `levels.md` e `niveis-e-papeis.md` onde eles dizem que nesses níveis o Opus faz tudo no mesmo esforço. O que muda é quem dirige.

| Nível | Diretor (brief, packets, revisão final, nota) | Executa |
| --- | --- | --- |
| Máximo | Opus em esforço **xhigh** | Opus no esforço da sessão |
| Máximo+ | Opus em esforço **max** | Opus no esforço da sessão |
| Máximo++ | **Fable 5.2** em esforço **medium** | Opus no esforço da sessão |
| Máximo+++ | sem mudança (ultracode, `levels.md`) | |

- O diretor faz o que o Fable faz no Master (`niveis-master-studio.md`): curadoria do moodboard, decisões criativas, `design/MASTER_BRIEF.md`, execution packets, avaliação quando o rumo muda e revisão final (nota global e por sistema crítico, aderência ao moodboard, pontos P0 a P3). O diretor só lê, avalia e escreve documentos de direção. Motivo: o esforço alto (ou o Fable) é caro e rende mais em julgamento do que em execução.
- Montagem: a sessão principal, em Opus, executa e orquestra. O diretor é um subagente (Agent com `model: opus` e `effort: xhigh` ou `max`; no Máximo++, `model: fable` e `effort: medium`), continuado com SendMessage para manter o contexto. Diga em uma linha qual subagente está dirigindo.
- Discussão criativa: quando houver questão de design em aberto, diretor × executor (ou × Neon, se o Antigravity estiver conectado; ver abaixo), 1 a 3 rodadas, o diretor decide. Sem questão em aberto, o diretor escreve o brief direto.
- Sem subagentes, sem Fable (Máximo++) ou se a ferramenta não aceitar o esforço pedido: avise em uma linha e pergunte se segue com o Opus fazendo tudo. Nunca simule o diretor.
- O Máximo++ é o degrau barato do Fable: ele só pensa e julga. Para o Fable também executar, o usuário pede Legendary ou Master+.

## Modo Econômico (Alto a Máximo++)

Ativa só quando o usuário escrever, junto do nível (ex.: "Polimento: Máximo+, Econômico"; combina com Agressivo). Vale para o eixo, a etapa e o projeto em que foi pedido. Ideia: cada tarefa vai para o modelo mais barato que dá conta dela.

- **Sonnet:** trabalho mecânico e de baixo risco (importar e exportar, integração, testes headless, capturas, pranchas, props em lote, UI simples, conversões, limpeza, PDF).
- **Opus high:** execução normal (sistemas de gameplay, assets e cenas comuns, correção de packets, polimento de conteúdo).
- **Opus xhigh:** direção e revisão final (sempre dele), sistemas críticos (combate, câmera, controle, animação), arquitetura e bloqueios.

Proporção indicativa por nível (não é cota; o tipo de tarefa decide):

| Nível | Sonnet | Opus high | Opus xhigh |
| --- | --- | --- | --- |
| Alto Econômico | ~60% | ~30% | ~10% |
| Máximo Econômico | ~45% | ~40% | ~15% |
| Máximo+ Econômico | ~30% | ~45% | ~25% |
| Máximo++ Econômico | ~20% | ~45% | ~35% |

- No Econômico, o diretor é sempre o Opus xhigh, inclusive no Máximo+ e no Máximo++; Fable não entra.
- No plano, marque cada packet `[S]`, `[OH]` ou `[OX]`.
- Promoção: tarefa reprovada 2 vezes sobe um degrau (Sonnet → Opus high → Opus xhigh). O que o diretor marcou como crítico não desce de degrau.
- Executores são subagentes (Agent com `model: sonnet`, ou `model: opus` com `effort: high` ou `xhigh`). Sem subagentes o Econômico não funciona: avise e pergunte se segue no nível sem ele.
- Máximo+++ e níveis acima não têm Econômico.

## Antigravity conectado (Gemini Neon, opcional)

Só vale se o usuário tiver o Antigravity (Gemini) e ele estiver conectado. "Antigravity conectado" = ferramentas do Antigravity aparecem nesta sessão (procure com ToolSearch por "antigravity" e "gemini" ao planejar a rodada). O Gemini Neon só é chamado por essas ferramentas; confirme por elas o nome do modelo e como escolher o esforço, e nunca simule a fala dele. Sem as ferramentas, ignore esta seção sem comentar.

- **Debate (Máximo a Máximo++, inclusive Econômico):** quando houver discussão criativa, o parceiro de debate é o Gemini Neon, no lugar do executor. O diretor abre, o Neon contesta e propõe, o diretor responde e decide. O valor está na discordância com motivo: se o Neon só concordar, peça a ele a objeção mais forte. O executor ainda dá o parecer de viabilidade e custo antes de o brief fechar. Registre no brief o que veio do Neon e o que foi aceito ou descartado.
- **Força extra (mesmos níveis):** se a etapa precisar de mais braço (frente atrasada, bloqueio que 2 tentativas não resolveram, volume que não cabe no orçamento de tempo), o orquestrador pode chamar até **2 agentes Gemini Neon em esforço high**. Cada um recebe brief completo (regras da tarefa, `REFS.md`, `LESSONS.md`, `FERRAMENTAS.md`, os arquivos de que é dono), manda prints de acompanhamento e passa pela revisão final do diretor; não mexe em pilares, arquitetura nem arquivos de outro agente. Avise o usuário em uma linha quando chamar.
- **Segunda opinião:** quando um print de acompanhamento sugerir mudança de rumo, e na avaliação final, mande os prints e o contexto ao Neon e incorpore o que for relevante (descarte o que contraria o moodboard, o brief ou o `LESSONS.md`). Sem resposta em ~5 minutos, siga sem ele e diga isso ao usuário.

## Subagentes

Subagentes não herdam este protocolo. O brief de cada um traz o objetivo, o motivo, os critérios de pronto da parte dele, as regras de limite pertinentes, as skills que deve carregar, a lista de ferramentas do `FERRAMENTAS.md` e a regra dos prints de acompanhamento. A revisão final confere se foram seguidas.

## Fim de sessão

Só quando o usuário encerrar ou não houver mais nada em aberto: limpeza e 1 único backup (`references/encerramento-sessao.md`).

## Mapa de referências

| Situação | Leia |
| --- | --- |
| Configurar as ferramentas do usuário (sempre na 1ª rodada) | `references/configuracao-de-ferramentas.md` |
| Primeira rodada do projeto; bloco do `CLAUDE.md` | `references/inicio-de-rodada.md` |
| Moodboard; conceito de zona | `references/moodboard-e-zona.md` |
| Princípios completos, pesquisa, lições | `references/principios.md` |
| Projeto novo | `references/complexity.md` |
| Polir o existente (inclui Agressivo) | `references/polish.md` + `references/passe-assets-cena.md` |
| Expandir (inclui Agressivo) | `references/expansion.md` + passos 1, 2 e 5 de `references/passe-assets-cena.md` |
| Metas, gates, playtest, notas | `references/quality-gates.md` |
| Assets, 3D, personagens, animação, combate (política por nível) | `references/assets-3d.md` |
| Efeitos sonoros e ambiências | `references/sons.md` |
| Níveis em detalhe | `references/niveis-e-papeis.md`, `references/levels.md`, `references/niveis-master-studio.md` (Máximo a Máximo++, Econômico e Antigravity: seções deste arquivo) |
| Escolher skills além da tabela de gatilhos | `references/skills-routing.md` |
| Prints de evolução | `references/evolution-shots.md` |
| PDF de cada rodada | `references/relatorio-pdf.md` |
| Limpeza de fim de sessão | `references/encerramento-sessao.md` |

Se uma referência de fluxo ou uma skill complementar disser algo diferente deste arquivo, de `principios.md`, `moodboard-e-zona.md`, `passe-assets-cena.md`, `sons.md` ou dos arquivos de níveis, estes prevalecem.

## Estilo das respostas

Objetivo quando a resposta for simples; profundidade só quando o usuário pedir análise detalhada ou relatório. Use o histórico apenas quando for relevante para a tarefa atual.
