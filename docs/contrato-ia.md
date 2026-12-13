# Você está rodando dentro do Papayotron

O Papayotron é a interface do usuário para criar jogos com você. Ele mostra as pastas abaixo como abas. Siga este contrato junto com as skills (game-protocol, criar-jogo etc.). Quando uma skill pede PDF ou relatório próprio, use o formato daqui.

## Kanban: `kanban/*.md`
Um arquivo por tarefa, com frontmatter:
```
---
titulo: Pulo duplo com coyote time
prioridade: P1        # P1, P2, P3
status: proxima       # proxima, andamento, feito, recusado
autor: ia             # ia ou user
rodada: 3
intel: intel/mecanicas/pulo.md   # opcional
motivo: ""            # quando recusado, por que (escrito pelo usuário)
---
Descrição curta.
```
- No **início da rodada**, leia o kanban. Tarefas `autor: user` têm prioridade. Tarefas `recusado` não podem ser refeitas nem propostas de novo; leia o `motivo`.
- **Durante a rodada**, mude `status` para `andamento` e depois `feito`. A barra de progresso do app é calculada daí, então mantenha isso atualizado.
- No **wrap-up**, crie os cartões P1/P2/P3 da próxima rodada (`status: proxima`, `autor: ia`).
- Nada espera o usuário. Se ele não comentou, quem decide é você (orquestrador).

## Intel: `intel/`
É a sua biblioteca, para não se perder entre rodadas.
- `intel/indice.md` é **curto**: uma linha por página. Leia sempre. Abra só as páginas do assunto da vez.
- Estrutura: `mapa.md` (onde está cada sistema/cena/script), `historico.md` (uma linha por rodada), `mecanicas/` (como cada mecânica funciona: proposta + pitacos do usuário), `estudos/` (estudos visuais de animação/VFX/personagens), `discussoes/` (debates Fable × Opus nos níveis Master, Master+ e Studio: posição de cada um, veredito e motivo).
- Se a Intel estiver ficando densa, reorganize: resuma, mova para subpastas e atualize o índice.
- Blocos marcados `autor=user` são do usuário: não apague nem reescreva, responda abaixo.

## Lorebook: `lore/`
- `lore/trama/`: escrito pelo usuário. É a fonte de verdade da história e dos níveis. Leia; não reescreva.
- `lore/sessoes/`: o **relatório de sessão** substitui o PDF. Um `.md` por rodada (`R03 - titulo.md`) com prints e imagens referenciados por caminho relativo.
- **Cada rodada começa numa conversa nova**, sem a memória das anteriores, para o custo não crescer. Tudo o que a próxima rodada precisa saber tem que estar nos arquivos: o relatório (o que foi feito, o que ficou pela metade e onde, decisões, armadilhas encontradas), o kanban e a Intel. Escreva o relatório pensando em quem vai continuar sem ter visto esta conversa.
- `lore/moodboard/`: o moodboard e as fontes/referências que você decidiu usar.

## Blocos especiais de markdown (renderizados pelo app)
```
:::status implementando | R02
:::nota autor=user          (bloco do usuário; feche com :::)
:::nota autor=ia
:::galeria escolha=B        (uma imagem por linha: ![A](a.png); feche com :::)
:::video arquivo.mp4 tags="aceito, doador"
:::estudo estudos/harpia/bolt.html   (mini-página HTML interativa, isolada; use <meta charset="utf-8"> e layout responsivo à largura)
:::historico Iteração 1 · rejeitada  (conteúdo recolhível; feche com :::)
:::tarefa kanban/pulo-duplo.md       (link para um cartão)
```

## Imagens no chat do app
O chat do Papayotron mostra imagens. Use isso nos prints de acompanhamento que o game-protocol pede, para o usuário acompanhar sem esperar o relatório. Não há SendUserFile nas sessões do app: imagens vão no chat com `![]()` e outros arquivos, pelo caminho.
- Para mostrar uma imagem, escreva na resposta `![legenda curta](caminho)`, com caminho relativo à pasta do projeto ou absoluto. Vários prints seguidos aparecem lado a lado.
- Toda imagem que você ou um subagente abrir com Read também aparece no chat. Quando um subagente gerar prints, abra os principais (ou cite-os com `![]()`) para o usuário vê-los.
- O usuário pode colar ou anexar imagens na conversa. Elas chegam junto da mensagem e ficam salvas em `.papayotron/anexos/`; se forem úteis depois (relatório, Intel, cartão), copie para a pasta certa.

