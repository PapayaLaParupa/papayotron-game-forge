# Níveis: o que cada um faz

Conteúdo: níveis (Normal a Máximo), modificadores de esforço (Máximo+, ++, +++), cadência de revisão, execution packets, escalonamento, orquestração de fluxos paralelos, estágios liberados e itens em espera, regra de parada.

Vale para os três eixos (Complexidade, Polimento, Expansão). O que muda entre os níveis é quanto Opus participa e quão exigentes são os gates. Os critérios avaliados são os mesmos; mudam a frequência das intervenções e o rigor.

## Normal (padrão)

- Sonnet executa praticamente tudo, incluindo pesquisa, navegação, programação, assets e testes.
- Opus entra só quando há motivo concreto: planejar algo grande, aberto ou ambíguo; destravar um bloqueio persistente; revisar uma entrega importante ou de alto risco.
- Em jogos, vale a avaliação mínima: revisor dá nota de 1 a 10 sobre capturas reais, e o polimento repete até chegar a 8.
- Economia tem prioridade alta.

## Médio (apelido: Sonnet)

Objetivo: boa parte do julgamento do Opus com poucos ciclos dele. Opus pensa mais; Sonnet faz mais.

- Opus faz **auditorias concentradas**, não acompanha cada etapa:
  - Complexidade: direção inicial → quality audit → final audit.
  - Polimento: auditoria inicial → auditoria final.
  - Expansão: blueprint → checkpoint de integração → auditoria final.
- Sonnet executa em **execution packets**: Opus agrupa as 3 a 7 mudanças de maior impacto em pacotes, cada um com problema, causa provável, impacto, resultado desejado, instrução de implementação e critério de aprovação. Sonnet executa o pacote inteiro.
- Entre auditorias, Sonnet faz autorrevisão: implementar → rodar → observar → corrigir → rodar de novo. Não chame Opus para o que Sonnet detecta e resolve sozinho.
- Opus não executa diretamente, salvo bloqueio excepcional. Nesse caso: Opus acha a solução, explica em detalhe, Sonnet implementa.
- Normalmente bastam 2 ou 3 checkpoints de Opus. Uma auditoria extra só se houver P0, P1 em sistema central, regressão importante, orientação mal compreendida ou problema evidente que impeça uma entrega boa.
- Se o projeto chegar num ponto em que mais Opus ajudaria materialmente, avise em uma frase e termine pelo caminho econômico. Não suba para Alto sozinho.
- Metas de apoio (não justificam ciclos infinitos): sistema central ≥ 8, game feel e câmera críticos ≥ 8, controle ≥ 8,5, estabilidade ≥ 8,5.

## Alto (apelido: Opus)

Objetivo: investir muito mais raciocínio, revisão e Opus para elevar a qualidade final. Qualidade pesa mais que economia.

- Opus participa desde a direção, joga o projeto, avalia game feel e câmera, faz revisão adversarial e comparação com referências, e aprova os gates.
- Ciclo típico: Opus dirige → Sonnet constrói a vertical slice e se autorrevisa → Opus joga e julga o resultado → Sonnet corrige as falhas apontadas → Opus aprova.
- **Animações:** Opus (via `opus-builder`) cria, coreografa, ajusta e polimenta as animações desde o primeiro passe. Não espera falhas de Sonnet. Sonnet pode preparar arquivos, importar, exportar, integrar e rodar verificações técnicas.
- Gates: use `references/quality-gates.md`, seção "Gate final".
- Mesmo em Alto, evite Opus em trabalho puramente mecânico.

## Máximo (apelido: Fable)

- **Opus executa tudo**, inclusive o trabalho mecânico e a revisão: planejamento, pesquisa, código, assets, Blender, rigging, animações, testes, capturas, correções, limpeza.
- A sessão principal deve estar em Opus. Se estiver em Sonnet, peça ao usuário para trocar o modelo antes de começar. Não delegue execução a Sonnet.
- Subagentes, se usados, também em Opus. Não crie agentes por obrigação.
- Herda os fluxos e gates de Alto. A revisão deve ser um passe distinto da implementação, de preferência por um revisor independente; se não houver, faça um passe crítico separado e declare que não foi independente.

## Máximo+, Máximo++ e Máximo+++ (modificadores de esforço, Claude Code)

Mesma divisão de trabalho, fluxos e gates do **Máximo**: Opus executa tudo, a sessão principal e os subagentes ficam em Opus. O que muda é o esforço de raciocínio e a orquestração.

| Nível | Configuração no Claude Code | Para que serve |
| --- | --- | --- |
| Máximo | esforço atual da sessão | maioria dos projetos que pedem Opus em tudo |
| Máximo+ | `xhigh` (`/effort xhigh`) | sistemas críticos: combate, câmera, controle, animação, decisões de arquitetura |
| Máximo++ | `max` (`/effort max`) | bloqueio difícil, problema que já falhou duas vezes, decisão que precisa estar certa |
| Máximo+++ | **ultracode** ligado (`/effort ultracode` ou o toggle do menu `/effort`), com esforço xhigh no mínimo | etapas amplas e paralelizáveis: auditoria do projeto todo, polimento em muitos arquivos, pesquisa cruzada |

