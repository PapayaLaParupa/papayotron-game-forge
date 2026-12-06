---
name: "revisoes-de-estudio"
description: "Revisões de estúdio para jogos (adaptadas do Claude Code Game Studios, MIT) - balanceamento de combate, economia, progressão e loot por números; escopo do plano contra o feito (essencial em jam); relatório de playtest; localização PT/EN/ES; checklist de publicação no itch.io; sempre com a regra de que sem dados o veredito é NÃO AVALIADO, nunca aprovado. Use quando o usuário pedir para checar balanceamento, escopo ou \"estou fugindo do plano\", organizar feedback de teste, traduzir o jogo, preparar para publicar ou entregar na jam, mesmo sem citar a skill."
---

# Revisões de estúdio

Do **Donchitos/Claude-Code-Game-Studios** (49 agentes e 74 skills de processo de estúdio) entrou só o que as skills deste pack ainda não cobrem. Sprints, épicos, ADRs, GDD formal, hooks e a hierarquia de agentes ficaram de fora: o `game-protocol` já faz o papel de processo, níveis, gates, prints e PDF; o `desenvolvedor-de-ideias-de-jogo` já faz o brainstorm; o `criar-jogo` já organiza o projeto. Se algo aqui bater com o `game-protocol`, ele manda.

## Regra que vale para toda revisão: sem dados, NÃO AVALIADO

Antes de qualquer relatório, liste o que a revisão precisa ler (dados, código, plano, notas) e marque cada item como `ENCONTRADO` ou `AUSENTE`. Seção sem dado = **`NÃO AVALIADO — SEM DADOS`**, dizendo o que faltou e qual skill ou passo produz. Nunca preencha estimando nem dê "aprovado" para algo que não foi medido: uma busca que não achou nada porque não havia o que buscar não verificou nada. `NÃO AVALIADO` é resposta certa, não fracasso. Veredito vem do pior achado; um problema medido vale mais que uma lacuna.

## 1. Balanceamento

Quando o jogo tem números de combate, economia, progressão ou loot (RPG, roguelike, ação com upgrades). Leia os dados do jogo (resources da Godot, JSON, tabelas no código) e os alvos em `design/` (o que o jogo pretende: tempo para matar, curva de XP, preço). Valor sem alvo declarado vai para "precisa de alvo", não é julgado.

- **Combate:** DPS de cada arma ou habilidade por nível; tempo para matar por nível; opção que domina todas as outras; defesa que cria estado imortal; resistências e fraquezas.
- **Economia:** cada fonte e cada dreno de recurso, com taxa; acúmulo projetado no tempo; loop de recurso infinito; drenos que acompanham a renda; item que nunca vale comprar.
- **Progressão:** curvas de XP e de poder; zonas mortas (muito tempo sem ganho); picos de poder; portões de conteúdo contra o poder esperado; grind ou atalho que quebram o ritmo.
- **Loot:** tempo esperado até cada raridade; matemática da "pity"; item inútil em algum estágio; pressão de inventário.

Rode as contas em script (não no olho) e, quando ajudar, simule partidas com o bot do jogo. Relatório: fontes lidas; saúde (`CRÍTICO` = estratégia dominante, progressão impossível ou economia sem dreno; `ATENÇÃO` = valores fora do alvo; `NÃO AVALIADO`; `SAUDÁVEL`); tabela de fora do alvo (valor, faixa esperada, real); estratégias degeneradas; correções por prioridade. Correção de número entra no editor do jogo (banco de dados do `criar-jogo`), nunca hardcoded, e a revisão roda de novo depois.

## 2. Escopo

Compara o plano com o que existe. Use a cada rodada de uma **jam** e quando o usuário perguntar se está fugindo do plano.
- Plano: o prompt do `desenvolvedor-de-ideias-de-jogo`, `design/` ou a lista da rodada do `game-protocol`. Plano ausente ou sem itens = `NÃO AVALIADO` (nunca "0% de mudança").
- Atual: o que está implementado (código, cenas, editor), TODO/FIXME, histórico do git.
- Saída: itens acrescentados (de onde vieram, se fazem sentido, esforço P/M/G), itens retirados, mudança líquida em %, riscos de prazo, qualidade e integração, e recomendação: **cortar**, **adiar**, **manter**, **decidir com o usuário**. Até 10% = no rumo; 10–25% = ajustar; acima de 25% = cortar ou replanejar. Preserve o núcleo da experiência antes dos enfeites.

## 3. Relatório de playtest

Transforma notas soltas (do usuário, de amigos, de comentários do itch.io ou de vídeos) em feedback acionável: dados da sessão (quem, versão, duração, plataforma); primeiras impressões (5 min); o que funcionou; pontos de dor; onde travou ou se perdeu; bugs (passos, gravidade); balanceamento sentido; comparação com o objetivo da rodada; ações priorizadas. Grave em `design/playtests/<data>.md` e leve as ações para a próxima rodada do `game-protocol`.

## 4. Localização (PT, EN, ES)

- **Varredura:** texto do jogador hardcoded fora do `tr()` da Godot; frases montadas por concatenação; `%s` em vez de marcadores com nome (`{nome}`); número e data sem formato local; texto dentro de imagem; plural e gênero presos na lógica.
- **Extração:** tabela de strings (CSV ou `.po` da Godot) com chave `categoria.sub.descricao` e uma coluna de contexto para cada texto (onde aparece, limite de caracteres, significado dos marcadores).
- **Tradução:** equivalente natural, não literal; em rima e música, manter rima e clima (ou a regra que o usuário der). Diálogo e lore gerados por outra IA passam por revisão do Claude antes.
- **Validação:** chave sem tradução, marcador faltando ou sobrando, texto passando do limite, plural, chave órfã, tradução desatualizada, fonte sem acento ou "ñ".
- Prova: print das telas principais em cada idioma (texto cortado é defeito).

## 5. Publicação no itch.io (e entrega de jam)

Checklist antes de subir; cada item marcado com prova ou `NÃO AVALIADO`:
- **Build:** export de release limpo da Godot (o editor F1 e o visualizador de modelos fora do pacote, regra do `criar-jogo`); versão certa; tamanho dentro do limite do itch.io; abre e roda do zero numa pasta nova (e no navegador, se for HTML5: teste o build web exportado, não o editor).
- **Qualidade:** nenhum bug crítico aberto; caminho principal jogado do início ao fim pelo bot; FPS dentro da meta no PC mais fraco que o jogo promete suportar (`cartoony-rendering`, fallback); nada de placeholder visível (`PLACEHOLDER` do manifesto zerado ou aceito pelo usuário).
- **Conteúdo:** todo texto revisado; créditos completos (ferramentas de IA usadas, bancos de som, fontes, licenças dos assets); licenças conferidas (atenção ao que é não comercial).
- **PC:** teclado e mouse; controle, se o jogo prometer; janela, tela cheia e resolução; configurações salvam.
- **Página:** capa, prints, GIF, descrição, controles, tags e classificação honestas, build para download ou navegador decidido e testado.
- **Jam:** regras e tema da jam cumpridos (ex.: só personagens de domínio público, se a jam exigir), prazo, e o que a jam exige declarar sobre uso de IA.
- O upload (butler ou site) só com o usuário: não crie conta nem digite senha.