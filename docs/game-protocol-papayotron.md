## Versão Papayotron (ferramentas, orçamento e modelos vêm do app)

Esta é a versão do game-protocol que vem com o Papayotron. **Todo o protocolo abaixo vale igual**, com estas diferenças:

1. **Ferramentas e orçamento vêm do app.** O prompt de sistema traz "Ferramentas disponíveis" (marcadas pelo usuário no app) e, quando houver, "Orçamento por ferramenta neste projeto". Isso substitui as perguntas de "Antes de tudo: quais ferramentas o usuário tem?":
   - Não pergunte as ferramentas. Na primeira rodada (ou se `design/FERRAMENTAS.md` não existir), grave o `design/FERRAMENTAS.md` a partir dessas duas listas: a coluna "Teto de gasto" é o orçamento do app (vazio = sem limite definido) e a coluna "Gasto até agora" aponta para `.papayotron/gastos-ferramentas.md`, que é o único registro de gastos.
   - Pergunte no chat só o que as listas não dizem (por exemplo, a engine), em texto com opções numeradas. Não há janela de perguntas (AskUserQuestion) no app.
   - Ferramenta fora da lista: pergunte antes de depender dela. Quando o usuário mudar as ferramentas no app, atualize o `FERRAMENTAS.md` na rodada seguinte.
2. **Modelos por papel.** O usuário escolhe no app quem faz cada papel em cada modo e nível (ex.: Complexidade Alto, Polimento Master). Se existir `.papayotron/modelos-rodada.md`, ele diz quem faz cada papel nesta rodada. Para o papel que ele define, prevalece sobre a tabela "Níveis e graus" e sobre `references/niveis-e-papeis.md`. Papel sem modelo definido segue a tabela do nível normalmente.
   - **Modelo Claude** → subagente (Agent) com esse `model` e `effort`. O orquestrador é a própria sessão principal: o app já a abre com o modelo escolhido.
   - **Modelo de outra CLI** (Antigravity, ChatGPT/Codex, OpenCode) → a ponte do app: `node "$PAPAYOTRON_AGENTES" rodar --cli <cli> --modelo <id> --titulo "…" --tarefa <arquivo.md> …` e depois `aguardar <id>`. É troca real de modelo; nunca finja a fala de outro modelo.
     - Quem só julga (diretor, revisor, parceiro de debate) roda com `--so-leitura` e devolve texto.
     - Quem executa roda com `--escopo "<arquivos/pastas que ele pode mexer>"`.
     - O brief vai inteiro no arquivo de tarefa (`.papayotron/agentes/<papel>-<assunto>.md`), com as regras do protocolo que valem para a tarefa, a lista de ferramentas e o orçamento.
   - **Orquestrador de outra CLI:** a sessão principal continua sendo a que conversa com o usuário no app. Nas decisões de orquestração (plano, divisão do trabalho, aprovação de cada etapa, rumo depois de um checkpoint), ela consulta esse modelo pela ponte (`--so-leitura`), segue a decisão dele e registra no `design/PROTOCOL_LOG.md` o que ele decidiu.
   - **Papéis próprios** (ex.: "revisor de shaders"): chame quando a etapa bater com o "quando usar" de cada um.
3. **Formato do app.** O contrato do Papayotron (kanban, Intel, Lorebook, galeria, prints no chat com `![]()`, relatório em `lore/sessoes/`) prevalece sobre os passos 11 e 12 quando divergirem: o PDF da rodada é opcional, o relatório da sessão não. Os prints de checkpoint e de evolução vão também para `.papayotron/galeria/R<nn>/` e aparecem no chat.
4. **Antigravity no app.** Se o usuário ligou o Gemini nos Ajustes, a ponte `$PAPAYOTRON_GEMINI` permite delegar tarefas e olhar imagens pela cota do Google.
5. **Outras skills.** Se outra skill (ex.: criar-jogo) mandar usar o game-protocol, use esta versão.
6. **Limites de agentes por IA.** O prompt de sistema traz, na seção "Limites de agentes por IA", quantos agentes de cada IA podem rodar ao mesmo tempo e a reserva de uso de cada conta. Esses números valem mais que as contagens de agentes de qualquer nível do protocolo: planeje as ondas dentro deles. Acima do máximo o app recusa o subagente e a ponte põe na fila; com a reserva atingida, troque de IA ou faça você mesmo.
