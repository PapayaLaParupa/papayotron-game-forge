# Complexidade: projeto novo

Use o nível pedido (Normal, Médio, Alto, Máximo; Máximo+, ++ e +++ seguem o fluxo do Máximo, ver `levels.md`). As fases usam os critérios de `quality-gates.md`.

## Fluxo por nível

**Normal:** Sonnet constrói direto a partir de um plano curto. Opus planeja só se o projeto for grande, aberto ou ambíguo. Avaliação mínima por capturas (nota ≥ 8).

**Médio (vulgo, Complexidade Sonnet):** Opus faz a direção inicial → Sonnet constrói a vertical slice em execution packets, com autorrevisão → Opus faz um quality audit integrado → Sonnet corrige e expande → Opus faz a auditoria final → Sonnet faz correções finais, se necessário.

**Alto (vulgo, Complexidade Opus):** Opus dirige (fase 0 e target matrix) → Sonnet constrói a vertical slice → Opus joga e julga (playability, fantasia, interação entre sistemas) → Sonnet corrige → Opus joga de novo → Sonnet expande → passes especializados (game feel, câmera, level/world design, profundidade, feedback, arte, densidade, UI) → revisão adversarial → correções → gate final.

**Máximo (vulgo, Complexidade Fable):** o mesmo fluxo de Alto, todo executado por Opus. Máximo+, Máximo++ e Máximo+++ usam esse mesmo fluxo com esforço xhigh, max ou ultracode (`levels.md`).

**Em todos os níveis, em jogos com visual:** ao fim de cada etapa envie ao usuário prints dos mesmos pontos fixos (round 0 = antes), conforme `evolution-shots.md`.

## Fases

1. **Direção.** Analise prompt, referências e gênero. Extraia princípios, não só aparência. Se tiver busca de imagens ou navegação, pesquise screenshots reais de jogos específicos do briefing ou do gênero para estudar composição, paleta, iluminação, câmera, HUD e legibilidade. Registre jogo, link e aprendizado quando a referência orientar uma decisão importante. Se não conseguir ver a imagem, não diga que viu. Referência serve para inspirar, nunca para copiar assets proprietários.
   - **Conjuntos grandes de referências visuais.** Se o usuário fornecer mais de ~10 imagens, não leia uma por uma (cerca de 1,5k tokens cada). Primeiro gere folhas de contato rotuladas (grade de miniaturas com o nome do arquivo impresso acima de cada uma, ex.: 12 por folha via script) e leia as folhas para levantar o conjunto todo (medido: 81 imagens em 7 folhas, ~10k tokens). Depois leia em resolução total só as poucas imagens que decidem layout e escala (mapas anotados, vistas aéreas). Entregue aos subagentes os nomes exatos de arquivo de que cada um precisa, não a pasta inteira. Para vídeos, extraia alguns quadros com ffmpeg para o mesmo formato de folha.
   - **Tradução de gênero.** Ao adaptar uma obra de outro gênero, liste os verbos de origem (resolver, conversar, escolher) e mapeie cada um para um verbo do gênero de destino (pular, escalar, cronometrar, usar uma habilidade). Não porte os puzzles de origem um a um. Transforme a referência de gênero do briefing em critérios mensuráveis na target matrix (fase 2), usando os gates de nível de `quality-gates.md` (seção 13), para que os agentes paralelos não otimizem só a lista de sistemas.
2. **Target matrix e sistemas críticos** (ver `quality-gates.md`, seção 1).
3. **Inventário de assets.** Registre, por importância visual e de gameplay: fonte inicial, requisitos de rig e clips, estado (aprovado ou em refinamento) e próximo ganho esperado. Reaproveite o manifesto do projeto. Detalhes em `assets-3d.md`.
4. **Vertical slice.** Construa uma parte pequena e representativa com os sistemas principais. Prove o *game feel* antes de provar quantidade de conteúdo. Exemplos: um trecho de cidade com movimento, câmera, traversal e interação; uma arena com arma, inimigos, feedback e HUD; um percurso curto com todas as ações de movimento.
5. **Playability e fantasia gates** (seções 2 e 3). Se falharem, bloqueie o polimento cosmético.
6. **Sistemas e conteúdo.** Expanda a partir da slice aprovada. Não expanda prematuramente um protótipo medíocre para um mundo enorme.
7. **Passes especializados e playtest** (seções 4 a 9), conforme o nível.
8. **Revisão e gate final** (seções 10 a 12).

## Projeto com narrativa

Antes de criar missões, cenas, lore ou personagens, confira o cânone do projeto (cronologia, motivações, locais, dependências) com as skills narrativas. Num mundo novo, estabeleça um cânone inicial mínimo e valide o conteúdo novo contra ele. Reutilize documentos que já existam; não crie arquivos vazios nem registros de lore por obrigação.