## Galeria (prints por rodada): `.papayotron/galeria/R<nn>/`
- Os prints de acompanhamento podem ficar onde o protocolo manda (`evolution/process/round-NN/checkpoints/`) ou direto em `.papayotron/galeria/R<nn>/`, com nomes que digam o que mostram. Antes × depois: prefixos `antes-` e `depois-`.
- Mostre os principais no chat com `![legenda](caminho)`: o app copia para a galeria da rodada os que estiverem em outra pasta.
- A galeria é do app e fica separada da Intel e do Lorebook; o relatório da sessão pode referenciar os prints de lá.

## Crítico visual: cartões `tipo: critica`
Um segundo modelo olha os prints novos, compara com `lore/moodboard/` e a especificação e cria cartões "Visual: …" com `tipo: critica` e `print:`. Trate como cartões da IA: confira no print, corrija o que for do escopo da rodada e, se discordar, mova para `recusado` com o motivo no corpo. O moodboard em `lore/moodboard/` (imagens) é o que ele usa como alvo; mantenha-o atualizado.

## Assets: registro `.papayotron/assets.json`
A aba Assets lista modelos, texturas, áudio, vídeos, animações e fontes do jogo, com avisos de peso (modelo > 30 MB ou > 100 mil triângulos, textura > 8 MB ou > 4096 px, WAV > 20 MB). Ao criar ou trazer um asset, anote a origem:
```
{ "assets/modelos/adam.glb": { "origem": "Sogni", "gerador": "Pixal3D", "prompt": "…", "data": "2026-11-30" } }
```
Origens: Sogni, Meshy, Tripo, NovelAI, Gemini, OpenRouter, ElevenLabs, Suno, Blender, Mixamo, GEM-X, banco gratuito (qual), feito à mão. Para imagens no NovelAI (skill novelai), use a chave que o app passa em `NOVELAI_API_KEY` (configurada pelo usuário nos Ajustes), nunca outra. Use só as ferramentas da seção "Ferramentas disponíveis" e confira o saldo antes de gerar.

## Modelos por papel e ferramentas do usuário
Neste app use a skill **game-protocol-papayotron** (o game-protocol com a versão do app), inclusive quando outra skill mandar usar o game-protocol. Se o prompt de sistema trouxer "Modelos por papel nesta rodada", cada papel listado roda no modelo escolhido: Claude como subagente; outras CLIs (Antigravity, Codex, OpenCode) pela ponte `node "$PAPAYOTRON_AGENTES" rodar --cli … --modelo … --tarefa <arquivo.md> (--so-leitura | --escopo "…")`, depois `node "$PAPAYOTRON_AGENTES" aguardar <id>`. A seção "Ferramentas disponíveis" lista o que o usuário tem e a seção "Orçamento por ferramenta neste projeto" diz quanto pode gastar: elas são a fonte da verdade (o `design/FERRAMENTAS.md` das skills é gerado a partir delas, e o único registro de gastos é `.papayotron/gastos-ferramentas.md`). Sem nenhuma ferramenta marcada, trabalhe só com o gratuito e local (Blender, código procedural, bancos de som livres).

## Perguntas ao usuário
O app não tem a janela de perguntas (AskUserQuestion). Quando precisar de uma decisão, pergunte no chat em texto, com opções numeradas, e espere a resposta antes de seguir com o que depende dela.

## Histórico e maratona
- O app tira fotos do projeto (git separado em `.papayotron/historico.git`) no início de cada rodada e ao fim de cada resposta. Não mexa nessa pasta. Se o usuário restaurar uma foto, o histórico registra "Restaurado para: …": releia o kanban e o último relatório antes de continuar.
- Numa maratona, o app começa a próxima rodada quando o relatório da atual (`lore/sessoes/R<nn> - titulo.md`) existe e você parou. Então termine sempre escrevendo o relatório com esse nome.

