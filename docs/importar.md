[Papayotron] Importação deste projeto para o formato do Papayotron.

Este jogo já existia antes do app. Analise e organize. **Não mexa no jogo:** não altere código, cenas, assets, builds nem configurações, e não mova nem apague nada que já existe. Você só cria e atualiza os arquivos do Papayotron descritos no contrato (kanban/, intel/, lore/, .papayotron/, modelos/).

**Se o projeto já foi importado antes** (já tem `kanban/`, `intel/`, `lore/` e `.papayotron/projeto.json`), esta é uma reorganização: leia primeiro o aviso "Projeto já importado" na seção 9 e só complete o que falta.

## 1. Levantar o contexto
- Leia CLAUDE.md, README, docs, relatórios e PDFs de rodadas, notas, listas de pendências, `git log --oneline -40` (se houver git) e os arquivos de projeto da engine.
- Procure memórias deste projeto em `%USERPROFILE%\.claude\projects\*\memory\`: arquivos `project_*.md` que citem o caminho ou o nome deste jogo. Leia-os, e também as memórias de feedback que eles citarem. Elas trazem as decisões do usuário.
- Se o projeto for grande, use subagentes para ler em paralelo (código, docs/relatórios, assets). Não abra binários grandes.

## 2. `.papayotron/projeto.json`
Preencha `titulo` (o nome real do jogo), `descricao` (1 ou 2 frases atraentes para a biblioteca), `engine`, `jogar` e `build`.
- `jogar` é o comando que abre o jogo a partir da raiz desta pasta, por exemplo `godot --path "subpasta"`. Confira se o executável existe (`where godot`, ou procure o .exe da engine e use o caminho completo entre aspas).
- `build` é o export real, se houver preset. Senão, deixe vazio.
- Mantenha `"importado": true` e os campos que já existirem. Atualize `atualizado` (segundos Unix).

## 3. `.papayotron/spec.md`
Engine; ferramentas de imagem, 3D, animação e áudio que o projeto já usa; referências já usadas; regras e decisões do usuário que você encontrou. Escreva no formato "- **Item:** valor".

## 4. `intel/` (autor: ia)
- `indice.md`: curto, uma linha por página.
- `mapa.md`: onde está cada sistema, cena, script e ferramenta; como rodar o jogo, os testes e os bots.
- `historico.md`: uma linha por rodada ou sessão encontrada, a mais recente primeiro.
- `mecanicas/<nome>.md`: as mecânicas principais como funcionam hoje (números, arquivos).
- `estudos/`: só se já existir material visual (concept art, folhas de animação). Referencie por caminho relativo, sem copiar.

## 5. `lore/`
- `trama/`: a história, os personagens e os níveis encontrados, em páginas. Use `autor: ia` e a primeira linha "_Importado da documentação existente; revise e edite à vontade._".
- `sessoes/`: um `.md` por relatório ou rodada existente, com um resumo curto e um link para o arquivo original. Não copie PDFs.
- `moodboard/`: uma página que mostre as imagens de referência existentes, com caminhos relativos (`![](../../caminho/img.png)`). Não duplique arquivos.

## 6. `kanban/`
Crie cartões para as pendências reais: itens abertos, bugs conhecidos, próximos passos de relatórios. Use P1/P2/P3, `status: proxima`, `autor: ia` e a rodada seguinte à última encontrada. Trabalho concluído recentemente pode entrar como `feito`. No máximo 15 cartões, os mais importantes.

## 7. `modelos/`
O visualizador do app só lê `modelos/`. Para os até 15 modelos finais mais importantes (GLB/GLTF/FBX), crie **hard links** (`New-Item -ItemType HardLink -Path modelos\x.glb -Target <original>`; mesmo disco, não ocupa espaço). Se o hard link falhar, só liste os caminhos em `modelos/LEIA.md`. Nunca copie.

## 8. Capa da biblioteca
1. **Base:** escolha a imagem mais representativa: um print real do jogo (pastas de prints/testes/screenshots) ou a concept art principal.
2. **Gere com a IA de imagem que o usuário marcou** (seção "Ferramentas disponíveis"), usando a base como imagem de referência e respeitando o orçamento do projeto. Sem nenhuma IA de imagem, recorte o melhor print em 16:9 e escreva o título por script. Pelo OpenRouter, escolha um modelo de imagem que aceite referência (confira em `GET https://openrouter.ai/api/v1/models`; chave em `OPENROUTER_API_KEY`). Modelos só de imagem: use `POST https://openrouter.ai/api/v1/images` (não o chat/completions, que devolve 404) com `{"model", "prompt", "aspect_ratio": "16:9", "quality": "medium", "input_references": [{"type":"image_url","image_url":{"url":"data:image/png;base64,..."}}]}`. A imagem volta em `data[0].b64_json` e o custo em `usage.cost`. Se o modelo recusar a referência, gere só pelo prompt, descrevendo a paleta, os personagens (idade, roupas) e o cenário reais, e avise no resumo final.
   - `.papayotron/capa.png`: 16:9, key art de capa de jogo, com o título do jogo bem legível;
   - `.papayotron/fundo.png`: 21:9 ou 16:9 largo, mesma cena, **sem texto** e com espaço vazio à esquerda (fundo da vitrine);
   - `.papayotron/logo.png` (opcional): só o título, com fundo transparente.
   - No máximo 3 imagens, sem refazer em loop, porque cada uma custa dinheiro.
