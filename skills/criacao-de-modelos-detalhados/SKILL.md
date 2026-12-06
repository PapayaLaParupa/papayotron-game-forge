---
name: "criacao-de-modelos-detalhados"
description: "Personagem, criatura ou robô 3D detalhado a partir de imagem: gerar em partes (corpo, cabeça, roupas, armadura, acessórios, armas), montar no Blender, rig e física de cauda/capa/fitas. Passe de 1h padrão; 6h para polimento."
---

# Criação de modelos detalhados

Método de dois passes para personagens (e criaturas ou props complexos) em que o modelo inteiro de uma vez sai borrado. Vem de um teste real de "1 minuto × 1 hora × 6 horas" com o mesmo personagem (raposa samurai estilizada, gerador 3D + Blender + auto-rig + engine). Aqui o gerador é o que estiver no `design/FERRAMENTAS.md` do usuário; os exemplos usam o Meshy porque foi o testado:

- **1 minuto** (modelo inteiro de uma imagem, textura, sem rig) = linha de base. Sai com olhos e detalhes borrados, sem rig, tudo rígido na engine. **Nunca entregue isso como final.** Serve só como prévia de forma.
- **1 hora** = **padrão desta skill**: gerar em partes, montar, rig rápido, engine.
- **6 horas** = polimento, **só quando o usuário pedir** ("polir o modelo", "versão final", "Polimento: Alto" etc.): mais partes e retentativas, limpeza, UV, materiais PBR, olhos, rig completo e física.

Antes: leia `gerando-assets-de-jogo` (ferramentas, orçamento, 3 vistas, portão de qualidade; ela manda sobre custo) e `assets-e-cenas-3d` etapa **6C** (roupas e partes soltas no rig). Em projeto de jogo, siga o nível do `game-protocol`.

## Ferramentas (use as do `design/FERRAMENTAS.md`)

| Papel | Opções |
|---|---|
| Gerar as partes em 3D | O gerador 3D do usuário (ex.: **Meshy** Smart Topology T2.5+, seção abaixo; Tripo; Sogni/Pixal3D; Rodin). Prefira o modo com topologia limpa e polycount controlado. **Sem gerador:** modele as partes no Blender (mais lento, mas o método de partes continua valendo). |
| Imagens das partes (fundo branco ou verde) | IA de imagem que **edita a partir de referência** (ex.: GPT Image via OpenRouter), dentro do teto. Se o personagem ainda não tiver imagem de referência, ela nasce na IA de conceito do usuário. Sem IA de imagem: o usuário fornece a referência, ou modele direto no Blender a partir de descrição. |
| Blender (montagem, sculpt, UV, clone brush) | Blender local por script ou Blender MCP, com os scripts da `blender-para-jogos`: limpeza do modelo gerado, `auto_retopo.py`/`uv_pack.py`, `bake_maps.py`, `build_pbr_material.py`/`smart_material.py` (6D), `bind_mesh.py` + `stress_poses.py` (rig), `garment.py` (roupa sem atravessar), `groom.py --cards` (cabelo), `shapekeys.py` (rosto). |
| Bake e materiais por zona | Substance Painter, se o usuário tiver. Senão: máscaras por zona no Blender e PBR derivado (etapa 6B da `assets-e-cenas-3d`). |
| Textura do olho | IA de imagem do usuário, ou pintada por código no Blender. |
| Auto-rig | Rigging do gerador 3D (ex.: API do Meshy, esqueleto compatível com Mixamo), Mixamo (conta do usuário) ou rig no Blender. |
| Física de cauda, capa, fitas | **Godot**: cadeias de ossos + `SpringBoneSimulator3D` ou mola em código (6C). Não use `SoftBody3D`. Em Unity/Unreal, o equivalente de cada engine. |

### Exemplo testado: Meshy T2.5+ pela API (se o usuário tiver Meshy)

Confira a doc antes de cada sessão (`https://docs.meshy.ai/api/image-to-3d` e `/api/models`): nomes e faixas mudam.

