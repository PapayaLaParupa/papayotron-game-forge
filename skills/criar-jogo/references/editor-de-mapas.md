# Editor de mapas e cenas (construído junto com o jogo)

## Regras centrais (antes resumidas no SKILL.md da criar-jogo)

Em paralelo com o jogo, crie e mantenha um **editor visual in-game** para o usuário ver e alterar diretamente os mapas/cenas. Os detalhes de cada módulo estão nas seções seguintes deste arquivo.

- **Jogo lê dados, editor escreve dados.** Nada ajustável fica hardcoded: níveis, diálogos, lojas, masmorras e índice de assets ficam em arquivos de dados.
- **Registro de elementos** (`editor/registry/*.json`): todo tipo novo que a IA introduzir (trigger, luz, spawn, NPC, loja, sala...) ganha registro, **gizmo visível no viewport** e props editáveis na mesma etapa em que nasce. O inspetor e a paleta são gerados do registro; assim o editor nunca fica engessado.
- **Interface simples, referência Mario Maker:** barra superior com categorias em ícones grandes, busca, paleta/roda de itens, painel de ambiente (terreno, fog, cores, skybox, sol, clima, música), ferramentas (desfazer, borracha, mover, copiar), inspetor contextual e botão **Play** sempre visível (editar → Play → voltar ao editor no mesmo estado). Entrada pelo jogo com F1, **só no run de debug** (veja abaixo).
- **Bancos de assets separados** por aba: props, NPCs, itens, inimigos, luzes, efeitos, triggers. Assets gerados entram sozinhos no banco.
- **Módulos conforme o jogo tiver:** editor de terreno (pincéis), editor de diálogos e eventos (nós), editor de loja (itens, preços, falas), editor de masmorra (salas: criar, redimensionar, conectar), e editor genérico gerado do registro para qualquer sistema novo.
- **Referências da zona no editor:** quando a zona tiver conceito, o editor mostra a vista aérea (ou a de conciliação) como camada semitransparente sob o grid, com escala e posição ajustáveis e um botão para ligar e desligar, e guarda a câmera da panorâmica como atalho de câmera. Assim o usuário posiciona objetos sobre o plano e confere a composição com um clique.
- **F1 só no debug, nunca no build exportado.** O editor abre com F1 apenas quando o jogo roda em modo debug (no editor da engine ou num build de debug). No build de exportação (release) ele não pode existir:
  - o atalho só é registrado se for build de debug (Godot: `OS.is_debug_build()`, ou uma feature tag própria como `editor_tools` que só o preset de debug liga); em three.js/web, uma flag de build (`import.meta.env.DEV` ou define do bundler), não uma variável que o jogador consiga ligar;
  - as cenas, os scripts e os dados do editor ficam numa pasta própria (`editor/`), **excluída do preset de exportação** (filtro de exclusão na Godot; fora do bundle no web), para nem ir no pacote;
  - os dados que o jogo lê (níveis, diálogos, lojas) continuam no build; só a ferramenta sai.
  - **Prova a cada exportação:** gere o build de release headless, rode-o, simule F1 e confirme que nada abre e que nenhum arquivo de `editor/` está no pacote (liste o conteúdo do .pck/bundle). Registre o resultado nos prints de evolução.
- **Gate por etapa:** elemento sem registro/gizmo ou valor hardcoded bloqueia o fechamento da etapa; teste headless de ida e volta (carregar → editar → salvar → recarregar → jogar) e capturas do editor nos prints de evolução. Nunca sobrescreva mapas que o usuário editou.

Todo jogo criado com `criar-jogo` nasce com um **editor visual in-game**, para o usuário ver e mexer nos mapas sem abrir código. O editor não é um extra do fim: ele é criado na primeira etapa e **cresce a cada coisa nova que a IA introduz**.

## Regra de ouro: o jogo lê dados, o editor escreve dados

Nada do que o usuário possa querer ajustar fica hardcoded em script. Posição, tamanho, cor, fog, falas, itens de loja, salas de masmorra: tudo vive em arquivos de dados (JSON, ou `.tres` no Godot) que o jogo carrega e o editor salva. Se está no código, o usuário não consegue editar. Corrija isso antes de seguir.

```
data/
  levels/<nome>.json      # mapas/cenas: terreno, ambiente, instâncias de elementos
  dialogues/<id>.json     # grafos de diálogo e eventos
  shops/<id>.json         # lojas
  dungeons/<id>.json      # masmorras: salas, conexões, tamanhos
  assets_index.json       # banco de assets (props, npcs, itens, ...)
editor/
  registry/*.json         # um arquivo por tipo de elemento (ver abaixo)
  EDITOR.md               # o que o editor já cobre + checklist da última etapa
```

## O Registro de Elementos (é o que impede o editor de ficar engessado)

