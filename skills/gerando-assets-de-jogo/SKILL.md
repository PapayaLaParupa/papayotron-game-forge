---
name: gerando-assets-de-jogo
description: "Guia de geração de assets para jogos com as IAs que o usuário tiver: modelos 3D (Blender, Meshy, Tripo, Sogni ou outro gerador), arte conceitual, texturas, UI, VFX, sprites, animações, textos in-game, música e efeitos sonoros, sempre escolhendo a ferramenta pelo design/FERRAMENTAS.md e respeitando orçamento. Use SEMPRE que o usuário pedir para criar, gerar ou melhorar qualquer asset de jogo (modelo 3D, prop, personagem, rig, animação, textura, partícula, efeito, sprite, música, efeito sonoro) ou gerar imagens de referência para um gerador 3D, mesmo sem citar a skill."
---

# Gerando assets de jogo

Skill para decidir **como** gerar assets de jogo e **com qual ferramenta**, usando só o que o usuário tem e respeitando orçamento e qualidade.

## 0. Primeiro: quais ferramentas existem?

- Leia `design/FERRAMENTAS.md` do projeto. Se não existir, faça a configuração da skill `game-protocol` (`references/configuracao-de-ferramentas.md`) antes de gerar qualquer coisa: pergunte ao usuário quais IAs ele tem (imagem, 3D, vídeo, áudio, texto) e os tetos de gasto.
- **Use só o que está no arquivo.** As ferramentas citadas nesta skill (OpenRouter, NovelAI, Meshy, ElevenLabs, Suno etc.) são **exemplos testados**: se o usuário não tiver uma delas, pule para a próxima opção da mesma categoria ou para a alternativa gratuita.
- Antes do primeiro uso na sessão, faça uma chamada leve de teste (listar modelos, ver saldo). Falhou: marque "fora do ar nesta sessão" e siga com a próxima opção.
- Chaves de API só por variável de ambiente (`OPENROUTER_API_KEY`, `MESHY_API_KEY`, `NOVELAI_API_KEY`, `ELEVENLABS_API_KEY`…). Nunca no chat, em código versionado, logs ou entregáveis.

Skills relacionadas (carregue quando a etapa pedir e se estiverem instaladas):
- `openrouter` (API de imagens e de outros modelos), `novelai` (imagem e texto pelo NovelAI)
- `blender-para-jogos` (QA de malha, limpeza de modelo gerado, retopologia, UV, bake, PBR, rig, export)
- `sprites-2d-de-video` (personagem 2D animado e VFX a partir de vídeo)
- `assets-e-cenas-3d` (asset que faz parte de um cenário: conceito da área, kit modular, props de uma área, luz e VFX da cena)
- `criacao-de-modelos-detalhados` (personagem 3D em partes), `animacao-a-partir-de-video` (animação por vídeo)

## 1. Modelos 3D

| Ferramenta | Custo | Quando usar |
|---|---|---|
| **Blender** (se instalado) | Grátis; você cria via `bpy` headless (`blender -b -P script.py`) | **Primeira opção sempre que for viável:** hard-surface, props simples, arquitetura, estilizado/low poly, modulares, tudo em que topologia limpa e controle importam |
| **Gerador 3D do usuário** (Meshy, Tripo, Sogni, Rodin…) | Normalmente pago (créditos) | Formas orgânicas, detalhe escultural, personagens e criaturas, assets de destaque |
| **Sem Blender e sem gerador** | — | Geometria procedural na própria engine (CSG, malhas por código), com bevel e textura; diga ao usuário a limitação |

### Regras de orçamento
- Para cada serviço pago, use o teto do `FERRAMENTAS.md`. Se não houver teto anotado, **pergunte antes da primeira geração paga** quanto pode gastar, anote e acompanhe. Pare ao atingir o teto; pedir mais só com aprovação.
- Ordem quando mais de uma opção resolve: **Blender → gerador ilimitado/barato → gerador caro**.
- Nunca compre créditos, troque de plano ou faça upgrade sem autorização explícita.

