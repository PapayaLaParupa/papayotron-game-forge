---
name: direcao-criativa-jogos
description: Direção criativa de jogos - alternativas contrastantes, consequências jogáveis, contribuição autoral e gates verificáveis. Use ao criar jogos, áreas, mecânicas, narrativa, interfaces, momentos ou redesenhos com liberdade criativa; não para bugs isolados ou execução de direção já aprovada.
---

# Direção criativa de jogos

A entrega não é a lista de features pedida. É a experiência que o usuário queria obter com elas. Descubra o que torna a experiência específica, tome decisões e materialize o melhor recorte possível.

**Contrato obrigatório quando acionada:** cumprir G0, G1, G2 e G3 abaixo. Não avançar em lote sem G1; não declarar pronto, fechar cartões criativos nem aprovar entrega sem G3. O protocolo do projeto, orçamento, permissões, direção congelada e pedidos explícitos prevalecem. Não introduzir outro modelo, gastar cota adicional, refazer conteúdo aprovado ou alterar o escopo sem autorização. Encerrar no limite e registrar parcial de verdade.

## G0 — Transformar o pedido em intenção, sem inventar permissões

Antes de editar, leia brief/prompt, feedback recente, referências e implementação atual (se houver). Separe requisitos do usuário, decisões congeladas, hipóteses e espaços que ele delegou. Liste cada requisito com ID, fonte e teste. Identifique o efeito **sobre o jogador/espectador** e a maior distância entre a intenção e a versão atual. Em projeto novo, use interpretação literal mínima como baseline realista, não um espantalho.

Escreva uma tese que resolva pelo menos um conflito concreto: "quando X disputar com Y neste recorte, vence Z porque o jogador percebe W". Não aceite "qualidade AAA", "mais imersivo" ou "mais criativo" como critérios. Defina aquilo que o jogador faz, entende, sente ou escolhe e como observar se ocorreu.

## G1 — Escolher criatividade antes de construir

Para a decisão de maior impacto da unidade atual (uma área, encontro, cena, interface ou loop), compare **três caminhos**: baseline literal viável e pelo menos duas alternativas de mecanismos realmente distintos. Não contar remixes cosméticos/nome/paleta de uma mesma ideia. Para cada alternativa: ação do jogador, estado que muda, feedback e consequência; vínculo específico com a premissa/referência; impacto na experiência, custo/risco e teste que a pode refutar. Escolha com motivo, descarte os demais com motivo. Se a direção foi aprovada por outro, alternativas só dentro do espaço delegado: não substituir a decisão do diretor.

Fazer pelo menos uma contribuição **não ditada palavra por palavra**, diretamente a serviço do objetivo, dentro do recorte e orçamento. Pode ser cortar excesso, criar contraste, unir narrativa e mecânica, tornar antecipável um destino, antecipar um problema de UX, transformar situação roteirizada em estado reativo, elevar composição ou encerrar o arco. Não é obrigação de adicionar sistema, mapa, lore ou feature. Aponte a lacuna concreta, a mudança em relação ao baseline e como o resultado será observável. Se não existe liberdade ou ganho seguro, registre a justificativa, preserve o aprovado e trate como execução restrita em vez de declarar inovação.

**Prova de identidade:** se trocar os nomes, a paleta ou os personagens pelo tema de outro jogo, a decisão criativa continua exatamente a mesma? Se sim, rederive da premissa, espaço, história, função, ritmo ou público — não adicione adereços. Uma mecânica genérica pode funcionar como suporte, não como a única assinatura da experiência.
**Prova de consequência:** toda ideia escolhida precisa mudar o que a pessoa faz, percebe, aprende, antecipa ou decide. Sem consequência verificável, não é ganho.

Use o registro [contrato de decisões](references/contrato.md); copie o JSON de exemplo de estrutura para um arquivo de rodada, preferencialmente junto ao brief existente, sem duplicar todo o protocolo. Antes de implementar, execute `python <skill>/scripts/creative_gate.py pre <registro.json> --root <projeto>`. Não pule se retornar erro. Para execução delegada, forneça no pacote apenas tese, requisito, alternativas selecionadas, exclusões e gates; respeite papéis do usuário.

## G2 — Fazer a ideia funcionar em uma fatia real