- **Chave:** `MESHY_API_KEY` em variável de ambiente; se faltar, peça ao usuário para configurar (nunca no chat nem em arquivo versionado). Header `Authorization: Bearer $MESHY_API_KEY`.
- **Custo:** Meshy é pago. Use o teto do `FERRAMENTAS.md`; se não houver, pergunte **uma vez** o teto de créditos para o personagem inteiro (todas as partes + retentativas + rig), com a estimativa por parte. Leia `consumed_credits` de cada tarefa, some e pare no teto. Apagar tarefa `PENDING` devolve os créditos.
- **Criar:** `POST https://api.meshy.ai/openapi/v1/image-to-3d` com:
  - `image_url`: a imagem da parte (URL pública ou data URI base64; PNG/JPG/WebP até 20 MB);
  - `model_type: "smart-topology"`, `ai_model: "meshy-t2.5"` (ou o mais novo da família T, se a doc listar um; **nunca `meshy-t2`**: o custo é o mesmo);
  - `target_polycount` por parte (T2.5 aceita 100 a 30.000, padrão 15.000; veja a tabela do 1A);
  - `should_texture: true`, `remove_lighting: true`; `texture_model: "meshy-n1"` para estilizado (só cor base) ou `"meshy-7"` + `enable_pbr: true` para realista;
  - no corpo base, `pose_mode: "t-pose"` (ou `"a-pose"`);
  - `target_formats: ["glb"]`.
- **Acompanhar:** `GET /openapi/v1/image-to-3d/:id` (ou `/:id/stream`) até `SUCCEEDED`; baixe o GLB de `model_urls.glb` para `art/characters/<nome>/parts/<parte>.glb` e guarde o JSON da tarefa. Falhou: leia o erro antes de reenviar.
- **O que muda em relação ao vídeo:** a Smart Topology do Meshy entrega **triângulos limpos**, não quads (`topology: quad` só existe no remesh dos modelos standard). Para editar e fazer UV, rode *Tris to Quads* (`Alt+J`) no Blender na parte; se ficar ruim, trabalhe em triângulos mesmo.
- **Uma imagem por tarefa:** a Smart Topology recebe só a vista de frente. Mande a frente limpa (as vistas de lado e costas continuam servindo para conferir o resultado). Se a doc passar a aceitar várias vistas com smart topology, use as 3.
- **Por que T2.5+:** custa o mesmo que o T2, tem detalhe mais nítido e a Meshy o indica para personagens que vão ser riggados e animados.

### Outros geradores
Para Tripo, Sogni/Pixal3D, Rodin ou outro: confira a documentação atual (endpoints, modelos, campos) antes de usar, sem adivinhar. Regras que valem para todos: uma parte por tarefa; se o gerador aceitar várias vistas, mande frente, lado e costas recortadas (e confira a convenção de "esquerda" e "direita", trocar gira o modelo 180°); controle o polycount pela tabela do 1A; acompanhe o custo e pare no teto.

## Passo 1: dividir a referência em partes

Olhe a imagem de referência do personagem e liste as partes. Regra do vídeo: **não divida cada detalhe**; cada parte é algo que cabe em **~500 a 1.000 polígonos** de detalhe e que se gera bem sozinho. Divisão padrão (inferida das partes do vídeo):