### Regras gerais de geração 3D
- Referências: use as **3 vistas** da seção 3 quando o gerador aceitar várias vistas. Nunca envie uma folha com vários painéis como imagem única (a malha mistura os painéis): recorte as vistas antes.
- Prefira o modelo/modo do gerador que entrega **topologia limpa e polycount controlado** (ex.: no Meshy, Smart Topology T2.5 ou superior). Confira na documentação atual do gerador os nomes de modelo e parâmetros, sem adivinhar.
- Retopologia gera uma **nova malha**; mantenha a original até a nova passar nas checagens.
- Personagem em partes vai ao auto-rig como **um único personagem** (um esqueleto só). Teste em pose depois.
- Geração é assíncrona: acompanhe a fila, espere terminar, inspecione e só então dispare a etapa seguinte. Job falhou: leia o erro antes de reenviar.
- Exporte no formato da engine (GLB/FBX) e confira o asset no destino. Vários props por script no Blender: prefira um GLB "pack" com nós e materiais nomeados.

### Rig e animação de modelos gerados
**Roupas e partes soltas primeiro (obrigatório).** O auto-rig pesa a roupa nos mesmos ossos do corpo: túnica abre com as pernas, cauda se divide, ombreira dobra como músculo. Para todo personagem riggado: liste as peças soltas (túnica, saia, capa, cabelo longo, cauda, asas) e as rígidas (armadura, arma); dê às soltas cadeias de ossos próprias (3 a 5 ossos) e às rígidas um osso com 100% de peso. Procedimento: `assets-e-cenas-3d`, etapa 6C. Prova: folha de poses antes × depois.

**Rig:**
- Use o auto-rig do gerador do usuário (ex.: Meshy, com esqueleto padrão Mixamo para humanoides) ou o Mixamo (pelo navegador, com a conta do usuário já logada; nunca crie conta nem digite senha). Sem nenhum dos dois: rig no Blender (`blender-para-jogos`).
- Teste em poses extremas (braço acima da cabeça, agachado, giro de tronco). Falhou duas vezes no mesmo modelo: rig manual no Blender e registre no `LESSONS.md`.

**Animações:**
- Liste os clipes (idle, andar, correr, pulo, ataques, dano, morte) com duração e loop.
- Ordem: animação gerada pelo próprio gerador 3D (se o usuário tiver) → biblioteca compatível com o esqueleto (Mixamo ou pacotes com licença) → animação por chaves no Blender. Se o usuário tiver uma **IA de vídeo**, a melhor qualidade costuma vir da `animacao-a-partir-de-video` (vídeo de referência → animação); nesse caso as animações prontas viram rascunho.
- Avalie cada clipe: pé deslizando, contato com o chão, peso, loop sem salto, silhueta legível na câmera do jogo.
- Registre no manifesto: tipo de rig, origem de cada clipe, ajustes e gasto.

## 2. Portão de qualidade (todo modelo gerado)

Antes de entregar ou integrar um modelo de gerador:
1. Renderize 3 a 4 ângulos no Blender headless (ou na engine) e passe pelo QA da `blender-para-jogos` se ela estiver instalada. Confira polígonos, escala, normais, UVs, silhueta, costas, parte de baixo e partes finas.
2. Pergunte: **"Eu conseguiria fazer melhor no Blender?"** Sim (geometria simples, artefatos, topologia ruim) → descarte e faça no Blender. Não (forma orgânica complexa) → mantenha e limpe no Blender.
3. Ficou ruim e o Blender também não serve: gere de novo ajustando as **referências**, dentro do orçamento.

## 3. Imagens de referência para gerador 3D (3 vistas)

Só a vista de frente produz modelos piores. Para asset 3D gerado por imagem, gere **frente, lado e costas**:
1. Gere a **frente** primeiro.
2. Gere **lado** e **costas** usando a frente como entrada, numa IA que **edita a partir de referência** (ex.: GPT Image via OpenRouter), pedindo o mesmo objeto, cores e detalhes, só mudando o ângulo. Pode pedir as vistas numa folha só e recortar por script.
3. Padronize: mesma resolução, fundo liso neutro, luz chapada, objeto centralizado e inteiro, câmera quase ortográfica.
4. Personagens em A-pose ou T-pose, braços afastados do corpo.
5. Confira as três lado a lado antes de enviar; regenere a que divergir. Não encadeie edições (a identidade deriva): refaça da original.
6. Sem IA que edita por referência: gere as vistas a partir do mesmo texto e confira com rigor, ou envie só a frente.

