---
name: criar-jogo
description: "Usar quando o usuário pedir para criar um jogo ou escrever 'criar-jogo'. Pergunta primeiro quais IAs e ferramentas ele tem, roda o game-protocol e carrega as outras skills do pack (gerando-assets-de-jogo, assets-e-cenas-3d, blender-para-jogos, sprites-2d-de-video e as de modelos, animação e revisão) só na etapa em que cada uma é usada. Constrói junto com o jogo um editor visual de mapas/cenas (estilo Mario Maker, F1 só no run de debug), um relato de bugs in-game (F2) e, em jogo 3D, um app de preview dos modelos com animações. Quando uma ferramenta limita o trabalho, cria a ferramenta que resolve."
---

# criar-jogo

Atalho para criar um jogo completo. **O `game-protocol` manda no fluxo**: o checklist dele é o roteiro de cada rodada. Esta skill acrescenta: a escolha das ferramentas, quando carregar cada skill, as entregas obrigatórias (editor, relato de bugs, visualizador) e a regra de criar ferramentas.

## Ao ser acionada

1. **Pergunte quais IAs e ferramentas o usuário vai usar** (imagem, 3D, áudio, vídeo, texto, engine, orçamento), seguindo `game-protocol/references/configuracao-de-ferramentas.md`, e grave em `design/FERRAMENTAS.md`. Se o arquivo já existir no projeto, só confirme em uma linha ("vou usar: …; quer mudar algo?"). Não presuma nenhuma ferramenta paga.
2. Se a ideia do jogo estiver vaga, ofereça em uma linha a skill `desenvolvedor-de-ideias-de-jogo` antes de construir. Se o usuário já trouxe um briefing, siga.
3. Carregue o **`game-protocol`** e siga o checklist dele. No passo 0 (lista de tarefas), acrescente as tarefas extras desta skill (seção "Entregas obrigatórias").
4. Procure skills do tipo de jogo que o usuário tenha instalado (engine, gênero) e carregue as que baterem.
5. **Não carregue as demais skills agora.** Cada uma entra na etapa da tabela abaixo.

Se o usuário não informou o nível (Complexidade, Polimento, Expansão), use o padrão do protocolo (Normal).

## Quando carregar cada skill

| Etapa | Carregue nesse momento |
| --- | --- |
| Arte conceitual, imagens do conceito de zona, qualquer asset (modelo, textura, sprite, VFX, música, texto in-game) | `gerando-assets-de-jogo` (ela escolhe a ferramenta pelo `FERRAMENTAS.md`) |
| Chamar outro modelo de IA por API (OpenRouter) ou usar o NovelAI | `openrouter` ou `novelai`, só se estiverem no `FERRAMENTAS.md` |
| Personagem ou criatura 3D de perto | `criacao-de-modelos-detalhados` |
| Animações de personagem ou criatura 3D | `animacao-a-partir-de-video` |
| Cenário, cidade, interior, props em lote, luz, explosões | `assets-e-cenas-3d` |
| Qualquer coisa no Blender (limpar modelo, UV, rig, roupas, export) | `blender-para-jogos`, com QA antes de o asset entrar no jogo |
| Jogo 2D, personagens 2D animados, VFX em flipbook | `sprites-2d-de-video` |
| Visual cartoon, combate de ação | `cartoony-rendering`, `devilmaycry-like` |
| Jogo com números (combate, economia, progressão, loot), jam, playtest, tradução, publicação | `revisoes-de-estudio` |

## Entregas obrigatórias (entram na lista de tarefas de cada rodada)

**Editor de mapas e cenas (todo jogo).** Leia `references/editor-de-mapas.md` antes de planejar a primeira etapa. O essencial:
- O jogo lê dados e o editor escreve dados. Nada ajustável fica hardcoded.
- Todo tipo novo de elemento ganha registro, gizmo visível e props editáveis **na mesma etapa** em que nasce.
- Interface simples estilo Mario Maker, com botão Play sempre visível.
- F1 abre o editor **só no run de debug**. A pasta `editor/` fica fora do build de release, e isso é provado a cada exportação.
- Gate da etapa: elemento sem registro ou gizmo, ou valor hardcoded, bloqueia o fechamento. É obrigatório o teste headless de ida e volta (carregar, editar, salvar, recarregar, jogar). Nunca sobrescreva mapas que o usuário editou.

**Relato de bugs no jogo, F2 (todo jogo).** Construído na primeira etapa, junto com o editor:
- F2 pausa o jogo e abre uma caixa pequena com: print da tela tirado **antes** de a caixa aparecer, campo de comentário e ferramenta de desenho por cima do print (traço livre, seta e círculo, 2 ou 3 cores, desfazer e limpar).
- Junto com o print, o jogo grava o estado: cena/mapa, posição, rotação e velocidade do jogador, câmera, estado do jogador (animação, vida), inimigos e objetos próximos, flags de progresso, FPS, versão do build, data e hora, e os últimos erros do log.
- Cada relato vira uma pasta `feedback/pendentes/AAAA-MM-DD_HHMMSS/` com `print.png`, `print_marcado.png`, `comentario.md` e `estado.json`. Enviar retoma o jogo de onde parou; Esc cancela.
- Como o F1, só existe no run de debug e fica fora do build de release.
- **No início de cada rodada**, leia os relatos de `feedback/pendentes/`, reproduza com o `estado.json` (de preferência num teste headless), corrija e prove com captura no mesmo enquadramento. Relato resolvido vai para `feedback/resolvidos/` com `resolucao.md` (causa, correção, prova).
- Gate: F2 funcionando, com teste de ida e volta (abrir, desenhar, salvar, conferir os 4 arquivos, jogo retomado), antes de fechar a primeira etapa.

**Visualizador de modelos 3D (jogo 3D).** App à parte para ver modelos e animações, fora do build do jogo. Detalhes em `references/visualizador-3d.md`. Cada modelo novo exige captura em 3 ângulos e cada animação nova uma prancha de quadros, enviadas nos prints de evolução.

**Ao entregar cada etapa,** diga em uma linha o que o editor ganhou, quais modelos e animações entraram no visualizador e como ficaram os relatos do F2.

## Ferramenta limitando? Crie a ferramenta

Se uma ferramenta trava o trabalho ou algo está indisponível, e não há alternativa já existente no `FERRAMENTAS.md`, crie a menor ferramenta que resolve em `tools/`, com README e prova de que funciona. A ferramenta nunca contorna segurança, licenças, orçamento ou acessos que o usuário não deu. Regras completas: `references/criar-ferramentas.md`.

## Regras rápidas

- Só use as IAs e serviços listados no `design/FERRAMENTAS.md`, dentro dos tetos de gasto. Sem nenhuma IA de imagem ou 3D, o jogo sai com Blender por script, texturas procedurais e bancos de som livres, e isso é dito ao usuário.
- Textos in-game gerados por outra IA sempre passam pela revisão do Claude antes de entrar no jogo.
- Testes headless: não tome o mouse nem o navegador do usuário, a menos que ele peça.
- Se houver conflito entre instruções, o `game-protocol` manda no fluxo do jogo; as demais complementam.

## Mapa de referências

| Arquivo | Quando ler |
| --- | --- |
| `references/editor-de-mapas.md` | Antes da primeira etapa e sempre que mexer no editor |
| `references/visualizador-3d.md` | Jogo 3D, ao criar ou atualizar o visualizador |
| `references/criar-ferramentas.md` | Quando uma ferramenta limitar o trabalho |
