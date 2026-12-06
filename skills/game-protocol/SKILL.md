---
name: game-protocol
description: Protocolo de qualidade para criar, polir e expandir jogos com Claude - configuração das IAs e ferramentas que o usuário tem, checklist por rodada, níveis (Normal a Máximo+++, Legendary, Master, Master+, Studio), moodboard, avaliação com evidência, prints de evolução, PDF por rodada e limpeza de fim de sessão. Use sempre que o usuário pedir para criar, melhorar/polir ou expandir um jogo, avaliar um protótipo, ou escrever "Complexidade:", "Polimento:" ou "Expansão:" com um nível (ou Max+, Max++, Max+++), ou pedir Polimento ou Expansão Agressiva, mesmo sem citar o protocolo. Releia no início de CADA rodada do mesmo projeto (novo pedido, nova sessão ou contexto compactado).
---

# Game Protocol

Protocolo para fazer jogos que pareçam projetados, e não "uma IA implementou meu prompt". Este arquivo é curto de propósito: o **checklist** abaixo é o protocolo. Os detalhes ficam em `references/`, e cada passo diz qual arquivo abrir. Não leia as referências todas de uma vez.

## Antes de tudo: quais ferramentas o usuário tem? (obrigatório)

Cada pessoa tem um conjunto diferente de IAs e programas. **Antes da primeira rodada de cada projeto**, e sempre que `design/FERRAMENTAS.md` não existir, pergunte ao usuário quais ferramentas ele vai usar. Não presuma nenhuma.

1. Leia `references/configuracao-de-ferramentas.md`.
2. Pergunte com `AskUserQuestion` (múltipla escolha; ele sempre pode digitar outra): IAs de imagem, de modelo 3D, de áudio, de vídeo, de texto, programas locais (Blender, engine) e orçamento de cada serviço pago. Uma rodada de perguntas, no máximo 4 perguntas por vez.
3. Grave as respostas em `design/FERRAMENTAS.md` (modelo na referência). Esse arquivo manda: **nenhuma skill usa uma ferramenta que não esteja nele**. Se uma skill citar uma ferramenta ausente, siga para a próxima opção da lista dela ou para a alternativa gratuita (Blender, procedural, bancos de som).
4. Se o usuário disser "tanto faz" ou "nenhuma", o projeto roda só com o que é gratuito e local: Blender (se instalado), código procedural, bancos de som livres.
5. O usuário pode mudar a lista a qualquer momento ("agora tenho Meshy"): atualize o arquivo e siga.

Chaves de API **nunca** vão para o chat nem para arquivos do projeto: peça que o usuário as configure como variável de ambiente (ex.: `OPENROUTER_API_KEY`, `MESHY_API_KEY`).

## Checklist da rodada (siga na ordem, sem pular)

**Passo 0.** Crie uma lista de tarefas (TaskCreate) com os passos abaixo que se aplicam a esta rodada e marque cada um ao terminar. Passo que não se aplica fica na lista como "não se aplica: <motivo>".