## 4. Imagens 2D

**Qual IA usar:** a que estiver no `FERRAMENTAS.md`, na ordem de `game-protocol/references/configuracao-de-ferramentas.md` (seção 3). Regras que valem para qualquer uma:
- **Arte conceitual de ambiente e personagem:** use a IA preferida do usuário para isso (ex.: NovelAI para estilo ilustrado/anime, skill `novelai`). Até **3 tentativas** ajustando prompt ou seed antes de trocar de IA; anote o motivo da troca.
- **Jogo realista com conceito ilustrado:** passe a imagem aprovada por uma IA que edita por referência para gerar a versão "live action", mantendo composição e design.
- **Objetos, props, UI, texturas, partículas, decals:** IA de imagem geral (ex.: GPT Image ou Flux via OpenRouter). Um objeto por imagem, fundo liso.
- **Modelo nomeado pelo usuário:** use o ID literalmente. Gere **1 imagem de teste**, leia o custo e informe o preço por imagem antes do lote.
- **Orçamento:** estime (preço × número de imagens), acompanhe o gasto e pare no teto. Reaproveite imagens boas.
- **Sem nenhuma IA de imagem:** texturas procedurais (ruído, padrões, Pillow/numpy, shaders) e conceito só em texto; avise o usuário.

### 4.0 VFX
> **Todo VFX nasce de imagem**, quando há IA de imagem: corte, impacto, faísca, fogo, fumaça, explosão, aura, magia, escudo, poeira, rastro. A leitura principal do efeito é um sprite, flipbook ou GIF gerado, tratado (fundo removido, alpha suave, atlas) e tocado como billboard ou partícula. VFX feitos só com primitivas (esferas, cilindros, quads chapados) ou só com shader procedural costumam ficar muito ruins: use-os só como **complemento** do sprite. Antes de aprovar, prancha com o efeito no jogo ao lado de 2 ou 3 referências do moodboard. No Papayotron, siga `vfx-a-partir-de-video`. Sem orçamento ou gerador viável, avise e registre a pendência. Só substitua por código com autorização explícita do usuário para aquele efeito.

- **Com IA de vídeo:** gere um vídeo de referência do golpe com o efeito visível (câmera fixa, fundo liso, meia velocidade), leia quadro a quadro e replique o efeito sincronizado com a animação. Um vídeo só do efeito em fundo preto pode virar flipbook com alpha (`sprites-2d-de-video`, seção 5).
- **GIF ou folha de quadros por IA de imagem:** faça **1 teste**, confira se veio animação de verdade (vários quadros) e o preço. Se o modelo não animar, gere os quadros em grade e monte o GIF/spritesheet por script (Pillow/ffmpeg). Qualidade baixa ou média costuma bastar.
- Confira quadros, duração, loop sem salto, tamanho e legibilidade na câmera do jogo. Registre modelo, prompt e custo no manifesto.

### 4.1 Conceito de zona: vista aérea + panorâmica
Antes do blockout de cada zona nova, duas imagens: a **vista aérea** (plano) e a **panorâmica** (composição), depois conciliadas. Regras completas na `assets-e-cenas-3d`, etapa 1. Sem texto nem rótulos, nunca imagem de terceiros como entrada. Sem IA de imagem: planta desenhada por script + captura panorâmica do blockout.

### 4.2 Texto in-game
- Se o usuário escolheu outra IA para textos (ex.: NovelAI, skill `novelai`; ou outro modelo via `openrouter`), gere algumas variações com ela e **o Claude sempre revisa**: seleciona o aproveitável, corta exageros e corrige nomes, lore, tom e continuidade. Nada entra no jogo sem revisão.
- Sem outra IA: o Claude escreve direto, com o mesmo cuidado de tom e lore.

### Tipos de imagem
Partículas (fumaça, fogo, faísca, poeira, chuva); texturas tileáveis e mapas PBR; VFX; detalhes de cenário (grama, flores, musgo como cards com alpha); decals; skyboxes; sprites e spritesheets; UI (ícones, molduras, HUD); máscaras e utilitários (ruído, ramps, matcaps, trim sheets); concept art e conceito de zona.