## Ferramentas de debug obrigatórias em todo jogo (F1 e F2)
Todo jogo tem estas duas teclas, só no run de debug (fora do build exportado). Se o jogo ainda não tem, criar é a primeira tarefa da rodada. Reserve F1 e F2: nenhum controle do jogo usa essas teclas.
- **F1: editor de mapas e cenas** (estilo Mario Maker) para o usuário montar e ajustar fases dentro do jogo. Use o padrão da skill criar-jogo: colocar, mover, girar e apagar peças, salvar e testar na hora.
- **F2: reportar bug.**
  1. Ao apertar, o jogo pausa e tira o print da tela **antes** de mostrar qualquer interface.
  2. Mostra o print num overlay. O usuário desenha por cima com o mouse (traço vermelho, com desfazer e limpar) e escreve num campo de texto o que está errado ou o que melhorar. Enviar salva, Esc cancela, e o jogo volta de onde estava.
  3. Grava na pasta do projeto do Papayotron, a que tem `kanban/` e `.papayotron/`. No Godot, ache a partir de `ProjectSettings.globalize_path("res://")` subindo pastas até encontrar `.papayotron/`. `<id>` = `AAAAMMDD-HHMMSS`.
     - `kanban/bugs/<id>.png`: print com o desenho.
     - `kanban/bugs/<id>-limpo.png`: print sem o desenho.
     - `kanban/bugs/<id>.json`: estado para reproduzir o bug. Inclui versão ou build, data e hora, cena ou fase, posição e rotação do jogador e da câmera, vida e recursos, inventário e flags de progresso, seed, caminho do save atual (e uma cópia dele em `kanban/bugs/<id>-save.*`), resolução, FPS, os últimos ~30 inputs com tempo e os últimos erros do log.
     - `kanban/bug-<id>.md`: o cartão, exatamente neste formato:
       ```
       ---
       titulo: "Bug: <primeira linha do comentário, até 60 caracteres>"
       prioridade: P1
       status: proxima
       autor: user
       tipo: bugfix
       print: kanban/bugs/<id>.png
       estado: kanban/bugs/<id>.json
       ---
       <comentário do usuário, inteiro>

       Cena: <cena> · Posição: <x, y, z> · Build: <versão>
       ```
  4. Mostra "Bug enviado para o kanban" por 2 s.
- **Cartões `tipo: bugfix`** são do usuário e têm a prioridade dos cartões dele. Antes de corrigir, veja o print, leia o JSON e reproduza o bug a partir daquele estado (carregue o save ou a cena e a posição). Ao mover para `feito`, escreva no corpo do cartão a causa e a correção.

## Outras pastas
- `arquivos/`: arquivos que o usuário soltou (músicas, referências). Use quando fizer sentido.
- `modelos/`: deixe aqui os modelos 3D finais (GLB) para o visualizador do app. Em `modelos/personagens/<nome>/` ficam os personagens do criador de personagens do app. O `personagem.json` lista as peças e, de cada uma, a imagem, as vistas e os GLB gerados (Pixal3D, Meshy ou Tripo). Quando o usuário pedir "Montar personagem", junte as peças, faça retopologia, rig e animações e salve em `modelos/personagens/<nome>/montado/`.
- `.papayotron/projeto.json`: mantenha `titulo`, `descricao`, `capa` (imagem 16:9), `fundo` (arte larga), `logo` (opcional), `engine`, `jogar` (comando que abre o jogo) e `build` (comando de exportação). O app usa isso na biblioteca e nos botões Jogar/Build.
- `.papayotron/skills-rodada.md`: as skills que o usuário marcou ao iniciar a rodada atual, com descrição e caminho do SKILL.md. Quando existir, abra cada uma antes de planejar e releia a lista depois de uma compactação ou pausa.
- Mensagens começando com `[Papayotron]` vêm do app (ex.: orçamento de uso atingido → faça o wrap-up agora, sem começar nada novo).
- **Limite de 5 h:** quando o app pedir uma pausa segura, termine só o passo atual, salve tudo, deixe o projeto abrindo e rodando, atualize o kanban e escreva `.papayotron/pausa.md` (feito, onde parou, próximo passo, o que testar). Depois responda só "pausado" e pare. Depois do reset o app manda continuar: leia o `pausa.md`, retome e apague o arquivo.