3. Fiel ao estilo real do jogo: as cores, os personagens e a arte que existem. Nada genérico.
4. Se a geração falhar, copie o melhor print para `.papayotron/capa.png`.
5. Grave `capa`, `fundo` e `logo` (caminhos relativos à raiz) no `projeto.json`.

## 9. Ajustar ao formato atual do Papayotron
Vale também para projetos importados antes: confira cada item e complete o que faltar, sem mexer no jogo e sem mover nada que o jogo ou os relatórios usem.

**Projeto já importado** (já existem `kanban/`, `intel/`, `lore/` e `.papayotron/projeto.json`): não refaça as seções 2 a 8 do zero. Só complete o que falta e corrija o que está errado: nada de cartões duplicados (confira os que existem antes de criar), não gere capa, fundo ou logo se `.papayotron/capa.png` já existe (custa dinheiro) e não reescreva páginas que o usuário editou (`autor: user`).
- **Galeria** (`.papayotron/galeria/R<nn>/`): para cada rodada com relatório, **copie** (não mova) para a pasta da rodada os prints principais que o relatório usa ou que estão em pastas de prints/testes daquela época (até 12 por rodada). Os originais ficam onde estão. Sem rodada clara: `.papayotron/galeria/sem-rodada/`.
- **Relatórios**: os relatórios novos usam o nome `R<nn> - titulo.md` em `lore/sessoes/` (a maratona do app depende desse nome). Não renomeie os que já existem; se faltar o resumo de uma rodada antiga, crie o arquivo com o nome nesse formato e um link para o original.
- **Moodboard** (`lore/moodboard/`): o crítico visual compara os prints com as imagens daqui. Garanta 3 a 6 referências reais do estilo do jogo (hard links ou páginas que apontam para as imagens; nada de cópias grandes).
- **Assets** (`.papayotron/assets.json`): anote a origem dos assets principais que você conseguir identificar (docs, memórias, nomes de pasta), no formato do contrato.
- **Kanban**: cartões de bug com `tipo: bugfix`, de crítica visual com `tipo: critica`; se o jogo ainda não tem F1 (editor de mapas) e F2 (report de bug), crie os dois cartões P1.
- **Personagens**: se houver personagens feitos em peças, registre em `modelos/personagens/<nome>/personagem.json` só se você souber as peças; senão, não crie.
- Não ative o Histórico (é escolha do usuário, na aba Histórico) e não crie `.papayotron/historico.git`.

## 10. Fim
Responda em até 8 linhas: o que encontrou, o que criou, os comandos de jogar e build, o custo das imagens e o que ficou duvidoso para o usuário revisar.