### Cuidados técnicos
- **Transparência:** peça fundo transparente quando o modelo suportar; senão fundo chapado de cor única e recorte por script.
- **Tileável:** confira as bordas (deslocando a imagem 50%) e corrija emendas.
- **Potência de 2:** 256/512/1024/2048 conforme o uso.
- **Pós-processamento:** Pillow/numpy para recorte, normal a partir de height, spritesheets, canais empacotados.
- Salve organizado por tipo (`textures/`, `vfx/`, `particles/`, `references/`).

## 5. Música e efeitos sonoros

### Música
- **Com IA de música que só o usuário acessa (ex.: Suno):** você não tem acesso a ela. Nunca finja que gerou, ouviu ou aprovou uma faixa. Entregue **todos os prompts de uma vez** em `audio/MUSIC_PROMPTS.md` e na resposta, com: arquivo esperado (nome e pasta exatos), uso (menu, exploração, combate, chefe, vitória), duração e se faz loop, estilo (gênero, instrumentos, BPM, humor, em inglês), letra (`Instrumental` por padrão) e o que evitar.
- **Com IA de música por API:** gere dentro do teto, uma faixa por vez, e informe o custo.
- **Sem IA de música:** faixas livres (CC0/CC-BY, com crédito) ou silêncio com placeholder no caminho final.
- Dicas: descreva função + emoção + instrumentação; para loop, peça estrutura estável sem final dramático (emende depois com crossfade via ffmpeg); exploração e combate da mesma área com tonalidade e instrumentos compatíveis; 2 a 3 variações só das faixas principais; uma paleta sonora de 3 a 5 timbres para o jogo todo.
- Enquanto a música não chega, não bloqueie: placeholder ligado ao caminho esperado. Ao receber os arquivos: confira, normalize, corte loops, integre com fade e teste. Não marque como aprovado sem o usuário ouvir.

### Efeitos sonoros
- Base: bancos livres e Bfxr, conforme `game-protocol/references/sons.md`.
- **Com IA de efeitos sonoros (ex.: ElevenLabs):**
  1. Plano em `assets/audio/SFX_PLAN.md`, eventos ordenados por importância (ações do jogador, golpes, dano, sons-assinatura, ambiência principal, UI essencial).
  2. Primeira rodada: gere na IA só os **~20% mais importantes**; o resto vem dos bancos.
  3. Rodadas seguintes: informe quantos % já são da IA e o saldo, e pergunte uma vez se pode gerar mais, substituindo os do banco por ordem de importância.
  4. Acesso: MCP da ferramenta, API com chave em variável de ambiente, ou o site com a conta do usuário já logada (nunca crie conta nem digite senha).
  5. Olhe saldo e custo antes de gerar; sons curtos; 2 a 3 variações só dos principais; pare quando o saldo ou o teto acabar.
  6. Prompts concretos em inglês: fonte, material, ação, ambiente, caráter (ex.: `heavy wooden door slamming shut in a stone corridor, short echo`).
  7. Estilo retrô (8/16-bit): o Bfxr continua a primeira escolha.
  8. Mesmo tratamento e verificação do `sons.md`; no `CREDITS.md`, ferramenta, prompt, data e se a licença do plano cobre uso comercial.

## 6. Fluxo resumido para um asset 3D

0. **Faz parte de um cenário** (paredes, kit modular, rua, interior, vários props de uma área)? Siga a `assets-e-cenas-3d`. As perguntas de orçamento são feitas uma vez só, no início.
1. O **Blender** resolve bem? Faça e termine.
2. Se não, e houver gerador 3D no `FERRAMENTAS.md`: gere as **3 vistas** (seção 3), dentro do teto.
3. Gere no gerador 3D do usuário, com o modo de topologia limpa.
4. **Portão de qualidade** (seção 2).
5. Retopo e UV no Blender; rig pelo gerador, Mixamo ou Blender; teste em pose.
6. Limpe, otimize, exporte (GLB/FBX) e integre.
7. Relate: ferramenta usada, por quê, gasto, e para personagens o rig e a origem de cada animação.