1. **Corpo base**: corpo inteiro em roupa íntima neutra/justa (top e short), **T-pose ou A-pose**, sem cabeça se a cabeça for complexa, sem roupa larga, sem acessórios. É o que o rig vai deformar.
2. **Cabeça**: busto com cabelo, pelo, orelhas e chifres, de frente. Rosto, olhos e cabelo são onde o modelo inteiro mais borra; por isso a cabeça sai sozinha.
3. **Cada peça de roupa larga ou em camada**: calça/hakama, saia, túnica, casaco, capa. Uma imagem por peça, a peça "vestida em ninguém", de frente.
4. **Peças de armadura e roupa justa com detalhe**: peitoral/arreio de corda, braçadeira, manopla, faixa de braço, ombreira. Uma por peça.
5. **Calçado**: o par, de frente, lado a lado.
6. **Partes de criatura**: cauda, asas, crina. Uma por imagem, numa pose neutra e aberta (cauda em curva suave, sem tocar no corpo).
7. **Conjunto de acessórios de uma região**: o que fica junto num lugar só pode sair numa imagem (ex.: faixa da cintura + cabaça + plaquinha + nó).
8. **Armas**: sempre à parte (espada inteira, bainha junto se for usada presa ao corpo).
9. **Acessórios grandes que vão ter física**: cachecol, faixas, fitas, borla. À parte.
10. **Criatura não humanoide** (escorpião, aranha, inseto, monstro): gerada inteira, ela sai "numa peça só" (patas fundidas ou quebradas, pesos ruins no rig). Gere separados o corpo/carapaça, **uma pata** (duplique e espelhe no Blender), cada pinça, a cauda e cada objeto preso (escudo, lança, bandeira), com o menor polycount que segure a forma (~500 por pata). Cada parte vira um objeto próprio na montagem; é isso que deixa o rig e a animação por agente sem artefato (`animacao-a-partir-de-video`, 2B).
11. **Cor de time ou de facção**: brasão, faixa ou emblema que muda por facção (vermelho inimigo, azul aliado, preto neutro) é **objeto separado com material próprio**, para trocar a cor na engine sem refazer textura.
12. **Robô, mecha ou personagem de armadura dura**: não há "roupa íntima"; a armadura é o corpo. Divida em **cabeça, torso+braços, pernas e acessórios**. Vale o mesmo do item 10: na montagem, corte a malha nas juntas e deixe cada placa como **peça rígida presa 100% a um osso**. Malha contínua com pesos misturados estica nas juntas e solta lascas.

O item 10 vale para todo caso com a mesma propriedade (peças rígidas articuladas), não só para quem se chama "criatura": aplique por analogia.

Parte que aparecer faltando na montagem (o vídeo esqueceu acessórios das costas na primeira vez) volta para esta lista na próxima rodada. Registre a lista em `art/characters/<nome>/PARTS.md` (parte, imagem, polycount alvo, status).

**Imagens das partes:** edite a referência na IA que edita por referência pedindo **só aquela parte**, isolada, inteira no quadro, centralizada, fundo branco liso (ou verde chapado se a parte for branca/clara, e troque para branco antes de gerar o 3D), luz plana, mesmas cores, padrões e detalhes da referência, vista de frente quase ortográfica. Ex.: `Isolate only the [part] from the reference character: the [part] alone, not worn by anyone, front view, centered, complete, plain white background, flat even lighting, same colours, patterns and details as the reference, no other objects, no text.` Para o corpo base: `the same character's body without head, wearing only a simple fitted [cor] sports top and shorts, T-pose, arms away from the body, front view...`. Peça frente, lado e costas da parte **no mesmo prompt** (folha com as três vistas lado a lado, ex.: `...front view, side view and back view side by side...`) e recorte depois. Peça **exatamente uma peça** por folha (o gerador às vezes devolve várias) e recorte cada vista **pelo contorno** (pixels não brancos), não por coordenada fixa. A frente vai para o gerador (se ele aceitar várias vistas, vão as 3); lado e costas servem para conferir o modelo gerado (regra das 3 vistas da `gerando-assets-de-jogo`). Uma parte por prompt; não edite o resultado de outra edição, refaça da referência original. Confira cada imagem contra a referência antes de gastar créditos de 3D.

## Passe de 1 hora (padrão)

Orçamento do vídeo: **~30 min gerando partes**, **~20 min montando**, **~10 min rig + engine**.

### 1A. Gerar as partes (gerador 3D do usuário)
- Uma tarefa por parte, todas disparadas em lote e acompanhadas por um manifesto retomável (`PARTS.md` + JSON com o id de cada tarefa), como em `props-em-lote.md`.
- Escolha o **polycount por parte** (`target_polycount`, ponto de partida): corpo base ~10.000–20.000; cabeça ~6.000–12.000; roupa larga e armadura ~2.000–5.000; calçado, braçadeira, arma ~1.000–3.000; acessórios pequenos ~500–1.500; cauda ~2.000–4.000. Faça **1 a 2 retentativas** com polycount diferente quando o wireframe vier ruim (fluxo de arestas quebrado, densidade errada, partes fundidas).
- **Unidade pequena na tela** (RTS, multidão, inimigo distante): polycount no mínimo que segura a silhueta e, no passe de 6 horas, todas as partes numa textura só.
- Inspecione cada parte: wireframe limpo, silhueta de frente/lado/costas, partes finas inteiras, textura sem borrão no que importa (rosto, emblemas). Portão de qualidade da `gerando-assets-de-jogo` em cada uma.
- Exporte cada parte (FBX/GLB) com nome da parte.