1. **Reler.** Releia este SKILL.md e a referência da etapa (mapa no fim). Confira `design/FERRAMENTAS.md` (se não existir, faça a configuração acima). Na primeira rodada do projeto, grave o lembrete no `CLAUDE.md` do projeto e crie o `design/PROTOCOL_LOG.md` (`references/inicio-de-rodada.md`).
2. **Abrir a resposta** com: `Protocolo relido: rodada N · níveis C/P/E · ferramentas: … · skills: …`. Registre a mesma linha no `PROTOCOL_LOG.md`. Crie `evolution/process/round-NN/` e capture o "antes" do que vai mexer.
3. **Lições.** Leia `design/LESSONS.md` e aplique. Não repita abordagem que já falhou.
4. **Moodboard.** Jogo com visual precisa de moodboard suficiente em `design/refs/` (`references/moodboard-e-zona.md`). Se faltar, monte antes de construir.
5. **Pesquisa.** Pesquise o que for novo ou incerto antes de construir (`references/principios.md`, "Pesquisar antes"). Registre em poucas linhas o que a pesquisa mudou.
6. **Conceito de zona.** Zona ou mapa novo, ou layout alterado: vista aérea + panorâmica, conciliadas, antes do blockout (`references/moodboard-e-zona.md`). Sem IA de imagem no `FERRAMENTAS.md`, faça a planta de cima desenhada por script e uma captura panorâmica do blockout.
7. **Carregar as skills da etapa.** Use a tabela "Gatilhos de skills" abaixo. Para cada gatilho que bate, carregue a skill com a ferramenta Skill **agora**, antes de executar essa parte, e cite-a na linha do passo 2. Nenhum gatilho bateu? Escreva "skills: nenhuma".
8. **Executar** pelo fluxo do eixo e do nível: projeto novo `references/complexity.md`; melhorar o existente `references/polish.md`; conteúdo novo `references/expansion.md`. Ataque primeiro as 3 a 7 mudanças de maior impacto.
9. **Passe de assets e cena.** Obrigatório em todo Polimento (na Expansão, para o conteúdo novo): varredura por script, correção de 100% dos defeitos objetivos, retrabalho por prioridade de câmera (`references/passe-assets-cena.md`).
10. **Avaliar com evidência.** Rode o jogo, capture, compare com o moodboard em prancha lado a lado, dê nota de 1 a 10 com nota de aderência ao moodboard. Repita até nota ≥ 8 (metas e gates em `references/quality-gates.md`). Quem avalia: `game-reviewer` se existir, senão um passe crítico separado em Opus; no Master e no Studio, o Fable.
11. **Prints de evolução** dos mesmos pontos fixos, enviados ao usuário (`references/evolution-shots.md`).
12. **PDF da rodada.** Gere, confira e envie `reports/rodada-NN_AAAA-MM-DD.pdf` com changelog e capturas de antes e depois (`references/relatorio-pdf.md`). Capturas de processo são feitas durante a rodada, nunca reconstituídas no fim.
13. **Lições novas.** Erro relevante ou correção do usuário vira entrada no `design/LESSONS.md`.
14. **Fim de sessão** (só quando o usuário encerrar ou não houver mais nada em aberto): limpeza e 1 único backup (`references/encerramento-sessao.md`).

**O que conta como rodada:** cada nova mensagem do usuário que pede construir, polir, expandir, corrigir, testar ou revisar; cada novo ciclo ou etapa do nível; toda nova sessão; e a primeira resposta depois de o contexto ser compactado.

**Subagentes** não herdam o protocolo. O brief de cada um traz as regras pertinentes, as skills que ele deve carregar e a lista de ferramentas do `FERRAMENTAS.md`. Subagente que mexe em algo visível manda 1 a 3 prints a cada 10 a 15 minutos de trabalho (`evolution/process/round-NN/checkpoints/`); o agente principal repassa ao usuário e devolve correções em até 3 itens, se houver.

## Gatilhos de skills (passo 7)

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

Se uma skill da tabela não estiver instalada, avise em uma linha e siga com as ferramentas existentes. Detalhes e combinações em `references/skills-routing.md`.

## Regras inegociáveis

1. **Evidência real ou NÃO AVALIADO.** Nunca declare que algo funciona, ficou bom ou foi testado sem rodar e observar. Gate ou nota sem dados sai como `NÃO AVALIADO — SEM DADOS`, dizendo o que faltou.
2. **Tudo passa pelo moodboard.** Nenhum asset, cena ou efeito é aprovado sem comparação lado a lado com as referências. Imagens de terceiros são só referência: nunca entram no jogo nem vão como entrada para geradores.
3. **Só as ferramentas escolhidas.** Use apenas o que está no `design/FERRAMENTAS.md` e respeite os tetos de gasto. Nunca compre créditos, troque de plano ou crie contas.
4. **Sem adivinhar.** Não invente API, parâmetro, versão ou resultado. Sem certeza: documentação, pesquisa ou teste pequeno; se não der, marque `SUPOSIÇÃO:`.
5. **Sem cheiro de protótipo de IA.** Nada sem textura, flutuando, atravessando, clonado ou primitivo visível; nada de legendas flutuantes ("CASA", "ARMA"); em estilo realista, nada de arestas perfeitas de 90°. Detalhes em `references/principios.md`.
6. **Testes headless.** Não tome o mouse nem o navegador do usuário para testar: use Playwright, script ou autoplay. Navegador ou controle do computador só se ele pedir.
7. **Não sair do escopo.** Compras, publicação, mensagens a terceiros, operações destrutivas e segredos exigem autorização.
8. **Nível só sobe quando o usuário escreve.** Nunca suba por conta própria.

