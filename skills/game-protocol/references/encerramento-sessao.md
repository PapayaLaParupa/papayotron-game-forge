# Encerramento de sessão: poupar espaço e manter organização

No **final de cada sessão** de trabalho em um projeto (quando o usuário encerra, diz que terminou, ou quando você entrega a última etapa e não há mais nada em aberto), execute esta limpeza. Vale em todos os níveis e em qualquer tipo de projeto (jogo, app, conteúdo, assets). Não rode no meio de uma etapa nem enquanto algo ainda estiver sendo gerado, compilado ou testado.

**Meta:** o projeto termina a sessão com **só o que está em uso**, mais **1 único backup** do que é mais importante da última sessão. Nada temporário, nada duplicado, nada substituído.

## Ordem obrigatória

1. **Inventário.** Liste o que existe no projeto e classifique cada item como *essencial*, *temporário*, *substituído* ou *regenerável*. Na dúvida, trate como essencial e mantenha.
2. **Backup novo primeiro.** Crie o backup da última sessão (regras abaixo) e **verifique** que ele abre/lista corretamente.
3. **Só então remova o backup anterior.** Nunca fique sem backup válido, nem mantenha dois: ao fim, existe exatamente 1.
4. **Limpe temporários e substituídos** (regras abaixo).
5. **Organize** e confira que o projeto ainda roda/abre (smoke test headless, sem tomar o mouse nem o navegador do usuário).
6. **Relate em poucas linhas:** o que ficou no backup, o que foi removido e quanto espaço foi liberado.

## O que entra no backup (somente 1)

Guarde um único arquivo compactado (ex.: `_backup/backup-AAAA-MM-DD.zip`; pasta `_backup/` na raiz do projeto) com o que for **mais importante e difícil de refazer**:

- código-fonte, cenas, níveis, dados de design, configurações e arquivos de projeto da engine;
- assets finais **autorais ou caros de regerar** (modelos, texturas, áudio, sprites aprovados, arquivos de projeto de 3D/Blender);
- documentação viva do projeto (README, notas de design, `design/MASTER_BRIEF.md`, `design/LESSONS.md`, `design/ASSET_PASS.md`, `design/refs/` com `REFS.md` e a montagem, `design/zones/` com as imagens e o `ZONE.md` de cada zona, `evolution/LOG.md`, `ANCHORS.md`, `reports/INDEX.md`);
- saves/estados que o usuário precisa preservar.

O backup **não** inclui itens regeneráveis: `node_modules`, builds/exports, caches, `.import`/`.godot` regenerável, logs, renders intermediários, o próprio backup anterior. Use a lista de exclusão em vez de copiar a pasta inteira.

## O que remover

Apague, dentro da pasta do projeto, **apenas o que você mesmo criou** ou que é claramente descartável:

- **Temporários:** scratch, testes descartáveis, scripts de uma vez só, capturas de depuração, logs, dumps, saídas de build e caches regeneráveis, arquivos `.tmp`/`.bak`/`~`, pastas de teste headless, pranchas de comparação antigas (mantenha só as da revisão mais recente).
- **Substituídos:** versões antigas de um arquivo/asset já trocado por outra (`v1`, `v2`, `old`, `copy`, `final_FINAL`), protótipos descartados, assets gerados que não foram escolhidos, variações rejeitadas, imagens de referência descartadas na curadoria, variações de aérea ou panorâmica não usadas na conciliação.
- **Backups antigos:** qualquer backup anterior ao novo.
- **Prints de evolução:** mantenha `round-00` (o "antes") e o round mais recente, além de `LOG.md`, `ANCHORS.md` e `index.html`; remova os rounds intermediários (o `LOG.md` guarda o histórico em texto). Capturas de processo (`evolution/process/round-NN/`) de rodadas cujo PDF já existe e foi conferido também podem sair.

A pasta `reports/` (PDFs, HTMLs e `INDEX.md` das rodadas), o moodboard em uso (`design/refs/`), as imagens e o `ZONE.md` usados de cada zona (`design/zones/`), o `MASTER_BRIEF.md`, o `LESSONS.md`, o `ASSET_PASS.md`, o `PROBLEMAS.md`, o `FERRAMENTAS.md`, o `PROTOCOL_LOG.md` de projetos antigos e o bloco "Game protocol" do `CLAUDE.md` nunca são apagados na limpeza. O script de varredura do passe de assets também fica (é reutilizado a cada rodada).

## Limites de segurança (nunca viole)

- **Nunca apague** arquivos originais do usuário, fontes que ele forneceu, assets em uso pelo jogo, saves, o repositório `.git`, chaves/segredos e qualquer coisa fora da pasta do projeto.
- **Nunca apague nada que não tenha certeza** de ser temporário ou substituído. Na dúvida, mantenha e cite o item no relatório final.
- Antes de apagar, confira por referência (grep/inspeção) que nenhum arquivo do projeto ainda usa o item. Item referenciado não é "substituído".
- Se houver git, não reescreva histórico nem faça `git clean` às cegas; remova só os arquivos identificados.
- Se a quantidade a remover for grande (mais de ~20 itens ou algo que pareça importante), mostre a lista curta e peça confirmação **uma vez** antes de apagar; caso contrário, apague e relate.
- Não crie novos arquivos de lixo na limpeza: relatório vai na resposta, não em arquivo.

## Estrutura-alvo ao final

Projeto limpo: código e assets em uso nas pastas do projeto, `design/` com brief, lições, passe de assets, moodboard e zonas, `evolution/` enxuta (se houver), e `_backup/` com **1** arquivo. Nada de pastas soltas como `tmp`, `old`, `test`, `scratch` ou duplicatas.
