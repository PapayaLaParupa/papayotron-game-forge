# Roteamento de skills

A tabela de gatilhos do SKILL.md (passo 7) cobre os casos comuns. Aqui ficam os detalhes.

## Como usar uma skill (vale para todas)

- Carregue com a ferramenta Skill e **leia o SKILL.md real** antes de executar a parte dela. Mencionar o nome não é aplicar.
- Na primeira vez que usar uma skill na rodada, diga em uma linha qual é e para quê.
- Depois do SKILL.md, leia só a referência da tarefa em curso.
- Se este protocolo e uma skill complementar divergirem sobre níveis, moodboard, conceito de zona, pesquisa, lições, passe de assets e cena ou sons, o protocolo prevalece. No como fazer a tarefa, a skill especialista prevalece.
- Toda skill obedece ao `design/FERRAMENTAS.md`: ferramenta que não está lá não é usada, mesmo que a skill a cite como exemplo.
- Se a skill não estiver instalada, avise em uma linha e siga com as ferramentas existentes. Não instale nada sozinho.

## Skills deste pack por necessidade

| Necessidade | Skill | Observações |
| --- | --- | --- |
| Desenvolver a ideia do jogo antes de construir | `desenvolvedor-de-ideias-de-jogo` | Só se o usuário pedir ou a ideia estiver vaga. |
| Criar um jogo do zero com editor de mapas, relato de bugs e visualizador 3D | `criar-jogo` | Roda este protocolo por baixo. |
| Gerar qualquer asset (arte conceitual, modelo 3D, textura, sprite, música, VFX, texto in-game) | `gerando-assets-de-jogo` | Porta de entrada dos assets: escolhe a ferramenta pelo `FERRAMENTAS.md` e encaminha para as de baixo. |
| Personagem, criatura ou robô 3D detalhado a partir de imagem | `criacao-de-modelos-detalhados` | Personagens que aparecem de perto. Props simples não precisam. |
| Animação de personagem ou criatura 3D, mocap por vídeo | `animacao-a-partir-de-video` | Precisa de um vídeo de referência (do usuário ou de uma IA de vídeo). |
| Cenário, rua, cidade, interior, kit modular, props em lote, luz, VFX de explosão, rig com roupas | `assets-e-cenas-3d` | Fluxo autônomo: só pergunta sobre custo. |
| Qualquer coisa no Blender (malha, UV, bake, PBR, rig, LOD, export) | `blender-para-jogos` | QA de malha obrigatório. |
| Sprites 2D animados, spritesheet, VFX em flipbook, mapa 2D | `sprites-2d-de-video` | Base dos jogos 2D. |
| Visual cartoon, cel shading, cena sem contraste, PC fraco | `cartoony-rendering` | |
| Combate de ação (combos, hit-stop, juggle, esquiva, lock-on) | `devilmaycry-like` | Também para "o golpe não tem peso". |
| Balanceamento, escopo, playtest, localização, publicação | `revisoes-de-estudio` | Sem dados, o veredito é NÃO AVALIADO. |
| Chamar outro modelo de IA por API | `openrouter` | Só se o OpenRouter estiver no `FERRAMENTAS.md`. |
| Arte conceitual ou texto pelo NovelAI | `novelai` | Só se o NovelAI estiver no `FERRAMENTAS.md`. |

Combinações comuns:
- **Personagem jogável 3D:** `gerando-assets-de-jogo` → `criacao-de-modelos-detalhados` → `blender-para-jogos` → `animacao-a-partir-de-video` (+ `devilmaycry-like` se tiver combate de ação).
- **Zona 3D nova:** `gerando-assets-de-jogo` (conceito de zona) → `assets-e-cenas-3d` → `blender-para-jogos` (+ `cartoony-rendering` se o estilo for cartoon).
- **Jogo 2D:** `gerando-assets-de-jogo` → `sprites-2d-de-video`.
- **Antes de publicar:** `revisoes-de-estudio`.

## Skills e plugins de terceiros (opcionais)

Se o usuário tiver instalado, podem completar o pack: plugins oficiais de geradores (ex.: Meshy, SpriteCook), skills de engine (`godot-*`, `unity-*`, `threejs-*`), de level design, de narrativa ou de áudio. Confira na lista da sessão que a skill existe antes de carregar. As skills deste pack têm preferência; as de terceiros completam o que elas não cobrem.

## Limites

- Blender MCP é uma opção de execução, não um requisito. Sem ele, use o Blender local por script.
- Publicar, comprar, trocar plano ou enviar mensagens exige autorização, mesmo que uma skill sugira.
- Não marque áudio como aprovado sem audição real do usuário.
- Revisores simulados e checklists ajudam no diagnóstico, mas não substituem capturas reais, testes do jogo e a nota mínima do nível.
