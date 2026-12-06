# Assets: criação, 3D, personagens, animação e combate

Conteúdo: 1 Regra geral · 2 Ferramentas · 3 Política 3D por nível · 4 Pipeline de personagens e combate · 5 Evidência

## 1. Regra geral

Em projetos criativos, não fique preso aos assets que já existem. Quando criar ou polir assets melhorar de forma material a qualidade, a variedade, a identidade, a coerência ou o acabamento, **produza e integre** (não apenas sugira), respeitando escopo, artstyle e restrições do projeto. Isso inclui imagens, texturas, materiais, modelos 3D, props, elementos de UI, ícones, VFX, animações, shaders, áudio e assets procedurais.

Prefira variações novas quando a reutilização repetitiva estiver deixando o projeto genérico, artificial ou com cara de protótipo. Reutilizar é aceitável quando for deliberado ou houver restrição real (ferramenta indisponível, limite técnico, licença, orçamento ou tempo, risco de compatibilidade ou performance). Nesse caso, adapte o que existe da melhor forma.

Para cenários e cenas 3D (ruas, cidades, interiores, kits modulares, props de uma área), siga a skill `assets-e-cenas-3d`. Ela aplica esta política por nível e o `gerando-assets-de-jogo` num fluxo único; em **Médio**, os props dela também saem do Blender.

## 2. Ferramentas

Use qualquer ferramenta realmente disponível e adequada à etapa: scripts, geração procedural, editores, Blender (por MCP ou por scripts bpy), a engine do projeto, conectores de imagem e de 3D. Confirme acesso, contrato e arquivos reais antes de dizer que usou. Nunca invente integração, conexão, saldo ou créditos.

- **Imagens e texturas:** o Claude não gera imagem sozinho. Use a IA de imagem listada em `design/FERRAMENTAS.md` (API ou conector MCP). Sem nenhuma, use texturas procedurais ou pintadas por código, ou avise o usuário. Uma imagem gerada não é um material PBR validado: prepare e teste os mapas necessários, escala, resolução, seams, UVs e iluminação na engine.
- **Modelos 3D por geradores (Meshy, Tripo, Sogni e similares):** use só os que estiverem no `FERRAMENTAS.md`, dentro do teto de gasto. Se o usuário tiver plano ilimitado, confirme que o plano e o workflow escolhido realmente estão cobertos antes de rodar. Uso ilimitado não autoriza compra de créditos, troca de plano nem fallback para modo cobrado. Respeite fila, confirmação de jobs e idempotência.
- **Chaves de API:** nunca peça para colar no chat, nunca imprima, nunca inclua em código versionado, logs, exports ou entregáveis. Use variável de ambiente, arquivo local fora do controle de versão ou o canal de credenciais da ferramenta.
- **Assets prontos de terceiros:** só com licença e uso autorizados, conferindo artstyle e integração. Pesquisar screenshots de jogos para inspiração é permitido; extrair ou incorporar assets proprietários desses jogos não é.
- **Gate de assets do projeto:** se o projeto tiver um gate (ex.: uma lista de assets com `ready:true`), respeite-o. Assets obrigatórios e faixas exigidas ficam prontos e aprovados antes de gameplay ou blockout jogável. Placeholders pendentes não valem como base. Planejar layout e métricas antes do gate é permitido.

## 3. Política 3D por nível

**Normal:** escolha a ferramenta por qualidade, controle, compatibilidade e custo. Todas valem.

**Médio:** **toda** nova modelagem 3D, limpeza, UVs, texturas e materiais, rigging, skinning e animações são feitos no Blender. Isso vale para personagens, criaturas, móveis, props, estruturas e elementos 3D de VFX. Não use geradores 3D (Meshy, Sogni) nem baixe modelos, rigs, clips ou pacotes 3D prontos como atalho. O gerador de imagens continua liberado para referências e texturas. Se o Blender não estiver acessível, diga isso e pergunte antes de trocar a ferramenta. Preserve assets do usuário ou já aprovados; a restrição vale para produção nova e reposição.