### 1B. Montar no Blender
Importe tudo, escala real (altura do personagem), frente em -Y, pés no chão. Depois, nesta ordem:
1. **Cortar o duplicado.** Apague do corpo o que outra parte substitui ou cobre: a cabeça do corpo (fica a cabeça gerada), o corpo escondido sob calça/saia larga, braço inteiro quando a manopla/braçadeira gerada já traz mão e antebraço (o vídeo cortou os braços do tronco e usou os braços com garras de outra geração).
2. **Encaixar com sculpt e edição proporcional** (poucos pincéis bastam: Grab, Smooth, Inflate; `O` para proportional editing):
   - cabeça no pescoço: a emenda fica escondida sob a gola de pelo ou o colarinho;
   - mãos e garras dentro da manopla; pés dentro do calçado;
   - roupa justa (arreio, top) colada no corpo sem atravessar; roupa larga (hakama) com a cintura no lugar certo;
   - acessórios da cintura assentados na faixa; arma no lugar em que fica presa (costas ou cintura).
3. **Checar de todos os lados** (frente, lado, costas, de cima) em sombreado sólido: nada flutuando, nada atravessando, proporção igual à da referência.

### 1C. Rig rápido
- Separe o que **não dobra**: armas e acessórios rígidos ficam fora do auto-rig.
- Auto-rig (ex.: **API de rigging do Meshy**, `POST https://api.meshy.ai/openapi/v1/rigging` com `model_url` do GLB montado e `height_meters`, confira campos na doc; ou Mixamo; ou Blender) no **corpo + roupas que deformam**, sem armas e sem acessórios rígidos. Baixe o GLB riggado e os clipes de andar e correr que já vêm junto. Conta no teto de créditos.
- **Robô e armadura dura (item 12):** em vez de auto-peso contínuo, cada peça cortada nas juntas vai inteira a um osso. Faltando o corte, pelo menos limite cada osso à sua região (osso de braço só na altura dos braços em T-pose).
- Cada acessório rígido vai a **um único osso com 100% de peso** (cabaça e plaquinha no quadril, braçadeira no antebraço, espada na mão ou num `BoneAttachment3D` nas costas). Procedimento: `assets-e-cenas-3d` 6C.
- Calça larga: confira o peso em gradiente (no vídeo, a hakama ficou com gradiente suave do quadril até a barra, entre as duas pernas).

### 1D. Engine
Materiais básicos, retarget das animações para o controle do jogo, andar pela cena. O resultado esperado do passe de 1 hora: personagem bom e jogável, **mas com cauda, faixas e acessórios rígidos e materiais simples**. Diga isso ao usuário e ofereça o passe de 6 horas.

## Passe de 6 horas (polimento, só quando pedido)

Reaproveite a montagem do passe de 1 hora e aprofunde. Orçamento do vídeo: partes extras e retentativas, **~40 min** de montagem e correções, **~30 min** de UV, materiais, olhos, rig completo (~5,5 h até aqui) e **+1 h** na engine (materiais e física).

### 6A. Mais partes e retentativas
- Gere as partes que faltaram na primeira montagem (acessórios das costas, cachecol, braçadeira do outro braço etc.) e refaça as partes de que não gostou.
- **High poly → low poly com bake de normal** só se o modelo tiver muito detalhe esculpido a preservar (personagem realista com rugas, costuras, relevo fino). Para estilizado ou simplificado, o low poly em quads direto com detalhe na textura é melhor e mais rápido (conclusão do vídeo).

### 6B. Limpeza da malha (o que o vídeo corrige)
- **Peças tortas**: espada e bainha retas (confira em vista ortográfica de lado e de frente), cabo alinhado com a lâmina.
- **Furos e bordas abertas**: feche e coloque tampa (cap) nos polígonos; borda aberta visível na câmera do jogo é defeito.
- **Cachecol, faixas e fitas que vão ter física: um único plano.** Se vieram com espessura (dois lados), corte um lado e deixe uma folha só (material dupla face). É muito mais fácil de riggar e simular.
- Suavize amassados, endireite bordas, otimize o que tiver polígono demais.
- Use a malha "lógica": selecione ilhas conectadas (`L`) para separar e editar pedaços sem quebrar o resto.

