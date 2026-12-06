# Relatório PDF da rodada

Conteúdo: quando gerar, o que capturar durante a rodada, estrutura do PDF, como montar, entrega, limites.

Objetivo: ao fim de **cada rodada**, o usuário recebe um PDF que começa com um changelog curto e depois mostra, com capturas reais do jogo, o que foi adicionado, o que mudou, como a mudança foi feita e o antes e depois. Vale em todos os níveis, para jogos e projetos com visual. Projeto sem visual: o mesmo PDF só com changelog e detalhes em texto.

## Quando

- Ao fechar cada rodada (ver "O que conta como rodada" no SKILL.md), depois dos prints de evolução e antes da mensagem final.
- Rodada só de conversa ou pergunta, sem mudança no projeto: não gera PDF.
- Rodada só de código/física sem mudança visível: gera o PDF com changelog e detalhes em texto, mais capturas de teste ou overlay de debug que mostrem o efeito (gráfico, valores, trace), e diz que não há mudança visual.

## Capturar durante a rodada (não no fim)

O PDF depende de material juntado enquanto o trabalho acontece. Reconstituir depois não vale.

- **Antes:** o round anterior dos prints de evolução (`evolution/round-NN/`) e, para cada item que vai mudar, uma captura do estado atual dele no local exato (`evolution/process/round-NN/antes-<item>.png`).
- **Processo:** a cada passo significativo de uma mudança, capture o jogo ou a ferramenta: blockout, versão intermediária, editor de mapas com o elemento selecionado, wireframe/colisão, overlay de debug, comparação com o moodboard, tentativa que falhou e por quê. Salve em `evolution/process/round-NN/NN-<item>-<passo>.png` e anote uma linha em `evolution/process/round-NN/NOTES.md` (o que a imagem mostra, horário).
- **Depois:** captura do item terminado no mesmo enquadramento do "antes" (`depois-<item>.png`), mais os prints de evolução das âncoras.
- **Novidades:** cada adição nova (inimigo, mecânica, área, UI, efeito) ganha ao menos uma captura dela em uso no jogo; se for movimento ou efeito, 2–4 quadros em sequência ou um GIF curto.
- Mesmas regras de `evolution-shots.md`: jogo rodando de verdade, captura determinística quando possível, sem mockup nem edição para "melhorar", e proveniência anotada (teleporte, câmera de debug).

## Estrutura do PDF

`reports/rodada-NN_AAAA-MM-DD.pdf` (a pasta `reports/` fica na raiz do projeto).

1. **Capa:** nome do jogo, rodada N, data, níveis e graus (Complexidade/Polimento/Expansão), uma imagem do "depois" principal.
2. **Changelog** (1 página): listas curtas em **Adicionado**, **Alterado**, **Corrigido**, **Removido**; uma linha por item, com o arquivo ou sistema afetado. Depois, nota/gates se houver e **Não verificado / pendente**.
3. **Novidades em detalhe:** uma seção por adição: o que é, como funciona no jogo, 1–4 capturas em uso, parâmetros principais (valores) e como testar.
4. **Alterações em detalhe:** uma seção por mudança: motivo (pedido do usuário, gate, lição), **antes e depois lado a lado** no mesmo enquadramento, e a **sequência do processo** (as capturas intermediárias em ordem, cada uma com legenda de uma linha, incluindo tentativas que falharam).
5. **Antes e depois das âncoras:** grade com cada âncora fixa, round anterior × round atual.
6. **Números:** testes (passaram/total), desempenho (fps, tempo de carga) se medido, custos de geração de assets na rodada.
7. **Próximos passos:** 3 itens.

Legenda em toda imagem: o que mostra, se é jogo real, editor, debug ou referência, e o round. Conceito ou imagem gerada que não é gameplay leva o rótulo "conceito, não é gameplay".

## Como montar

- Escreva `reports/rodada-NN.html` (HTML simples com CSS de impressão: A4, imagens com `max-width:100%`, quebras de página entre seções, antes/depois em duas colunas) referenciando as imagens por caminho relativo, e converta para PDF:
  - Chrome/Edge headless: `msedge --headless --disable-gpu --print-to-pdf="reports/rodada-NN.pdf" --no-pdf-header-footer reports/rodada-NN.html` (ou `chrome`); ou
  - Playwright `page.pdf()`; ou a skill `pdf` (reportlab) se não houver navegador.
- Reduza as imagens para ~1280 px de largura em JPG/WebP de qualidade 85 antes de embutir; meta: menos de 20 MB por PDF.
- Abra o PDF gerado (leia 1–2 páginas) para conferir que as imagens apareceram e a ordem está certa antes de entregar.
- Mantenha `reports/INDEX.md` com uma linha por rodada (data, arquivo, resumo do changelog).

## Entrega

- Envie o PDF ao usuário (SendUserFile ou anexo, quando a interface permitir; senão o caminho) junto da mensagem da rodada, com 1–3 linhas do changelog.
- Não espere resposta para seguir para a próxima etapa, salvo se o nível exigir decisão.

## Limites

- Tudo local no projeto; nada de publicação.
- O PDF e o HTML da rodada ficam; na limpeza de fim de sessão, `reports/` **nunca** é apagado. As capturas de processo de rounds antigos podem ser apagadas depois que o PDF da rodada existir e tiver sido conferido (o PDF guarda as imagens).
- Não diga no PDF que algo foi verificado sem o teste ou a captura correspondente.
