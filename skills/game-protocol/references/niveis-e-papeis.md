# Níveis, graus e papéis dos modelos (detalhe)

Resumo no SKILL.md. Aqui ficam a tabela completa e as regras de cada modelo. Master, Master+ e Studio: `niveis-master-studio.md`.

# Eixos e níveis

Há três eixos independentes. Cada um tem quatro níveis básicos, mais os modificadores, o Legendary, o Master e o Studio. Sem pedido explícito, todos estão em **Normal**.

| Eixo | Pergunta que responde |
| --- | --- |
| Complexidade | Com quanto planejamento e revisão construir um projeto novo? |
| Polimento | Como tornar muito melhor o que já existe? |
| Expansão | O que deveria existir neste projeto que ainda não existe? |

Níveis: **Normal**, **Médio**, **Alto**, **Máximo**. Sonnet, Opus ou Fable não são nomes de nível: se o usuário escrever um deles no lugar do nível (ex.: "Polimento: Opus"), pergunte qual nível ele quer. O modelo Claude Fable 5.2 só entra nos níveis **Legendary** (executa tudo), **Master** e **Studio** (planeja e revisa).

Acima de Máximo existem três **modificadores de esforço**, só no Claude Code: **Máximo+** (esforço xhigh), **Máximo++** (esforço max) e **Máximo+++** (ultracode: orquestração automática de workflows com muitos subagentes). Dividem o trabalho como o Máximo (Opus executa tudo); mudam só o esforço de raciocínio e o gasto. Detalhes e regras de custo em `references/levels.md`.

**Legendary** é o Máximo com o **Fable 5.2 no lugar do Opus**: Fable planeja, executa tudo e revisa em passe separado, com as mesmas regras, ciclos, gates e regra de parada do Máximo. Motivo: o Fable 5.2 em esforço alto tem a mesma capacidade do Opus 5.5 em esforço max por cerca de metade do custo. Três graus de esforço:
- **Legendary:** Fable 5.2 em esforço **high** (alto).
- **Legendary+:** Fable 5.2 em esforço **xhigh**.
- **Legendary++:** Fable 5.2 em esforço **max**.

Roda com a sessão em Fable 5.2 (no Claude Code, `/model` e `/effort`; xhigh e max só no Claude Code). Se a sessão não estiver em Fable, diga uma vez: "Este nível pede o Fable 5.2 como modelo da sessão (esforço <high | xhigh | max>). Troque o modelo e responda 'continuar'." Subagentes executores e o revisor em passe separado também em Fable 5.2; Sonnet, Haiku e Opus não entram. O grau Agressivo combina normalmente (ex.: "Polimento: Legendary+, Agressivo").

No topo ficam o **Master** (Fable 5.2 é o agente criativo e arquiteto; Opus 5.5 executa), o **Master+** (o Master em que o Fable também põe a mão no que o Opus executa no Alto: animações, modelos de destaque e bloqueios) e o **Studio** (o Master com o Opus em ultracode: Fable dirige um estúdio de vários Opus em paralelo). Regras completas em `niveis-master-studio.md`.

Ordem: Normal < Médio < Alto < Máximo < Máximo+ < Máximo++ < Máximo+++ < Legendary < Legendary+ < Legendary++ < Master < Master+ < Studio.

## Grau: Normal ou Agressivo (Polimento e Expansão)

Polimento e Expansão têm, além do nível, um **grau**. O nível diz quem faz e com quanto rigor; o grau diz **até onde o trabalho pode ir**. Sem pedido explícito, o grau é **Normal**. Complexidade não tem grau.

| Grau | Polimento | Expansão |
| --- | --- | --- |
| **Normal** | Melhora o que existe por ordem de impacto, preservando o projeto (`polish.md`). | O fluxo padrão de `expansion.md`. |
| **Agressivo** | Reconstrói do zero o que estiver fundamentalmente errado (até o jogo inteiro, se preciso) e faz ajuste finíssimo em **todos** os assets, mapas, mecânicas, UI e áudio (`polish.md`, seção "Polimento Agressivo"). | Expande o jogo em todas as direções com conteúdo completo: mais fases ou capítulos (4 fases viram 5 ou 6), regiões, chefes, progressão, história e replay, com meta de **horas novas de jogo** (`expansion.md`, seção "Expansão Agressiva"). |

- Como pedir: "Polimento: Alto, Agressivo", "Expansão Agressiva: Máximo", "Expansão: Master, Agressivo". O grau combina com qualquer nível; "Polimento Agressivo" sem nível usa o nível Normal (sugira em uma frase Alto ou acima, que rendem mais nesse grau, mas siga o pedido).
- Só use Agressivo quando o usuário escrever. Como o nível, vale só para o eixo, a etapa e o projeto em que foi pedido.
- Em qualquer grau, todo Polimento inclui o **Passe de assets e cena** (`passe-assets-cena.md`).

