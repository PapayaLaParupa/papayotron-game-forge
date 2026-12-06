# Passe de assets e cena

Vale em **todo Polimento**, em qualquer nível e grau, em jogos com visual. Na Expansão, os passos 1, 2 e 5 valem para todo conteúdo novo antes de a rodada fechar. Roda junto com as 3 a 7 mudanças de maior impacto do ciclo, não no lugar delas. Registre tudo em `design/ASSET_PASS.md`.

## 1. Varredura automática (antes de mexer)

Levante os problemas **por script**, não a olho: Godot com script headless (`godot --headless --script`), Three.js percorrendo a cena (Node ou Playwright), Blender com `bpy`. Procure:

- **Textura e material:** mesh com material padrão, provisório, faltando (rosa ou xadrez) ou só com cor chapada onde o estilo pede textura; UV ausente ou colapsada; textura esticada ou borrada (densidade de texels muito diferente da média da cena); a mesma textura repetida em superfícies grandes sem variação.
- **Posicionamento:** objeto flutuando (raycast para baixo encontra o chão com folga visível), atravessando chão, parede ou outro objeto; cópias vizinhas com rotação e escala idênticas; alinhamento em grade perfeita em cena natural ou envelhecida; escala fora do padrão do projeto (compare com a altura do personagem); objeto bloqueando caminho, colisão ou câmera sem intenção; objeto fora do alcance da visão do jogador gastando performance.
- **Detalhe:** primitivas puras visíveis (cubo, cilindro, esfera sem modificação), geometria pobre demais para a distância em que é vista, duplicatas idênticas lado a lado, falta de peças secundárias e de desgaste.
- **Jogos 2D:** sprite placeholder, tile desalinhado do grid, escala de pixel misturada, sprite sem sombra ou contorno quando o estilo pede, objetos sem "pé" no chão (sombra de contato).

Saída: tabela no `ASSET_PASS.md` com item, cena ou mapa, problema, prioridade de câmera, ação e status.

## 2. Correções obrigatórias (100% dos itens, sempre)

Defeitos objetivos não esperam prioridade e não contam no limite de 3 a 7 mudanças:

- **Todo objeto sem textura sai texturizado**, no estilo do moodboard (textura gerada, procedural ou pintada, seguindo `assets-3d.md`). Confira na engine: escala, seams, UV, variação e luz. Cor chapada só vale se for o estilo registrado no `REFS.md`.
- **Todo objeto mal posicionado é assentado:** encosta no chão (snap por raycast; afunde um pouco o que for natural, como pedras e troncos), sem interseção indevida, com variação de rotação e escala entre cópias (cerca de 5 a 15%), com escala coerente com o personagem e sem bloquear caminho ou câmera.
- **Agrupe com lógica:** pedras em aglomerados de tamanhos variados, móveis arrumados como se alguém usasse, detritos onde algo aconteceu, vegetação na base de paredes e rochas. Nada espalhado ao acaso nem em fila perfeita.
- **Toda primitiva pura visível vira modelo de verdade.**

## 3. Retrabalho de detalhe por prioridade de câmera

Ordene os assets por quanto aparecem nas câmeras reais do jogador: personagem, inimigos, itens coletáveis, landmarks e props perto do caminho primeiro; fundo por último. Compare cada um com o moodboard e, se estiver abaixo do padrão, **deixe mais detalhado**: silhueta mais interessante, chanfros (princípio 10 de `principios.md`), peças secundárias (tábuas, parafusos, rachaduras, alças, cordas), geometria proporcional à distância de visão, normal map, desgaste e variação de material, LOD quando pesar. Use as ferramentas da política do nível (`assets-3d.md`: Blender, Meshy, Sogni etc.).

Quantos por rodada:
- **Grau Normal, Normal ou Médio:** os ~10 assets mais vistos que estiverem abaixo do padrão.
- **Grau Normal, Alto em diante (inclui Master e Studio):** todos os assets de prioridade alta e média abaixo do padrão.
- **Grau Agressivo:** todos, pelo inventário do Polimento Agressivo.

Não retrabalhe asset aprovado que já está no padrão. Meça o FPS antes e depois; detalhe que derruba a performance abaixo do objetivo precisa de LOD, bake ou simplificação.

## 4. Composição de cada mapa

Além de corrigir defeitos, revise o arranjo de cada mapa: pontos focais e landmarks visíveis de longe, densidade que varia (áreas de respiro e áreas cheias), caminhos sugeridos por props e luz, nenhuma área grande vazia sem intenção, transições suaves entre terreno e objetos. Reposicione, acrescente ou remova objetos para isso, sempre comparando capturas com o moodboard e com as imagens aérea e panorâmica da zona (`design/zones/<zona>/`), quando existirem.

## 5. Evidência e fechamento

- Rode a varredura de novo no fim: **zero pendências** de textura, posicionamento e primitivas, ou cada exceção justificada no `ASSET_PASS.md`.
- Capturas de antes e depois de cada asset retrabalhado e de cada área recomposta, nos mesmos enquadramentos, entram no PDF da rodada.
- O revisor (`game-reviewer`, Opus ou Fable) olha as capturas de perto: objeto sem textura, flutuando, atravessando, clonado ou primitivo visível é reprovação do item.
- Problema que voltou de uma rodada para outra vai para o `LESSONS.md`.

No Master, Fable define a prioridade de câmera e aprova o retrabalho; no Studio, "assets e cena" vira uma frente própria (ou uma por mapa), com checkpoint de integração.