Cada tipo de elemento do jogo (prop, npc, item, trigger, ponto de luz, spawn, porta, shop, sala de masmorra, zona de fog, câmera, etc.) é declarado **uma vez** em `editor/registry/<tipo>.json`:

```json
{
  "id": "light_point",
  "categoria": "Luz",
  "nome": "Ponto de luz",
  "icone": "res://editor/icons/light_point.png",
  "gizmo": { "forma": "esfera", "raio_prop": "range", "cor_prop": "color" },
  "scene": "res://elements/light_point.tscn",
  "props": [
    {"nome": "color",  "tipo": "cor",    "padrao": "#ffd9a0"},
    {"nome": "energy", "tipo": "numero", "min": 0, "max": 16, "padrao": 1.0},
    {"nome": "range",  "tipo": "numero", "min": 0.5, "max": 50, "padrao": 8},
    {"nome": "flicker","tipo": "bool",   "padrao": false}
  ],
  "editor_proprio": null
}
```

O inspetor, a paleta, os gizmos e o salvar/carregar são **gerados a partir do registro**. Tipos de prop suportados: `numero`, `slider`, `bool`, `texto`, `texto_longo`, `cor`, `vetor2/3`, `enum`, `asset` (abre o banco), `referencia` (aponta para outro elemento: porta→chave, trigger→evento), `lista` (itens de loja, falas, salas), `curva`, `dialogo`, `evento`. Precisa de um tipo novo? Adicione ao editor uma vez; vale para todos os elementos.

**Contrato obrigatório:** quando a IA cria qualquer elemento novo no jogo, na mesma etapa ela (1) cria o arquivo de registro, (2) dá um **gizmo/ícone visível** no viewport do editor (esfera de raio da luz, caixa translúcida do trigger, seta de direção do spawn, ícone flutuante do NPC), (3) expõe todas as props ajustáveis, (4) garante que o jogo carrega a instância a partir dos dados. Elemento sem registro é bug.

## Interface (referência: Super Mario Maker, com toques do GameGuru MAX)

Priorize **simplicidade e ícones grandes**. O usuário nunca deve precisar ler documentação.

- **Viewport central** com o mapa de verdade, câmera livre (3D: orbitar/pan/zoom; 2D: pan/zoom). Grade e snap ligáveis. É o mesmo render do jogo: o que se vê é o que se joga.
- **Barra superior (estilo Mario Maker):** fileira de botões grandes por **categoria** (Terreno, Props, NPCs, Itens, Inimigos, Luzes, Triggers, Loja, Diálogos, Masmorra, Ambiente...). Clicar abre a paleta daquela categoria. Botão de **busca** à direita. Categorias novas aparecem sozinhas a partir do registro.
- **Menu radial ou grade de ícones** ao escolher o item dentro da categoria (como a roda do Mario Maker). Arrastar do banco para o mapa posiciona.
- **Painel esquerdo (ambiente do mapa):** ícones grandes para tema/skybox, fog, cor ambiente, sol (direção, cor, intensidade), clima, câmera, música, limite de tempo, ponto de início/fim. Cada ícone abre um popup simples com sliders e seletores de cor.
- **Painel direito (ferramentas):** desfazer/refazer, borracha, mão (mover), seleção/caixa, copiar/colar, grupos, camadas, salvar. Atalhos visíveis nos tooltips.
- **Inspetor contextual:** ao selecionar um elemento, abre painel com as props do registro (seções recolhíveis, como o Object Tools do GameGuru). Gizmos de mover/girar/escalar no viewport.
- **Botão Play (clapperboard) sempre visível, canto inferior esquerdo:** testa a cena a partir do ponto atual ou do início; Esc/botão volta ao editor no mesmo estado. É o loop principal: editar → Play → ajustar.
- **Desfazer/refazer ilimitado**, salvar automático em rascunho, aviso ao sair sem salvar.
- Atalho para entrar no editor a partir do jogo (padrão **F1**; mostrar na tela de título e no menu de pausa).
- Barra de status com coordenadas, objeto selecionado e dicas da ferramenta atual. Modo "Clássico" opcional: nunca deixar o usuário perdido, sempre há um "?" com dicas visuais curtas.

## Módulos (incluir conforme o jogo tiver o sistema)

