---
name: game-feel-jogos
description: Gameplay, combate, movimento, animação, câmera, game feel, timing, inimigos, feedback, som, VFX e progressão. Use em jogos novos, ações que parecem duras ou sem peso apesar de passar nos testes e revisões de jogabilidade.
---

# Game feel

Objetivo: fazer o jogador querer repetir a ação, não simplesmente fazê-la funcionar. Este skill cobre ação e sensação; arte de mundos, modelos, iluminação e UI ficam em arte-de-mundos-jogos. Respeite a direção e a divisão de papéis do projeto; não assuma autorização para substituir outro agente ou gastar créditos externos.

## Ciclo obrigatório

1. **Defina a sensação e a decisão do jogador.** Leia brief, gênero, câmera, controles, contrato e feedback real. Traduza referências em verbos, ritmo, peso, risco/recompensa, alcance, áudio e legibilidade. Estabeleça o que não pode mudar. Se game existente, filme a versão atual no percurso real e registre input, eventos, FPS e falhas. Preserve baseline reproduzível.
2. **Faça um único núcleo jogável primeiro.** Uma pequena arena/percurso, uma ação primária, um adversário/obstáculo e uma consequência real. Teste com controles normais; a ação deve funcionar e ser satisfatória sem depender de cenário bonito ou contagem de assets. Não expanda mapa/armas/chefes enquanto a base estiver ruim.
3. **Componha a partitura da ação antes de escrever sistemas.** Input → resposta imediata → antecipação legível → ação/aceleração → contato real → consequência simultânea (reação, áudio, FX, hitstop local, impulso) → seguimento → recuperação/cancelamentos intencionais. Desenhe poses e curva; identifique marcadores e janelas com unidade/relógio. Diferencie acertar, errar, bloquear e interromper.
4. **Implemente movimento e ação como uma unidade.** Uma fonte de verdade para fases, trajetória e evento; derive colisão, trail, som e recuperação dela. Utilize pose/posição efetiva do item/corpo, não um proxy distante. Input, física, pose renderizada e feedback precisam concordar. Câmera/IK/blends não podem apagar contato nem controle. Não escolha números apenas por parecerem profissionais.
5. **Valide em jogo normal com evidência.** Percurso real, oponente real, câmera real. Grave curto trecho antes/depois e faça tiras com poses de antecipação, contato e recuperação. Inspecione em velocidade normal e quadro a quadro; logue os eventos no mesmo relógio. Testes automatizados são necessários, mas nunca suficientes. Um print bonito, bot que chega ao fim, contador de clips ou FPS isolado não comprovam sensação.
6. **Corrija por causa.** Se algo parecer flutuante, descubra se é deslocamento por ciclo, suporte, blending, root motion, curva, IK ou câmera. Se impacto parecer falso, compare contato, reação, pausa e áudio no frame. Ajuste uma hipótese, reteste, preserve melhorias. Nunca relaxe teste para declarar sucesso.
7. **Só então expanda.** Reutilize núcleo medido, varie inimigos, rotas, recompensas e ações. Faça regressão de contato, input, vida/morte, save/retry e desempenho. Termine no limite de orçamento, registre estado e próximos testes; não ultrapasse teto para perseguir polish.

## Regras que impedem regressão

- Layout deve fornecer decisões interessantes e ritmo, não só distância percorrida. Gameplay e direção artística têm donos explícitos.
- Animações devem ser próprias da ação, anatomia, prop e estilo. Proibido tratar placeholder genérico, retarget inadequado, pose invertida, passo deslizando ou clip apenas cadastrado como final.
- Anticipação, recuperação e peso são deliberados; responsividade não significa cancelar todas as consequências. Use buffer, feedback de rejeição e regras de cancelamento declaradas.
- Um golpe não produz dano, sangue ou som antes de contato válido. Forças virtuais, dano e feedback não podem divergir em interrupção ou hitstop. Não congele globalmente a simulação como solução automática.
- Efeitos devem melhorar leitura e materialidade, jamais esconder problemas. Não substitua animação por tremor ou um card brilhante; calibração por tamanho de tela, contexto, luz e distância.
- Não acrescente geradores pagos, música, plugins, sessões de modelos ou agentes sem autorização. Respeite licenças e orçamento.
- Registre o que é **medido**, **observado em vídeo**, **relatado anteriormente**, e **não verificado**. Não chame uma comparação estática de teste humano.

## Referências sob demanda (leia antes de implementar)

- [Combate, controle e câmera](references/combate-movimento.md): movimento, partitura, colisão e inimigos.
- [Animações e rig](references/animacoes.md): produção, retarget, root, suporte, prop e prova no jogo.
- [Efeitos e timing](references/efeitos-timing.md): VFX, hitstop, áudio e ciclo de vida.
- [Gameplay, level encounter e QA](references/gameplay-qa.md): decisões, ritmo, onboarding, testabilidade e comparação A/B.

## Ferramentas locais

- scripts/frame_strip.py: extraia frames exatos de gravação local por índice, com ffmpeg/ffprobe e Pillow; não modifica o vídeo. Útil para provar pose/contato/transição.
- scripts/timeline_check.py: valide CSV normalizado de eventos por execução e regras JSON de diferença temporal. Exige um relógio comum; não infere eventos ausentes. Consulte o exemplo em gameplay-qa.

## Entrega

Informe ações implementadas, decisões de design, sensação pretendida, comparação antes/depois, evidência do caminho real e testes de falha. Declare pendências humanas, áudio, controle físico, desempenho, compatibilidade e integração se não medidos. Não marque "polido" sem validação comparativa. Se a sensação falhar, priorize o conserto sobre mais conteúdo.

## Integração de level design e aplicação das skills

Para criar/refazer espaços jogáveis (não mero prop/bug), use [level-design-jogos](../level-design-jogos/SKILL.md) antes da construção: planta própria com coordenadas, escolhas, narrativa e eventos reativos, prova de cada rota. O mapa não é só composição nem teste de travessia. Aplique o [método de rastrear uso real das skills](../direcao-criativa-jogos/references/aplicar-skills.md) às skills pertinentes: ler -> decisão -> artefato -> prova; sem fingir aplicação. No orçamento ou pausa, registrar parcial. Não substituir direção aprovada.
