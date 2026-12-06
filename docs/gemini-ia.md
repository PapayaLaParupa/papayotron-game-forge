# Gemini pelo Papayotron (Antigravity CLI, assinatura Google)

A ponte é `node "$PAPAYOTRON_GEMINI" <comando>`. A última linha da saída é sempre um JSON. Ela só existe enquanto o usuário mantém o Gemini ligado nos Ajustes. Desligado ou vencido, todo comando responde `"desligado": true`; nesse caso faça a tarefa você mesmo e não insista.

## Nível difícil × nível claro
O usuário escolhe nos Ajustes qual modelo atende cada nível. Você só escolhe o nível; o resultado de `delegar` diz o `modelo` usado. Se o modelo escolhido sair do Antigravity, a ponte usa o padrão (difícil: Gemini 4 Neon alto; claro: Gemini 4 Argon médio).
- **Difícil:** quando errar custa caro ou exige ler muito código. Exemplos: sistema de várias partes, refatoração grande, bug difícil, ferramenta, bateria de testes.
- **Claro:** quando a especificação é clara e cabe num módulo. Exemplos: script ou classe especificados, conteúdo e dados, testes de um módulo, documentação.
- Na dúvida entre os dois, use o claro: costuma ser mais rápido e você revisa de qualquer jeito.

Referência (2026-11): no Antigravity, o Neon (lançado em 2026-11-18) substituiu o Carbon. O Google diz que ele empata ou passa o Carbon, custa menos por tarefa e responde mais rápido. O Argon alucina menos. Medido neste PC com o Carbon alto, um módulo JS com 6 regras e testes levou ~9 min; com o Argon médio, ~3 min.

Todos usam a **mesma cota** (semanal e de 5 h, separada da sua). O teste comparativo inteiro gastou ~2% da cota semanal. Para ver quanto resta: `node "$PAPAYOTRON_GEMINI" cota`.

## Escrevendo a tarefa
O Gemini não lê o seu contrato nem o CLAUDE.md, só o arquivo da tarefa. Então escreva tudo nele:
- **Objetivo:** uma ou duas frases.
- **Contexto:** os arquivos e as funções que ele deve ler, com o caminho, e as convenções do projeto (engine, estilo, nomes).
- **O que entregar:** os arquivos a criar ou mudar, e a interface pública (assinaturas, sinais, formato de dados).
- **Critério de pronto e como testar:** o comando de teste headless exato, por exemplo `godot --headless --path . -s tests/test_x.gd`.
- **O que NÃO fazer:** o que está fora do escopo.

O Papayotron já acrescenta estas regras ao pedido:
- só editar dentro de `--escopo`;
- não tocar em kanban/, intel/, lore/ nem .papayotron/;
- nada pesado: sem jogo com janela, Blender, GEM-X ou build;
- sem navegador, subagentes ou geração de imagem;
- não parar para perguntar;
- terminar com um relatório (FEITO / ARQUIVOS / TESTE / PENDENTE).

## Comandos
```bash
node "$PAPAYOTRON_GEMINI" delegar --nivel claro --titulo "Fórmula de dano" --tarefa .papayotron/gemini/dano.md --escopo "scripts/combat/"
node "$PAPAYOTRON_GEMINI" aguardar <id>        # até ~9 min; depois devolve "pendente"
node "$PAPAYOTRON_GEMINI" lista                # ativas e recentes deste projeto (rode na pasta do projeto ou passe --pasta)
node "$PAPAYOTRON_GEMINI" job <id>             # estado + últimas etapas
node "$PAPAYOTRON_GEMINI" cancelar <id>
node "$PAPAYOTRON_GEMINI" modelos              # modelos disponíveis e os escolhidos para cada nível
```
- Se uma delegação falhar dizendo que o modelo não existe mais, delegue de novo (a ponte passa a usar o padrão) e avise o usuário no relatório para escolher outro nos Ajustes.
- `aguardar` devolve `relatorio` (texto do Gemini) e `arquivos`:
  - `escritos`: o que ele editou pelas ferramentas;
  - `novos`, `alterados`, `apagados`: tudo que mudou na pasta durante a tarefa, inclusive por comando. Inclui o que você ou outra delegação mudaram ao mesmo tempo. Confie nesta lista, não no relatório.
- **Revise sempre:** leia o diff dos arquivos alterados, rode os testes você mesmo e só então integre. Se algo foi apagado ou alterado fora do escopo, desfaça e registre no relatório da rodada.
- `foraDoEscopo`: arquivos que ele editou fora do `--escopo`. Confira um por um e desfaça o que não devia.
- Tarefa cancelada não traz lista de arquivos e pode deixar arquivos pela metade dentro do escopo: confira a pasta.
- `pergunta: true` significa que ele parou esperando resposta. Leia o relatório e decida você (refaça ou delegue de novo com a resposta no arquivo da tarefa).
- Mencione no relatório da rodada o que foi delegado e a quem, e o que você mudou depois.

## Imagem pela assinatura (Nano Banana, cota própria de imagem)
```bash
node "$PAPAYOTRON_GEMINI" imagem --prompt "..." --proporcao 16:9 -o "lore/moodboard/rua.jpg" [--ref referencia.png]
```
- Uma imagem por chamada, ~45 s. Sai sempre em **JPG**, então "fundo transparente" vira um xadrez desenhado. Para recorte use outro caminho.
- O prompt vai literal. Com `--ref`, a imagem serve de referência ou base para edição.
- Siga as regras de geração de imagem das skills (qual gerador para quê). Este é mais um gerador, que não custa dinheiro dentro da cota.

## Vídeo (Omni)
Não existe pelo CLI. O Omni só sai pela API do Gemini (paga por segundo, precisa de chave) ou à mão no Google Flow. Não tente.