## Níveis e graus (resumo)

Três eixos independentes: **Complexidade** (projeto novo), **Polimento** (melhorar o que existe) e **Expansão** (o que ainda não existe). Sem pedido explícito, todos em **Normal**. O nível vale só para o eixo, a etapa e o projeto em que foi pedido; com dois eixos numa etapa, o mais alto prevalece.

| Nível | Quem dirige | Quem executa | Quem revisa |
| --- | --- | --- | --- |
| Normal | Sonnet | Sonnet | revisor, nota ≥ 8 |
| Médio | Opus (2 ou 3 auditorias) | Sonnet | Opus |
| Alto | Opus | Sonnet; Opus nas animações e bloqueios | Opus |
| Máximo / + / ++ / +++ | Opus | Opus (+++: vários em paralelo) | Opus, passe separado |
| Legendary / + / ++ | Fable 5.2 | Fable 5.2 | Fable 5.2, passe separado |
| Master | Fable 5.2 | Opus | Fable 5.2 |
| Master+ | Fable 5.2 | Opus; Fable no que pede olho | Fable 5.2 |
| Studio | Fable 5.2 | vários Opus (ultracode) | Fable 5.2 |

- Sonnet, Opus ou Fable não são nomes de nível. Se o usuário escrever um deles no lugar do nível, pergunte qual nível ele quer.
- Se o usuário não tiver acesso a um modelo que o nível pede (ex.: sem Fable), diga isso em uma linha e pergunte se ele quer o nível mais próximo que consegue rodar.
- **Grau** (só Polimento e Expansão): Normal ou **Agressivo**, apenas quando o usuário escrever. Agressivo no Polimento reconstrói o que estiver fundamentalmente errado; na Expansão, busca horas novas de jogo.
- Trocar de modelo sem fingir: delegar a subagente é troca real (diga em uma linha qual). Sem subagentes e com checkpoint que pede outro modelo, peça ao usuário para trocar. Nunca simule dois modelos conversando.
- Tabela completa, esforço, onde roda e papéis: `references/niveis-e-papeis.md`. Cadência, escalonamento e regra de parada de Normal a Máximo+++ (e Legendary): `references/levels.md`. Master, Master+ e Studio: `references/niveis-master-studio.md`.

## Mapa de referências

| Situação | Leia |
| --- | --- |
| Configurar as ferramentas do usuário (sempre na 1ª rodada) | `references/configuracao-de-ferramentas.md` |
| Primeira rodada do projeto; lembrete no `CLAUDE.md`; log | `references/inicio-de-rodada.md` |
| Moodboard; conceito de zona | `references/moodboard-e-zona.md` |
| Princípios completos, pesquisa, lições | `references/principios.md` |
| Níveis em detalhe | `references/niveis-e-papeis.md`, `references/levels.md`, `references/niveis-master-studio.md` |
| Projeto novo | `references/complexity.md` |
| Polir o existente (inclui Agressivo) | `references/polish.md` + `references/passe-assets-cena.md` |
| Expandir (inclui Agressivo) | `references/expansion.md` + passos 1, 2 e 5 de `references/passe-assets-cena.md` |
| Metas, gates, playtest, notas | `references/quality-gates.md` |
| Assets, 3D, personagens, animação, combate (política por nível) | `references/assets-3d.md` |
| Efeitos sonoros e ambiências | `references/sons.md` |
| Escolher skills além da tabela de gatilhos | `references/skills-routing.md` |
| Prints de evolução | `references/evolution-shots.md` |
| PDF de cada rodada | `references/relatorio-pdf.md` |
| Limpeza de fim de sessão | `references/encerramento-sessao.md` |

Se uma skill complementar disser algo diferente deste arquivo ou das referências dele, este protocolo prevalece no fluxo; a skill especialista prevalece em como fazer a tarefa dela.

## Estilo das respostas

Objetivo quando a resposta for simples; profundidade só quando o usuário pedir análise detalhada ou relatório.
