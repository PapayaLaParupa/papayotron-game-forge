---
name: level-design-jogos
description: Level design jogável (2D ou 3D) - plantas cotadas, rotas com escolhas significativas, encontros, puzzles, narrativa ambiental e gatilhos reativos. Use para criar ou refazer fases, zonas, arenas, interiores, plataformas e percursos; não para prop isolado ou bug sem mudança de layout.
---

# Level design de jogos

O mapa é um argumento jogável, não uma estrada entre assets. O jogador deve aprender, escolher ou aplicar algo que só faz sentido naquele lugar. Leia o brief e a mecânica real; preserve direção aprovada, papel, orçamento e gênero. Não imponha bifurcações artificiais a corredores intencionalmente lineares: se a progressão é linear, o espaço ainda pode variar táticas, exposição, tempo, verticalidade e decisões locais. Nenhum requisito pede expansão fora do escopo.

## 0. Fazer as skills trabalharem
Antes de planejar, consulte o inventário de skills solicitado/ativado e o contrato da rodada. Leia o corpo real das pertinentes (incluindo referências usadas), não só nomes. Converta o que muda a decisão em uma linha de rastreio com fonte, regra, decisão concreta e prova. Ao delegar, passe essa lista delimitada junto de arquivos, planta, critério e checkpoint; cada executor confirma leitura da seção que precisa. Use [método de aplicação das skills](../direcao-criativa-jogos/references/aplicar-skills.md). Se indisponível, declare; não finja leitura nem chame outra IA sem autorização.

## 1. Projetar antes de construir
- Escreva tese espacial específica, objetivo jogável, estado inicial/final, como jogador descobre objetivo, e a lembrança que a fase produz. Escreva premissa -> acontecimento no lugar -> alteração do espaço -> ação -> consequência. Se apagar o tema e a fase continuar idêntica, rederive a decisão.
- Faça pelo menos duas alternativas espaciais/táticas plausíveis, incluindo uma simples. Compare emoção, ritmo, leitura, decisão, risco, recompensa, custo e dificuldade; escolha uma, não junte todas.
- Produza planta autoral ANTES de geometria definitiva. Uma única fonte editável em unidades do jogo com norte/eixos, escala, limites, alturas, larguras, volumes/polígonos, rotas, adjacências, entradas/transições, obstáculos/cobertura, spawns, patrulhas, props de jogo, itens e sinais, câmeras/sightlines e todos os triggers. Para 3D, corte/plantas por pavimento quando houver sobreposição. Para 2D, indique saltos, altura e distâncias relativas ao movimento real. Não desenhe imagens decorativas desvinculadas do runtime. IDs estáveis; props de ambientação repetíveis podem vir de grupos determinísticos com semente, posição e função.
- Para cada beat: preparação/indício, ação ou decisão, resposta, desfecho, respiro. Planeje desafios que combinam o verbo central a uma regra do lugar; diferencie os encontros por decisão, não por quantidade de inimigos. Atalho, retorno ou reutilização de uma informação é ganho se mudar como se joga.
- Cada rota A/B a um mesmo objetivo: escreva na planta o que o jogador consegue perceber ANTES de comprometer-se, o que ganha/perde, risco, custo/tempo/recurso, tática, recompensa/consequência, condição de entrada/saída e como volta/reage ao fracasso. Uma opção não pode ser a versão só mais longa e pior da outra. Teste perfis distintos (furtivo/agressivo, seguro/rápido, explorar/progredir, conforme gênero). Se a mesma opção domina em todos, reprojete ou elimine a falsa escolha. Não obrigue tudo ter dois caminhos: justifique fase linear e inclua decisões locais quando o projeto permite.
- Para cada evento/trap/NPC: ID no mapa, condição de entrada, pré-condição, estado, ação, feedback, resultado, repetição, recuperação e efeito se ocorre fora de ordem. Não amarre o progresso a uma animação, fala ou inimigo já morto; preserve causa e consequência. Reserve espaço/câmera para antecipação, ação e recuo. Não crie eventos sem razão narrativa/mecânica.

## 2. Gate de planta / implementação
Crie o registro curto usando [contrato e exemplo](references/contract.md). Use a ferramenta:
```
python <skill>/scripts/level_gate.py pre <registro.json> --root <projeto>
```
Ela gera planta SVG legível a partir de dados (abra e critique; enriqueça com planta por pavimento, cortes e quadros 3D quando necessário). Pre congela o hash da decisão e exige mapa espacial, rotas/testes, ledger de skills e eventos. Se falhar, não construa até corrigir. Se já houver brief/planta equivalente, referencie e adapte seus dados em vez de redesenhar tudo de novo. Não confunda mapa que compila com mapa bom.

Primeiro blockout jogável sem material caro: compare medidas, visibilidade de objetivo, colisão/cápsula, salto, câmera, respawn, navmesh, percurso e alternativas sem god mode. Acople uma fatia do encontro real, com trigger, reação, recompensa e saída. Teste normal e fora de ordem, depois critique o pior ponto que faz escolher o caminho fácil. Corrija o layout, não esconda em props. Só então casca, grupos de props com histórias, luz, som, VFX e polimento; consulte arte-de-mundos-jogos para estética e game-feel-jogos para ação. Reteste na velocidade real.

## 3. Gate de entrega
Prove que cada rota prometida funciona de ponta a ponta, que a escolha tem consequência diferente e que a orientação funciona a partir da entrada sem coaching. Teste ao menos uma tentativa adversa relevante; em fase reativa, gatilhos em ordens plausíveis distintas, matar/sair/voltar antes de fala, falhar e recarregar. Compare cada alternativa com o seu motivo de existir: se bot atravessa mas pessoa não entende/tem escolha, reprovou. Grave capturas/replay e logs, não mapa ou plano como prova de gameplay. Registre resultado separado de layout, experiência e comportamento; identifique o que não foi testado por humano.
```
python <skill>/scripts/level_gate.py close <registro.json> --root <projeto>
```
Retorno não zero bloqueia declarar a fase pronta. Se orçamento/pausa chegou, salvar e listar NÃO AVALIADO; nunca extrapolar. O gate confirma estrutura e arquivos, não julgamento estético, real execução nem qualidade semântica; hard enforcement só com integração externa autorizada. Mantenha requisitos do usuário.

## Referências
- [Contrato e exemplo](references/contract.md). Leia antes de pre/close. Único desenho/material a congelar é a decisão, não os arquivos finais: se revisão mudar a planta, arquive a anterior, regenere e rode pre antes de refazer o trecho.
