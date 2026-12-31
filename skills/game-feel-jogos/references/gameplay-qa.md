# Gameplay, percurso e QA perceptual

## Design antes da quantidade

- Defina primeiro a fantasia, os verbos e a decisão repetida que faz o loop divertido. Jogador vê oportunidade/ameaça, escolhe, executa, recebe consequência, avalia, progride. Faça uma seção vertical curta com início e objetivo, uma ação central, obstáculo/inimigo e vitória/retry. Se o loop for ruim, volume não cura.
- Esboce encontros em sequência: introduzir mecânica de forma segura, demonstrar em contexto, combinar sob pressão, descanso/recompensa, variação ou clímax. Garanta pelo menos duas decisões plausíveis onde gênero permite (rota, tempo, posição, recursos ou risco). Use layout e sinais para guiar sem trilho excessivo, não corredor longo repleto de props iguais. Teste tamanho/distância em tempo real de travessia, visibilidade, ritmo, atalhos e retorno. Arte e gameplay acompanham: a rota deve ser legível nas condições finais de luz.
- Tutorial: dê contexto e exija verbo real, não texto com 10 comandos de uma vez. Ação prevista deve caber no ritmo. Caminho natural e skip chegam a estado equivalente. Título→new→jogo→pausa→morte/retry→resultado→menu e save/load precisam usar fluxo normal.
- Recursos/balanceamento: faça tabela de quanto se consome/recupera, decisões de compra/forja, pacing e checkpoint, consequências de colapso. Não confunda mais NPCs com pressão; registre quantos estão atacando, onde ameaçam e se alternam contra jogador. Varie estratégias/seeds e teste dificuldade real sem invulnerabilidade ou recursos infinitos.
- Co-op: valide desconexão/reconexão, host/client, progresso, input e pause por jogador, condições de rede declaradas; loopback/headless não prova rede real, mic e controle físico. Só inclua quando o escopo exige.

## Matriz mínima: evidência técnica + percepção + jogabilidade

| Alvo | Teste determinístico | Prova de jogo |
|---|---|---|
| controle | input→estado→posição; frear/girar, buffer, cancel | vídeo normal + lado; sem slide/atraso perceptível |
| ação | contato válido/exterior, hit/miss/guard, dano 1x e ordem | câmera real, strip, reação e áudio coerentes |
| inimigo | padrões ativos, navegação, interrupção e morte | ameaça legível, janela de resposta e punição |
| FX/som | origem, spawn/cleanup, pause/resume, variantes | cena real, near/far, claro/escuro, ouvir mix |
| mapa/ritmo | caminho real, alvos, recursos, checkpoint, estados | começo→fim sem atalhos artificiais, duas decisões |
| estabilidade | seeds, input variável, restauração, FPS frame times | mesmo hardware/rota/composição, captura comparável |

Teste negativo faz parte: fora de hit window, press sem condições, cancel durante ativa, parede da câmera, alvo desaparece, item parcialmente inserido, morte durante pausa, reload, skip e reentrada. Compare antes/depois na mesma build/mesmo percurso sem desabilitar oponentes, limpar props nem recolocar personagem. Se usar fixture ou cheat para diagnóstico, rotule; não contar como aceite.

**Validação:** técnica (asserções), perceptual (vídeo/frames e som), lúdica (pessoa/controle normal, ritmo e decisões). Classifique cada coluna: aprovado, reprovado, não avaliado. Falha no feel barra declaração de polish mesmo se 100% testes passarem. Se humano indisponível, jogue via input automatizado real e não atribua diversão a esse resultado. Se câmera projection passa, verifique oclusão em imagem. FPS não equivale a latência de input; registre hardware/resolução/render/timing. 

## Auditoria temporal reproduzível

Use scripts/timeline_check.py na pasta deste skill, com CSV de eventos **normalizados e medidos**; não invente frame para completar teste. Cada run representa uma mesma ação e alvo. Exemplo sintético (não evidência de jogo):

    run,event,frame
    golpe1,input,100
    golpe1,prep,101
    golpe1,active,112
    golpe1,contact,114
    golpe1,reaction,114
    golpe1,recover,125

Regras (arquivo JSON):
    
    {"hz":60,"required":["input","prep","active","contact","reaction","recover"],
     "checks":[{"from":"input","to":"prep","min_ms":0,"max_ms":33.34},
               {"from":"active","to":"contact","min_ms":0},
               {"from":"contact","to":"reaction","min_ms":0,"max_ms":16.67},
               {"from":"contact","to":"recover","min_ms":0}]}

    python scripts/timeline_check.py --csv eventos.csv --rules regras.json

Tempos são exemplos de uma ação, não metas universais. A ferramenta falha se evento solicitado faltar, repetir ou violar limite. Use specs separadas para miss/block e múltiplas instâncias/alvos. Se vídeo, logue a correspondência com frames de render; scripts/frame_strip.py --video captura.mp4 --frames 100,112,114,125 --out tira.png extrai índices da gravação, não ticks e não afirma sincronização com log.