| Se o jogo tem... | O editor ganha... |
| --- | --- |
| Terreno/pistas/obstáculos/plataformas | Pincéis de **elevar, abaixar, suavizar, nivelar, pintar textura/material**, tamanho e força do pincel; ou, em jogos de tiles/blocos, pincel de tiles e preenchimento. Tamanho do mapa ajustável. A ideia é ter um editor em que você "pinta" o caminho e este se ajusta ao restante do mapa facilmente |
| Ambiente | Painel de fog (cor, densidade, início/fim), cor ambiente, skybox (galeria de presets + upload), sol, bloom/exposição, clima, trilha de música. Pré-visualização ao vivo. |
| Props / NPCs / itens / inimigos | **Bancos de assets separados por abas** (Props, NPCs, Itens, Inimigos, Luzes, Efeitos, Triggers...), com miniatura, busca, tags e favoritos. Arrastar para posicionar; gizmo para mover/girar/escalar; props do registro no inspetor (ex.: patrulha, loot, rota). Assets novos gerados pela IA entram sozinhos no banco (`assets_index.json`). |
| Triggers, luzes, spawns, zonas, câmeras | Gizmos visíveis e arrastáveis (volume do trigger, raio da luz, cone do spotlight, seta do spawn), ligação visual por linha entre trigger e alvo (porta, evento, diálogo). |
| Diálogos e eventos | **Editor de diálogos em nós** (fala, escolha, condição, variável, evento, fim), com retrato do personagem, prévia da caixa de texto e **teste de diálogo dentro do editor**. Eventos: lista de ações (dar item, mover NPC, tocar som, abrir porta, mudar flag, trocar de nível) com condições. Seleção de NPC no mapa abre o diálogo dele. |
| Loja | Editor de loja: lista de itens à venda (escolhidos do banco), preço, estoque, requisitos, falas do lojista (saudação, compra, sem dinheiro, despedida), moeda. |
| Masmorra | **Editor de salas em grade/grafo**: criar sala, arrastar bordas para mudar o tamanho, conectar portas, definir chave/boss/tesouro/spawn por sala, duplicar sala, marcar sala inicial e final. Clicar na sala abre o mapa dela no editor de cenas. Regenerar geometria ao redimensionar. |
| Missões, receitas, habilidades, inimigos (stats), cutscenes, e mais... | Qualquer sistema novo ganha **editor de lista/tabela ou de nós** gerado pelo registro. Sem sistema editável fica sem entrega. |

Se o sistema não se encaixa em nenhum módulo, use o **editor genérico de registro**: lista de instâncias + formulário gerado pelas props. Nunca deixe algo "só no código" por não existir um módulo específico.

Adicione sempre a capacidade não apenas de posicionar, quanto de rotar e mudar escala.

## Como construir (por engine)

- **Padrão: editor in-game na mesma engine do jogo** (Godot: autoload `LevelEditor` + Controls, ativado por F1; Three.js/Phaser: overlay na mesma página). Garante WYSIWYG e Play instantâneo.
- Engine sem UI de runtime adequada: editor web (HTML+JS) que lê/escreve os mesmos JSONs, com preview embutido.
- Use as skills pertinentes: `game-ui-ux` e `godot-ui-control` (layout e navegação por foco), `dialogue-systems`, `level-design`, `save-systems`, `godot-resources`.
- Interface em português (ou no idioma do usuário), ícones grandes e consistentes, contraste alto, funciona com mouse e teclado; atalhos de gamepad só se o jogo for de gamepad.
- Não tomar o mouse nem o navegador do usuário ao testar: testes do editor são headless (ver abaixo).

## Cadência por etapa (acompanha o game-protocol)

1. **Etapa 1 do projeto:** esqueleto do editor (viewport, barra de categorias, inspetor, Play, salvar/carregar, banco de assets vazio) + painel de ambiente + terreno (se houver). O primeiro nível já é carregado dos dados e abre no editor.
2. **A cada etapa:** cada elemento, sistema ou asset novo → registro + gizmo + props + banco/editor correspondente. Atualize `editor/EDITOR.md` (cobertura e pendências).
3. **Gate de entrega do editor (antes de fechar a etapa):**
   - todo elemento novo tem registro e aparece na paleta;
   - todo elemento é visível no viewport (gizmo/ícone) e selecionável;
   - nenhum valor ajustável está hardcoded;
   - teste headless de ida e volta: carregar nível → modificar via API do editor (mover, mudar prop, adicionar, remover, desfazer) → salvar → recarregar → o estado bate; e o jogo roda o nível editado;
   - capturas do editor (tela principal + um inspetor + um editor especial) nos prints de evolução, nos mesmos pontos fixos.
4. **Usabilidade:** avaliação do revisor inclui o editor (nota 1 a 10; meta ≥ 8): "um iniciante consegue mover um objeto, mudar o fog e testar em menos de 1 minuto sem ajuda?".
5. **Mudou o formato de dados?** migre os arquivos existentes; nunca quebre mapas já editados pelo usuário. Edições do usuário nos dados têm prioridade sobre o que a IA gerou: ao regerar conteúdo, não sobrescreva níveis que o usuário alterou (peça confirmação ou salve como variante).

## Antipadrões

- Editor "de enfeite" que só cobre terreno e deixa o resto no código.
- Elemento novo sem gizmo (o usuário não sabe que existe nem onde está).
- Inspetor escrito à mão para cada tipo (use o registro).
- Listas gigantes sem busca, categorias ou miniaturas.
- Perder o estado ao apertar Play/voltar.
- Salvar em formato que o jogo não lê, ou jogo lendo cópia diferente do que o editor salva.