### 6C. UV e textura unificada
- Costuras no Blender seguindo o fluxo de arestas da malha T2.5 (poucas ilhas grandes; milhares de ilhas causam artefatos). Se o gerador oferecer uma tarefa de UV, teste primeiro e só revise as costuras.
- **Re-bake da cor** das texturas de cada parte para **um atlas maior** no UV novo (bake Selected to Active a partir de uma cópia das partes originais), por material/conjunto (ex.: `body`, `cloth`, `gear`).
- **Corrigir a textura**: emendas e borrões nas bordas de alças, cordas e costuras com o clone brush do Blender (Texture Paint → Clone). Para buracos grandes, gere o pedaço de textura a partir da referência e projete.

### 6D. Materiais PBR por zona
- Bake de mapas de apoio (AO, curvatura, normal em espaço de objeto, posição, espessura) para máscaras.
- A cor da IA já é boa: **não repinte**, ajuste os materiais por cima por zona: metal dourado nos ornamentos (guarda e ponteira da bainha, fivelas), couro, tecido, pelo, madeira. Selecionar polígonos da zona e atribuir material funciona porque a malha é lógica.
- Exporte albedo, normal, roughness e metallic e ligue no Blender e na engine (material do Blender não vai sozinho para a engine; refaça lá).

### 6E. Olhos (sempre)
Olho borrado é o primeiro defeito do modelo gerado. Crie **uma esfera por olho** dentro da órbita, gere a textura da íris/esclera com a IA de imagem do usuário ou pinte por código (íris centralizada, fundo da esclera, sem reflexo), aplique e posicione. Revise as marcas do rosto ao redor.

### 6F. Rig completo e partes especiais
Auto-rig de novo **só do corpo**, sem acessórios; depois reatribua cada acessório:
- **Rígidos**: 100% num osso (como no 1C).
- **Cauda**: cadeia própria de vários ossos pela linha central (no vídeo, uma cadeia longa; num projeto real em Godot, 7 ossos) para física.
- **Pendurados pequenos** (plaquinha, borla da espada, cabaça): **um osso extra** cada, para balançar ou animar.
- **Cachecol, faixas e fitas** (o plano único do 6B): no Unreal o vídeo deixa sem osso e usa pano. **Na Godot, dê uma cadeia de 3 a 5 ossos por fita**, presa no osso onde nasce (pescoço, cintura), com mola.
- **Roupa larga** (hakama, saia, túnica): cadeias em volta do quadril e repeso, conforme 6C.
- Mantenha nomes, pais e escala dos ossos originais para as animações existentes continuarem tocando.

### 6G. Física na engine
- **Cauda**: no Unreal o vídeo usa Physics Asset com cápsulas em cada osso da cadeia e colisão com as pernas. Na Godot: `SpringBoneSimulator3D` na cadeia com colisores em esfera/cápsula nas coxas e no tronco; se falhar no teste de poses (aconteceu num projeto real com rig em escala 0,01), mola amortecida em código.
- **Fitas e cachecol**: no Unreal, pano com pintura de distância máxima (raiz presa = 0, ponta livre = máximo). Na Godot, o equivalente é a cadeia com mola: rigidez alta perto da raiz e baixa na ponta, gravidade e arrasto, colisor no tronco.
- **Teste**: correr, pular, parar de repente, girar e escalar (o vídeo testa em percurso de parkour). Cauda e fitas não podem atravessar o corpo nem tremer parados.

## Prova e entrega
- Prancha lado a lado: referência × 1 minuto (se feito) × 1 hora × 6 horas, frente/lado/costas, mais um close do rosto e dos olhos.
- Folha de poses antes × depois do rig das partes soltas (correr, girar, pular, braço acima da cabeça).
- QA da `blender-para-jogos` passando: `qa_check.py --profile game` em todas as partes (com `review_shots.py`), `rig_check.py` e `stress_poses.py` sem colapso, `garment.py --check` sem roupa atravessando.
- GIF ou vídeo curto da física no jogo (gerado headless).
- `PARTS.md` atualizado e lições novas em `design/LESSONS.md`.
- Relato: partes geradas, retentativas, gasto em cada serviço, o que ficou para o próximo passe.