**Alto e Máximo (base texturizada e refinamento gradual):**
1. Antes de produzir, organize o inventário por importância visual e de gameplay (fonte inicial, requisitos de rig e clips, estado, próximo ganho).
2. Produza a maior parte no Blender, **com texturas e materiais trabalhados**. Priorize criar móveis e props por conta própria. Reserve geradores 3D para alguns assets importantes ou complexos (personagens centrais, criaturas, objetos de destaque). Assets prontos adequados e autorizados são aceitáveis, principalmente VFX.
3. A base inicial precisa estar utilizável e aprovada na versão realmente usada.
4. A cada rodada, revise o inventário e refine ou substitua assets prioritários em lotes, considerando o gerador 3D do usuário (se houver no `FERRAMENTAS.md`) para trocar bases que limitam a qualidade. Priorize o que mais melhora a qualidade percebida nas câmeras reais do jogador.
5. Para cada candidato: limpeza ou retopologia, UVs, materiais, rig e pesos, animações exigidas. Imagem gerada serve de referência ou textura; a geometria vem de Blender ou de um gerador 3D. Uma imagem não conta como modelo pronto.
6. Exporte, reimporte e teste na engine antes de substituir a versão aprovada. Preserve escala, pivôs, sockets, colisões, clips, materiais e desempenho. Registre a troca e remova intermediários descartáveis.
7. Paredes, tetos, pisos, plataformas, móveis e decoração bem acabados podem ficar no Blender. Não troque um bom asset por um gerado só pela origem; exija ganho real e coerência de artstyle. Um modelo gerado não recebe aprovação automática.

Em **Alto**, as animações são autoradas por Opus (`opus-builder`) desde o primeiro passe. Em **Máximo**, Opus executa tudo.

## 4. Pipeline de personagens, rigging e combate (FP/TP)

Use quando criar, integrar ou polir personagens, criaturas, equipamentos, animações e combate. Escolha só as etapas pertinentes e use as skills correspondentes **se estiverem instaladas** (nomes em `skills-routing.md`).

| Etapa | O que fazer |
| --- | --- |
| Modelo, texturas e fonte | Gerador 3D ou Blender conforme a política do nível. Registre referências, candidatos, procedência e custos. Não gere de novo um modelo adequado. |
| Limpeza | Identidade, silhueta, anatomia, contagem de polígonos, UVs, materiais, escala, eixos e exportação. Limpeza aprovada não significa rig ou animação aprovados. |
| Humanoides e equipamentos | Rig adequado, pesos em rest pose, deformações, grip e sockets, clips necessários. Conferir foot sliding, contato com o chão, loops, ataques, hit e death. |
| Criaturas | Rota por anatomia e body plan: gaits e contatos próprios, asas, mandíbulas, membros, ataques e mortes coerentes. Não imponha rig humanoide a toda criatura. |
| Integração na engine | Avatar ou rig correto, prefab real, retargeting quando necessário. Preserve a engine e a arquitetura do projeto. |
| Câmera FP/TP | Mouse-look ou orbit, pitch, follow, oclusão, lock-on, espaços estreitos, vários alvos, enquadramento e controles. |
| Mecânicas de combate | Startup, active e recovery, cancelamento, guarda, esquiva, parry, interrupção, hitboxes, alcance, direção, contato único e resultado autoritativo. VFX, som e reação coincidem com o impacto real. |
| Animação de combate | Malha skinned real, braço, cotovelo, pulso e mão, grip e caminho da arma. Antecipação, contato, transferência de peso e recuperação. Inspecione frames-chave e transições nas câmeras realmente usadas. |
| Polimento de combate | Revise corpo do atacante, efeito, contato e reação do alvo. Separe legibilidade e timing de direção de arte e identifique o critério mais fraco. |

Adaptação ao projeto atual: exemplos de skills de terceiros (roster, nomes de personagens, caminhos, importadores, scripts de medição, fornecedor exclusivo, referências de outros jogos, limites numéricos de rig) não são arquivos nem preferências deste projeto. Verifique o que existe de fato e use as ferramentas autorizadas. Defina ou reutilize o contrato de anatomia, clips, velocidade, sockets, contato, escala e engine. Não altere stats, combate ou arquitetura como efeito colateral de um asset.

## 5. Evidência que fecha o ciclo

Exporte o artefato e reimporte numa cena limpa antes de avaliar rig e clips. Confira pesos e deformações na malha, contato de pés e equipamento, loops e transições, hit, death, reset e desempenho. Depois valide na engine e no gameplay, à distância e pelas câmeras do jogador.

Arquivo copiado, armature criada, task enviada ou teste estrutural passando **não** provam qualidade visual nem integração completa. Um render bonito não prova um asset pronto. Para combate, use cenários reproduzíveis, gravação ou sequência de frames em velocidade real e relacione pose e frame à janela ativa, trajetória, hitbox, evento autoritativo, VFX, som e reação. Capturas com o relógio pausado ajudam no diagnóstico, mas não medem FPS. Entregue o artefato integrado e os defeitos verificados que ainda restarem; limpe intermediários descartáveis depois da validação.