## Tabela de todos os níveis

| Nível | Planeja e dirige | Executa | Revisa e aprova | Esforço / modo | Onde roda |
| --- | --- | --- | --- | --- | --- |
| Normal | Sonnet (Opus só se o projeto for grande ou ambíguo) | Sonnet | revisor com nota ≥ 8 | padrão da sessão | qualquer ambiente |
| Médio | Opus, em 2 ou 3 auditorias concentradas | Sonnet, em execution packets | Opus | padrão | qualquer (Opus por subagente ou troca de modelo) |
| Alto | Opus, desde a direção | Sonnet; Opus nas animações e nos bloqueios | Opus | padrão | Claude Code recomendado |
| Máximo | Opus | Opus, tudo | Opus, em passe separado | padrão | sessão em Opus |
| Máximo+ | Opus | Opus | Opus | xhigh | Claude Code |
| Máximo++ | Opus | Opus | Opus | max | Claude Code |
| Máximo+++ | Opus | vários Opus em paralelo | Opus | ultracode + xhigh | Claude Code |
| **Legendary** | Fable 5.2 | Fable 5.2, tudo | Fable 5.2, em passe separado | high | sessão em Fable 5.2 |
| **Legendary+** | Fable 5.2 | Fable 5.2, tudo | Fable 5.2, em passe separado | xhigh | Claude Code, sessão em Fable 5.2 |
| **Legendary++** | Fable 5.2 | Fable 5.2, tudo | Fable 5.2, em passe separado | max | Claude Code, sessão em Fable 5.2 |
| **Master** | **Fable 5.2**, depois da discussão criativa com o Opus | Opus, tudo | **Fable 5.2** (nota, aderência ao moodboard, pontos a melhorar) | esforço da sessão (mais, só se o usuário pedir) | Claude Code, Fable como subagente |
| **Master+** | **Fable 5.2**, depois da discussão criativa com o Opus | Opus no resto; **Fable 5.2** nas animações, nos modelos e assets de destaque e nos bloqueios | **Fable 5.2**, em passe separado | esforço da sessão (mais, só se o usuário pedir) | Claude Code, Fable como subagente |
| **Studio** | **Fable 5.2**: discussão, frentes, contratos e ordem de integração | vários Opus em paralelo (ultracode) | **Fable 5.2** (por frente + nota de coesão) | ultracode + xhigh | Claude Code, Fable como subagente |

Em Master e Studio, **Fable nunca executa**: só lê, avalia e escreve documentos de direção. Sonnet e Haiku não entram. No Legendary é o contrário: Fable faz tudo, inclusive executar, e Opus não entra. No Master+, Fable executa só as frentes da seção "Nível Master+" de `niveis-master-studio.md`; o resto continua com o Opus.

## Master, Master+ e Studio em cada eixo

Ver `niveis-master-studio.md`.

# Papéis dos modelos

- **Sonnet 5.5, sessão principal:** executor padrão. Programa, depura, pesquisa, usa terminal e navegador, produz conteúdo, integra e testa.
- **Opus 5.5:** diretor e revisor. Planeja trabalhos grandes e ambíguos, define metas de qualidade, joga e avalia, faz revisão adversarial e resolve bloqueios. No Claude Code, entra pelos subagentes `game-reviewer` (somente leitura) e `opus-builder` (executa). No Master e no Studio, Opus vira o executor.
- **Fable 5.2:** no **Legendary**, ocupa o lugar do Opus do Máximo: planeja, executa tudo e revisa em passe separado. No Master, no Master+ e no Studio, é o agente criativo e arquiteto do projeto: direção criativa, arquitetura, planejamento, revisão e pontuação. **No Master e no Studio, Fable nunca executa** (no Master+, só as frentes da seção "Nível Master+" de `niveis-master-studio.md`): não escreve nem edita código, cenas, assets ou arquivos do jogo, não roda builds nem gera assets. A única coisa que Fable escreve são os documentos de direção (`design/MASTER_BRIEF.md`, a curadoria do moodboard em `design/refs/REFS.md`, as decisões de conciliação em `design/zones/<zona>/ZONE.md` e as revisões). Se uma correção parecer "rápida demais para delegar", ela ainda vai para o Opus.
- **Haiku 4.5:** opcional, só para tarefas triviais e mecânicas (formatação, conversões). Na dúvida, use Sonnet. Não entra no Master nem no Studio.

Troca de modelo, sem fingir:
- Delegar a um subagente é uma troca real. Informe em uma linha qual subagente está usando.
- Se não houver subagentes (chat comum, Cowork sem suporte) e o checkpoint pedir Opus, diga uma vez: "Este checkpoint pede Opus. Troque o modelo na conversa e responda 'continuar'." Se a sessão já estiver em Opus, faça você mesmo.
- Nunca anuncie uma troca que não aconteceu. Não faça longas explicações sobre roteamento.
