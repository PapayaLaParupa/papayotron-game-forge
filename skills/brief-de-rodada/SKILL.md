---
name: brief-de-rodada
description: Como dirigir uma rodada de desenvolvimento de jogo para ela fechar de verdade - escrever o brief da rodada (tese, rastreio de cada pedido do usuário, números com fonte, causa antes da correção, o que não muda, donos e checkpoints, ordem de corte, critérios da revisão), passar pela objeção, acompanhar os estados e fazer a revisão final contra o gabarito. Vale para qualquer modelo e qualquer jogo. Use sempre que for dirigir, planejar ou revisar uma rodada (brief, direção, packets, diagnóstico, revisão final, nota), quando o Papayotron apontar esta skill no campo "Skill da estrutura", ou quando existir design/R<nn>_RASTREIO.md no projeto, mesmo sem citar a skill.
---

# Brief de rodada

O formato que fez as rodadas dirigidas pelo Fable fecharem, escrito para qualquer diretor seguir. Ele não escolhe modelos nem papéis: funciona com uma equipe de cinco IAs ou com uma só.

## A ideia em uma frase

Quando está inseguro, o diretor sobe de abstração ("dar escala humana", "concentrar calor"), porque frase vaga não pode ser reprovada. O brief que fecha faz o contrário e **desce ao concreto**: metros, arquivo e linha, enquadramento fixo, quem faz o quê, o que trava o quê. Tudo nesta skill serve para impedir a subida.

## Como esta skill se encaixa

- **Substitui, não soma.** Quando a estrutura da rodada vale, o `design/R<nn>_BRIEF.md` é o único documento de direção da rodada: ele toma o lugar dos packets e dos briefs de rodada do `game-protocol` (`R<nn>_PACKETS.md`, `R<nn>_DIRECAO.md`, briefs avulsos). Não escreva os dois. O `MASTER_BRIEF.md` do projeto continua como documento de pilares e arquitetura: o brief da rodada cita o que usa dele e grava lá as decisões novas que valem além da rodada.
- **Papéis.** Use os que o perfil da rodada definir (`.papayotron/modelos-rodada.md` ou o nível do protocolo). Esta skill só pede duas separações, que valem com o mesmo modelo:
  - quem executa não faz a revisão final do próprio trabalho: outro papel, ou um subagente com contexto novo;
  - o brief passa por uma objeção antes de fechar: o papel de debate se houver, senão o próprio diretor numa passada separada (`references/contestador.md`).
- **O app manda nos nomes.** O Papayotron gera o rastreio e confere o brief. A lista de seções que ele cobra fica em Ajustes › Modelos › Estrutura da rodada. Se ela for diferente do molde daqui, **vale a lista do app**, com um título `#` por seção.
- **Ajustável.** As regras abaixo são o padrão validado, não uma camisa de força. Se o usuário mudar a lista de seções ou o texto da diretriz no app, siga o que ele mudou.

## Peso pelo nível

| Nível | O que fazer |
|---|---|
| Normal, Médio | Tese, rastreio e parada. Brief de meia página. |
| Alto até Máximo+++ | Brief completo (`references/molde-brief.md`) e revisão por critério (`references/molde-revisao.md`). |
| Legendary, Master, Master+, Studio | Brief completo, objeção obrigatória, fatia provada antes de estender e revisão com prancha ao lado da referência. |

Rodada de um item só (um bug, um ajuste): o rastreio e a seção de causa bastam.

## Os arquivos (contrato com o Papayotron)

- `design/R<nn>_RASTREIO.md`: o app cria no início, com uma linha por cartão aberto do kanban (os do usuário primeiro), uma linha `F?` por feedback novo em `intel/` e uma linha `O1` para as observações da rodada.
  - Colunas: `ID | Pedido | Onde entra no brief | Como verificar | Estado`.
  - Estados: `aberto`, `feito: <caminho da prova>`, `NÃO AVALIADO: motivo` ou `fora: motivo`.
  - Desmembre cada linha `F?` em `F1`, `F2`… (uma por pedido, com as palavras do usuário) e **apague a linha `F?`**, senão o app a conta como aberta para sempre.
  - Sem o caractere `|` dentro das células. A última coluna é sempre o Estado.
  - Rodada sem o app: crie o arquivo você mesmo, no mesmo formato.
- `design/R<nn>_BRIEF.md`: o diretor escreve antes de qualquer execução, com um título `#` por seção (molde em `references/molde-brief.md`).
- A revisão final vai em `design/reviews/R<nn>_REVISAO.md` (molde em `references/molde-revisao.md`), ou onde o projeto já guarda as revisões.

## O fluxo