Implemente a contribuição no meio real de consumo: engine/jogo, cena renderizada, UI navegável ou arte no enquadramento final, não só concept, roteiro ou descrição. Priorize o menor trecho que demonstre o ganho antes de multiplicar conteúdo. Para trabalho extenso, garantir fio principal jogável com estados e depois elevar a fatia; para revisão visual/narrativa, comparar o trecho crítico com contexto, e não começar refação em massa. Use a régua técnica apropriada ao projeto e, quando aplicável, arte-de-mundos-jogos ou game-feel-jogos.

Abra e analise a evidência realmente gerada: sequência de antes/durante/depois ou antes/depois equivalente, ação normal e condição de falha; em gameplay, jogar/observar inputs reais e recuperação, não só chamar métodos ou bot ideal. Identifique o pior defeito que o jogador notaria. Faça uma correção focalizada ou escolha alternativa mais simples; reavalie. Se estiver na direção errada, preserve sistemas/arte aprovados e troque a solução, não maquie. Teste mudanças emergentes: escolhas plausíveis que o roteiro não previu, desistir, voltar, repetir, morrer, pular, fora de ordem; selecione apenas casos relevantes.

### Régua específica (escolha o que melhor prova a intenção)
- Experiência espacial: antes de atravessar, o jogador vê/ouve um destino; durante, rota e risco distinguíveis; depois, progresso e retorno entendidos sem instrução externa. Não medir apenas metros ou props.
- Narrativa: detalhe ambiental/gesto/timing muda a interpretação e a ação; leitor sem explicação consegue inferir o fato pretendido sem revelar segredo proibido. Não contar falas ou colecionáveis.
- Mecânica: ação, resposta e consequência distintas do baseline; na próxima tentativa há decisão informada diferente. Teste funcionamento e leitura em velocidade normal.
- Arte/UI: composição, hierarquia, primeira leitura e ação visível no contexto final; escolha/erro/retorno legíveis. Não contar imagens ou elementos.
- Momento memorável: preparar, fazer a pessoa participar, consequência, eco. A prova precisa mostrar a sequência completa, não o clímax solto.

## G3 — Aceite bloqueante baseado em evidência

Registre as provas como arquivos reais e os critérios como expectativa, observado, aprovação/reprovação/não avaliado. Inclua uma comparação da contribuição escolhida com o baseline (mesma condição ou diferença explícita) e um teste que possa contrariar a ideia. Não inventar impressão humana: distinguir testador humano, replay/execução automatizada, análise visual, leitor sem contexto e análise estática. Revisor independente se autorizado/disponível; senão faça segunda leitura crítica e marque como autorrevisão, não revisão independente. Avaliar o ganho, não elogiar esforço. Não use nota média para encobrir falha obrigatória.

Execute `python <skill>/scripts/creative_gate.py close <registro.json> --root <projeto>`. Saída diferente de zero **bloqueia** declaração de pronto; corrigir e repetir se couber. Orçamento/pausa ordenada pelo usuário prevalece: salvar estado, listar falha ou não avaliado, não marcar completo. O script fiscaliza estrutura, estados e existência/hash de provas, não consegue inferir qualidade semântica ou obrigar a plataforma a chamá-lo. Só uma integração externa (como a trava do Papayotron) impede um agente que simplesmente não execute a skill de encerrar.

## Referências condicionais

- [Contrato de decisões e uso do gate](references/contrato.md): campos reais, como validar, combinar com Papayotron e parar sem inventar sucesso.
- [Receitas de decisão](references/decisoes.md): ler quando a tese, alternativa ou contribuição estiver genérica; exemplos transferíveis e anti-exemplos.

Nenhuma quantidade fixa de horas, props, sistemas ou linhas garante o resultado. Um teste de qualidade não é um objetivo a ser maximizado. Produza experiência, não documentação para simular progresso.

## Integração de level design e aplicação das skills

Para criar/refazer espaços jogáveis (não mero prop/bug), use [level-design-jogos](../level-design-jogos/SKILL.md) antes da construção: planta própria com coordenadas, escolhas, narrativa e eventos reativos, prova de cada rota. O mapa não é só composição nem teste de travessia. Aplique o [método de rastrear uso real das skills](../direcao-criativa-jogos/references/aplicar-skills.md) às skills pertinentes: ler -> decisão -> artefato -> prova; sem fingir aplicação. No orçamento ou pausa, registrar parcial. Não substituir direção aprovada.