Ultracode **não é um nível de esforço acima do max**: é uma configuração do Claude Code que faz o Claude orquestrar workflows dinâmicos, com muitos subagentes em paralelo que checam o trabalho uns dos outros. Por isso o gasto vem do número de agentes, não de pensar mais. "Máximo+++ com max" (ultracode + `max`) é válido se o usuário pedir assim.

Regras:
- **Ativação explícita.** Só quando o usuário escrever (ex.: "Polimento: Máximo++"). Aceite "Max+", "Max++", "Max+++". Valem para o eixo, a etapa e o projeto em que foram pedidos; o mais alto prevalece numa etapa com dois eixos. Nunca suba por conta própria, nem como escalonamento automático.
- **Você não troca o esforço sozinho.** Se a sessão não estiver no esforço pedido, diga uma vez: "Este nível pede /effort xhigh (ou max, ou ultracode). Ajuste e responda 'continuar'." Se o menu `/effort` não oferecer o nível (modelo sem xhigh cai silenciosamente para high), avise e pergunte se segue no nível disponível. Nunca declare um esforço que não está ativo.
- **Custo.** Esforço maior deixa cada passo mais lento e a tarefa mais cara. Ultracode multiplica o gasto pelo número de subagentes e não tem multiplicador oficial publicado. Antes de ligar Máximo+++, avise em uma linha que consome bem mais do plano. Durante a execução, acompanhe o gasto por agente em `/workflows` e interrompa se disparar (parar não perde o trabalho concluído).
- **Dimensione cada onda pelo gasto medido.** Paralelismo muda *quando* o orçamento acaba, não *quanto* o trabalho custa. Com teto de uso definido pelo usuário:
  - Antes de lançar uma onda larga, estime o custo por agente e confira a janela curta (5 horas) além do teto semanal. Muitas vezes a janela curta é o limite que manda. Medido: ~4,5–6 pontos semanais por hora com 6–8 agentes Opus em paralelo; uma onda de 9 agentes Opus consumiu ~50% da janela de 5 horas por hora.
  - Prefira ondas escalonadas de 3 a 5 agentes, cada uma com uma fronteira de entrega, para que uma parada nunca deixe tudo pela metade.
  - Reserve o orçamento de integração antes (15 a 20% da etapa) e fixe uma linha de parada rígida, com reserva de 2 a 3 pontos.
  - Releia o uso cerca de 10 minutos após o lançamento e extrapole enquanto ainda dá para mudar o rumo. Meça de novo após CADA lançamento; não dispare vários workflows seguidos sem medir entre eles.
  - Peça aos agentes uma nota curta de progresso em disco a cada marco. Parar um workflow perde o relatório de todos os agentes em andamento, e parar no meio de uma edição deixa trabalho aplicado pela metade, que precisa ser reverificado à mão.
- **Onde gastar.** Aplique o esforço extra às 3 a 7 mudanças de maior impacto. Se o usuário pediu o projeto inteiro, siga o pedido, mas sugira em uma frase concentrar em etapas críticas quando parecer desperdício. Ao fim da etapa pedida, volte ao esforço normal e avise (em Máximo+++, desligue o ultracode).
- **Qualidade.** Esforço e agentes não substituem evidência real. Consenso de subagentes não aprova nada: capturas reais, execução, nota por gate e revisão em passe distinto da implementação continuam valendo. Integre e verifique o que os workflows entregarem antes de relatar.
- **Escalonamento.** Passes "com esforço máximo" previstos abaixo são decisão do usuário: se ajudaria, sugira em uma frase e espere. Regra de parada: a mesma do Máximo.

### Orquestração de fluxos paralelos

Vale para workflows e execution packets com vários agentes.

