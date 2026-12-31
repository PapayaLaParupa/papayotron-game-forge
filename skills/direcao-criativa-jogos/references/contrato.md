# Contrato executável da rodada

Mantenha `design/creative/<rodada>.json` ou caminho local equivalente no projeto. A referência [registro-exemplo.json](registro-exemplo.json) é um exemplo fictício preenchido de G0/G1, **não** fonte de prova ou registro pronto do seu jogo. Crie seu registro baseado nos arquivos do projeto, não copie seus valores. Aproveite o brief e rastreio já existentes. Não criar um documento paralelo gigantesco.

## Esquema 1
- `plan.mode`: creative (tarefas criativas) ou restricted (somente quando direção/escopo não permite decisão; registrar `restricted_reason`). Se creative, baseline literal e duas alternativas de mecanismos distintos; escolher uma alternativa justificadamente. A escolha do baseline pode ser correta, mas então **não** reivindicar contribuição criativa: justificativa restrita, ou encontrar outra oportunidade legítima dentro do pedido.
- `plan.scope,intent,player_experience,gap,thesis,tradeoff,budget,stop_condition,out_of_scope,baseline`: textos concretos.
- `plan.sources`: id único, kind user/approved/current/reference/inference, path relativo existente, anchor (seção, linha ou referência) e fact. Quando veio de conversa, registre a solicitação factual em seu brief local; não use dados de outros chats indevidamente. Inferências marcadas como tais.
- `requirements`: id, source, rule, test. Incluir todos os pedidos da unidade criativa, incluindo restrições e coisas aprovadas que ficam. Não deixar requisito sem critério obrigatório. Se pedido fora de escopo, explicitar com motivo no rastreio de projeto; não marcar como feito.
- `alternatives`: id, mechanism, action, state, feedback, consequence, premise_link, cost_risk, falsifier, decision_reason. `selected` e `baseline_id` referenciam IDs. Alternativas por decisão principal, não por cada prop.
- `contribution`: gap, delta, identity_test, observable_consequence, scope_bound. Prova de valor acima do pedido literal; não substituir o que usuário mandou.
- `criteria`: id, kind (requirement, experience, delta, adversarial, regression, other), required (booleano), covers (IDs dos requisitos), scenario, expected, fail_if, method. Creative precisa obrigatoriamente experience, delta, adversarial; todos os requisitos cobertos por checks obrigatórios. Use o método como identificador estável (p.ex. replay_input, paired_replay, blind_review, visual_comparison). Para estado/ação simples, gravação de sequência combinada com log pode ser suficiente; para experiência humana, revisão humana quando existe ou declare limite.
- `result`: status complete/paused (qualquer outro estado não passa), implemented, critique (pior defeito observado), iteration (o que fez ou por que decidiu preservar/cortar), reviewer, review_type independent/self_review/human, review_limits. Não afirmar revisão independente sem revisor autorizado que não implementou.
- `result.evaluations`: exatamente cada critério do plano; id, status pass/fail/not_evaluated/cut, observed, method (mesmo do plano se pass), reason se outro status. Critério obrigatório só pode encerrar como pass; opcional não cumprido exige motivo. Não converter ausência de prova em aprovado. Para pass, evidence array com path relativo existente no projeto, sha256 do arquivo, locator (frame/tempo/linha, ação/condição), type (e.g. gameplay_video, screenshot, test_log, reviewer_report). A comparação delta exige pelo menos dois arquivos distintos representando baseline e alternativa; em projeto do zero, baseline pode ser maquete pequena real ou representação funcional testável equivalente, não falsificar uma versão antiga. O script não avalia qualidade da mídia; abertura e crítica são obrigatórias. Relatório escrito sozinho não substitui observação de runtime quando o output é jogável.

## Execução

Use Python 3.10 ou mais recente. Com a skill selecionada:
```powershell
$skill = "$env:USERPROFILE/<pasta-das-skills>/direcao-criativa-jogos"
python "$skill/scripts/creative_gate.py" pre design/creative/R01.json --root .
# Implementar só após PASS; escreve carimbo R01.json.pre.json.
# Hash das provas reais:
(Get-FileHash -Algorithm SHA256 -LiteralPath "evolution/prova.mp4").Hash.ToLower()
python "$skill/scripts/creative_gate.py" close design/creative/R01.json --root .
```
Linux/macOS: substitua `$skill` pelo diretório instalado e use `sha256sum` ou `shasum -a 256`. Se o plano precisar mudar, registre a razão no brief, revalide pre **antes** de implementar a nova decisão; não reescreva gates retroativamente para transformar falha em sucesso. Saída 0 é consistência estrutural e integridade, não nota artística. Saída 1 = bloqueio estrutural; saída 2 = erro de leitura/configuração. Nenhum agente deve marcar criativo pronto se gate não passou. Ao parar por limite, o registro continua com status paused e checks não avaliados; não execute novas ações só para desbloquear o gate.