1. **Ler as entradas.** O rastreio, cada feedback inteiro (abra as imagens que ele cita), os cartões, a revisão final da rodada anterior, o `LESSONS.md` e as referências do moodboard que a rodada toca. Leia o código onde houver bug: a causa vem do código, não do sintoma.
2. **Medir antes de pedir.** Tire os números das fontes: velocidade e câmera do perfil de movimento, FOV e alturas da imagem de referência, paleta e luminância medidas, métricas da última rodada. Pedido sem medida é chute.
3. **Preencher o rastreio.** Cada linha ganha onde entra no brief (o número da seção ou o ID do item) e como verificar. O que não couber vira `fora: motivo` agora, às claras, e não some.
4. **Escrever o brief**, seção por seção (molde). Rode os testes das 10 regras abaixo antes de dar por pronto.
5. **Objeção.** Passe o brief pelo contestador (`references/contestador.md`). Para cada objeção: aceita (e muda o brief) ou recusada (com o motivo numa linha). Registre as duas no brief.
6. **Executar.** Quem executa marca `feito: <prova>` no rastreio ao terminar cada linha, com o caminho do print, do log ou do teste. Checkpoint de gosto (mapa, look, personagem) vem antes da metade do orçamento.
7. **Revisão final**, por outro papel ou contexto novo, contra os critérios do brief e o rastreio, linha por linha (molde de revisão).
8. **Parada.** A rodada termina quando nenhuma linha estiver `aberto`, ou quando o orçamento acabar. Sobrou orçamento e há linha aberta: volte ao passo 6. "Achei suficiente" não é motivo de parada.

## As 10 regras, com o teste de cada uma

1. **Tese que decide.** Uma frase que resolve um conflito concreto, tirada das referências e das palavras do usuário, com a fonte. Exemplo validado: "ouro segura, preto é cicatriz, óleo é a ferida".
   - *Teste:* pegue dois pedidos que brigam entre si. A tese diz qual vence? Se não diz, é slogan; reescreva.
2. **Nenhum pedido some.** Todo item do rastreio aparece no brief ou está como `fora: motivo`.
   - *Teste:* conte as linhas do rastreio e os itens cobertos. A diferença tem de ser zero.
3. **Número com fonte.** Todo valor diz de onde veio (código com arquivo e linha, medida na referência, palavras do usuário, métrica anterior). Sem fonte, escreva `SUPOSIÇÃO` ao lado.
   - *Teste:* aponte a fonte de cada número. Valor inventado com cara de medido é o pior erro do brief.
4. **Causa antes da correção.** Em bug: a hipótese lida no código e o experimento curto que separa as hipóteses (desligar uma coisa por vez e medir).
   - *Teste:* o brief diz **por que** o defeito acontece, não só o que fazer.
5. **Pronto que outro confere.** Cada item: problema, por que importa, como corrigir (onde mexer e valores de partida), como verificar (número, enquadramento fixo ou teste).
   - *Teste:* um modelo que não leu a conversa consegue dizer, sozinho, se está pronto? Se não, é intenção, não brief.
6. **O que não muda.** O que fica como está, o que está congelado, o que não se corta.
   - *Teste:* o executor sabe o que é proibido refazer ou tocar.
7. **Rodada montada.** Donos de arquivo sem sobreposição, ordem e dependências, checkpoints com o que cada um trava, o que fazer enquanto espera, onde fica o diário de cada frente.
   - *Teste:* duas frentes nunca editam o mesmo arquivo, e toda espera tem uma tarefa.
8. **Prove um quadro antes de estender.** No que depende do gosto do usuário, uma fatia ou uma tomada fixa ao lado da referência, aprovada antes de construir o resto.
   - *Teste:* há um checkpoint de gosto antes da metade do orçamento.
9. **Ordem de corte.** O que sai primeiro se faltar orçamento, e a lista curta do que não se corta.
   - *Teste:* se o orçamento acabar na metade, o executor sabe exatamente o que entregar.
10. **Revisão contra o gabarito.** Os critérios da revisão final ficam publicados no brief. A revisão julga por eles e pelo rastreio, linha por linha, nunca por um recorte que o revisor escolheu.
    - *Teste:* a revisão tem uma linha para cada pedido, e a nota de aderência aos pedidos vem separada da nota técnica.

## Sinais de brief que vai falhar

- Frases de intenção sem número nem dono: "dar escala humana à chegada", "concentrar calor nos lampiões", "variar os recortes".
- O diretor escolhe o próprio escopo e os cartões do usuário ficam de fora sem `fora: motivo`.
- Métrica com escapatória: "≥ 0,13 pelo método X ou medida real explicitada".
- Tudo com o mesmo peso: vinte gates iguais e nenhuma ordem de corte.
- Revisão que aprova "no recorte testado" ou entrega com "gate segue aberto".
- Rodada encerrada com orçamento sobrando e linhas abertas.

Exemplos lado a lado (ruim e bom), tirados de rodadas reais, em `references/exemplos.md`.

## Diretor pela ponte (Codex, Antigravity, OpenCode)

Esses diretores não carregam skills. Quem orquestra copia para o arquivo de tarefa deles, inteiros: esta seção "As 10 regras", o `references/molde-brief.md` (ou o `molde-revisao.md`, se o papel for revisar) e, para o contestador, o `references/contestador.md`. Caminho dos arquivos: a pasta desta skill (normalmente `~/.claude/skills/brief-de-rodada/`; use o caminho absoluto da sua máquina no arquivo de tarefa). Diga no arquivo de tarefa os caminhos do rastreio e do brief da rodada.

## O que nenhuma regra resolve

A qualidade da tese e da leitura da referência é julgamento. Três coisas diminuem o risco: fonte para todo número (regra 3), a objeção antes de fechar e, quando o usuário tiver um diretor de confiança no perfil, deixar a direção com ele.