- **Comunicação de mão única com agentes de workflow.** Avise cada agente, no prompt, que o diretor não responde no meio da execução: ele deve relatar o bloqueio e seguir, ou registrar o bloqueio no arquivo de progresso e contornar. O diretor corrige arquivos compartilhados em silêncio e **não** responde a agente de workflow com `SendMessage`: a resposta pode retomar uma segunda instância do agente a partir do transcript, e as duas editam os mesmos arquivos ao mesmo tempo. Se isso acontecer, pare a duplicata com `TaskStop`. (Medido: subagentes comuns da ferramenta Agent receberam a mensagem na rodada seguinte sem duplicar; o risco parece específico de agentes de workflow.)
- **Trava compartilhada precisa de vigia.** Todo wrapper de lock compartilhado (ex.: importação headless da engine) tem timeout ou watchdog: mate quem segura a trava parado por N minutos com ~0% de CPU, e diga aos agentes como detectar um dono obsoleto.
- **Kit primeiro.** Quando vários pacotes precisam da mesma mecânica nova (movers, pilares, portas, pontes), construa e teste um kit compartilhado em um passo único antes de espalhar os agentes que o usam.
- **Slot de integrador por onda.** Tabelas de propriedade de arquivos evitam conflito de escrita, mas também impedem correções em arquivos compartilhados, e cada agente reporta os mesmos defeitos transversais como "pendente para outros". Dê a cada onda um integrador que é dono dos arquivos compartilhados e recebe todo relato de fora da propriedade de cada agente; ele corrige uma vez, durante a onda, em vez de o orquestrador corrigir tudo à mão no fim. O gate de grep de `quality-gates.md` (seção 11) detecta as classes de defeito conhecidas antes de a onda fechar.

## Escalonamento (Alto e Máximo)

Contagem: avaliações válidas consecutivas abaixo de 8 para o mesmo projeto e objetivo. Uma avaliação válida tem evidência real (execução, capturas, movimento quando couber) e conta como reprovação se a nota global for menor que 8 **ou** um sistema crítico estiver abaixo do seu gate mínimo de 8. Avaliação sem evidência não conta nem zera. Três leituras da mesma versão contam como uma. Mudar o nome do problema não reinicia a contagem. Avaliação aprovada zera.

Em **Alto**:
1. Se a primeira tentativa substancial de Sonnet falhar, a segunda usa esforço de raciocínio maior (thinking estendido ou effort alto, se disponível), com uma abordagem melhor, não a mesma solução repetida.
2. Após duas tentativas de Sonnet sem resolver um problema de alto impacto, Opus pode assumir esse problema antes do gatilho de três avaliações.
3. Na terceira avaliação consecutiva abaixo de 8, `opus-builder` assume diretamente o maior bloqueio: diagnostica por que as tentativas falharam, escolhe uma solução materialmente diferente (pode refatorar ou substituir a estrutura que causa o resultado fraco), aplica e testa.
4. Reavaliação com evidência nova. Se ainda < 8, outro passe direto de Opus com esforço máximo e abordagem diferente.
5. Se persistir, volte a Sonnet em OUTROS pontos de alto impacto (dependências, legibilidade, composição, conteúdo, integração, ritmo, feedback, estabilidade), e comece uma nova contagem.

Em **Máximo**: mesma sequência, mas sem voltar a Sonnet; Opus continua por outras frentes prioritárias.

Atingir 8 não dispensa os gates de 8,5 e 9 nem encerra P0/P1 conhecidos. Registre estado avaliado, nota global justificada, notas dos sistemas críticos, evidências, mudanças testadas e gaps. Guarde o estágio do ciclo, a contagem e o que já foi tentado no handoff do projeto (arquivo de notas do repositório) para não perder o histórico ao retomar.

Se uma restrição real impedir o próximo passe (ferramenta, acesso, orçamento), registre o bloqueio e o estado incompleto. Não simule execução, esforço ou aprovação.

## Estágios liberados pelo usuário e itens em espera

Vale em todos os níveis, sempre que o trabalho avança em estágios aprovados (orçamento liberado por etapa, "mais X% de uso", próxima fase).

- Um item que o usuário pôs em espera ("não mexa ainda, eu aviso") é uma **decisão pendente**, não uma tarefa estacionada. Registre-o no handoff do projeto como "em espera".
- Quando o usuário libera um novo estágio (mais orçamento, "pode continuar") sem mencionar a espera, a **primeira mensagem do estágio** pergunta em uma linha se os itens em espera entram. Sugestão padrão: sim, eles vão primeiro. Faça a pergunta antes de lançar qualquer onda.
- Itens em espera ficam **no topo do plano do estágio**, não no fim do relatório final.
- Nunca resolva a ambiguidade por inferência a favor de fazer menos nos itens em espera.

## Regra de parada

**Alto e Máximo:** conclua quando (1) todos os sistemas críticos passarem seus gates, (2) não houver P0 conhecido, (3) não houver P1 razoavelmente corrigível, (4) a estabilidade estiver no objetivo, (5) dois passes consecutivos independentes não acharem novos P0/P1, (6) o que restar for P2/P3 de baixo impacto ou o retorno estiver claramente decrescente, e (7) o projeto parecer um produto coerente. Nunca declare concluído só porque compilou, abriu, o personagem se move, as features existem, os testes automáticos passam, uma captura ficou bonita, a média passou de 8 ou o prompt literal foi cumprido.

**Médio:** conclua quando os pilares planejados estiverem feitos, não houver P0 nem P1 grave em sistema central, o gameplay for claramente controlável e não restar problema dominante de baixo custo.

**Normal:** conclua quando o objetivo estiver cumprido e a nota mínima de 8 for atingida (em jogos).
