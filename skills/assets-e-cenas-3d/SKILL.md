---
name: "assets-e-cenas-3d"
description: "Pipeline autônomo para produzir assets 3D e montar cenas/cidades 3D de jogo de ponta a ponta — conceito da área (vista aérea + panorâmica), planta, blockout, look, kit modular (Blender por script + texturas e sujeira geradas), props em lote ou detalhados (imagem → modelo → textura projetada da imagem), rig de personagens com roupas, armaduras e partes soltas, interiores, iluminação, VFX, física destrutível e criaturas — sem pedir aprovação ao usuário, exceto para custo. Use sempre que o usuário pedir para criar um cenário/rua/cidade/interior/zona 3D, um kit modular, \"fazer as paredes/prédios\", um prop/arma/objeto 3D texturizado a partir de uma imagem, popular uma cena com props, riggar um personagem ou corrigir roupa/armadura/capa que dobra esquisito com o corpo, melhorar a iluminação ou o visual de uma cena 3D, ou criar explosões/VFX realistas, mesmo sem citar a skill."
---

# Assets e cenas 3D

Um único fluxo, do zero à cena pronta. Você executa tudo sozinho: escolhe, constrói, testa, compara e corrige. **O usuário só é consultado sobre custo.**

**Antes de começar, leia:**
- `gerando-assets-de-jogo`: ferramentas (pelo `design/FERRAMENTAS.md`), orçamento, 3 vistas e portão de qualidade. Ela manda sobre custo.
- `game-protocol`: nível, moodboard, `design/LESSONS.md`, prints de evolução e gates. Em **Médio**, todo 3D novo é Blender: os props da etapa 6 também saem do Blender.
- Só a referência desta skill que a etapa pede (tabela no fim).

A etapa 1 (conceito da área com vista aérea + panorâmica) é a regra de referência do projeto inteiro: o game-protocol e a gerando-assets-de-jogo apontam para ela sempre que uma zona ou mapa nasce ou muda de layout, mesmo fora deste pipeline.

## Autonomia

- **Não pergunte** sobre estilo, escolha de look, layout, conciliação das imagens de conceito, quais props, quantas rodadas de luz ou se algo ficou bom. Decida pelas regras do moodboard e pela imagem-alvo, registre o motivo em uma linha (`design/DECISOES.md`) e siga.
- **Pergunte só sobre custo**, e uma vez só, no começo (etapa 0). Depois, só se a estimativa for estourar o que foi aprovado.
- Não pare para mostrar etapas intermediárias. Os prints de evolução vão para os arquivos do projeto e são enviados ao usuário no fim (ou com `SendUserFile`, sem esperar resposta).
- Se algo falhar (ferramenta fora do ar, job com erro), diagnostique e contorne dentro do orçamento. Só volte ao usuário se a única saída custar mais do que foi aprovado ou exigir ferramenta/conta nova.

## 0. Ferramentas e pergunta única de custo

Leia `design/FERRAMENTAS.md` (se não existir, faça a configuração do `game-protocol`, `references/configuracao-de-ferramentas.md`). Use só as ferramentas listadas lá.

Antes de gerar qualquer coisa, faça o inventário (imagens de conceito, peças do kit, texturas, props, props detalhados, placas, VFX) e mande **uma** pergunta com a estimativa, só para os serviços pagos que o usuário tem:
- **IA de imagem paga** (ex.: OpenRouter): nº de imagens × preço do modelo (2 ou 3 imagens de conceito por área, looks, desenhos de peça, texturas, 3 vistas por prop, 2 a 4 vistas por prop detalhado, placas, repinturas de luz). Peça o teto, se ainda não houver.
- **Gerador 3D pago** (ex.: Meshy, Tripo): créditos estimados por prop e no total.
- **IA de vídeo** (para a explosão), se houver e custar.
- Ferramentas ilimitadas ou gratuitas (Blender, gerador com plano ilimitado confirmado) não entram na pergunta.

Com o teto aprovado, execute tudo. Acompanhe o gasto e pare antes de passar do teto.

## Capacidade

| Recurso | Como |
|---|---|
| Scripts Blender | Grátis, se instalado. `blender -b -P script.py` (confirme o caminho do executável e guarde no `FERRAMENTAS.md`). Blender MCP, quando disponível, serve para construir olhando o resultado. Sem Blender: geometria por código na engine. |
| Imagens | A IA de imagem do `FERRAMENTAS.md` (regras na `gerando-assets-de-jogo`, seção 4). Edição a partir de referência (outras vistas, repinturas de luz, isolar parte) pede uma IA que edita por referência (ex.: GPT Image via OpenRouter). Sem IA de imagem: texturas procedurais e planta desenhada por script. |
| Props 3D | O gerador 3D do `FERRAMENTAS.md`; sem gerador, Blender por script. |
| Textura por projeção | Script Blender (projeção a partir da câmera + bake no UV). Grátis. Escreva-o no projeto (`tools/project_texture.py`) na primeira vez e reaproveite. |
| Vídeo de explosão | IA de vídeo do usuário, se houver. Sem ela: flipbook a partir de quadros gerados por imagem ou simulação no Blender. |
| Fora do escopo sem pedido | Instalar ferramentas pagas, criar contas, comprar créditos, trocar plano. |

## Fluxo

### 1. Conceito da área: vista aérea + panorâmica

Antes da planta de cada área, zona ou mapa novo (e antes de qualquer mudança grande de layout), gere **duas imagens** da área a partir de um parágrafo da zona (função no jogo, caminhos principais, landmarks, relevo, clima, hora do dia) e das regras do `REFS.md`. Nunca use imagem de terceiros como entrada.

1. **Vista aérea = o plano.** Serve para layout e posicionamento: ruas e caminhos, entradas e saídas, onde fica cada objeto e landmark, distâncias, escala, áreas de gameplay. Prompt base: "high aerial view looking down at the whole [área], [estilo do moodboard], every path, entrance and landmark clearly readable, consistent scale, soft even daylight, no text, no labels, no UI". Câmera alta (de cima ou quase, 60–90°), quadro quadrado ou 4:3, a área inteira no quadro. Use a IA de imagem geral do usuário (modelos de estilo ilustrado/anime costumam desenhar mal plantas de cima).
2. **Panorâmica = a composição.** Grande-angular a partir de um ponto de vista de jogador um pouco elevado (a chegada na área, um mirante), pegando **a cena inteira** do primeiro plano ao horizonte. Serve para pontos focais, silhuetas, alturas, camadas de profundidade (frente, meio, fundo), luz, atmosfera e primeira impressão. Prompt base: "wide panoramic establishing shot of the whole [área] from [ponto de vista], slightly elevated eye level, foreground, midground and background layers, the main landmark as focal point, full scene to the horizon, [luz e atmosfera do moodboard], no text, no labels, no UI". Use a proporção mais larga que o modelo aceitar (16:9 ou 21:9). A panorâmica segue a regra de arte conceitual da gerando-assets-de-jogo (seção 4): a IA preferida do usuário para conceito, até 3 tentativas antes de trocar.
3. Gere as duas **de forma independente**, só a partir do texto: as diferenças entre elas são matéria-prima. Sem texto nem rótulos na imagem; se o modelo insistir em escrever, gere de novo ou recorte.
4. **Concilie com criatividade.** A aérea tende a sair como mapa top-down (ótima para posicionar, mas chapada); a panorâmica tende a inventar relevo, alturas e posições diferentes. Elas quase nunca batem, e isso é esperado. Não escolha uma e descarte a outra, nem faça uma média sem graça:
   - liste as diferenças (landmark em outro lugar, relevo que a aérea não mostra, escala, caminhos, o que só existe numa das duas);
   - decida o que manda em cada aspecto: em geral, fluxo, posição e jogabilidade vêm da aérea; silhueta, altura, profundidade, luz e enquadramento vêm da panorâmica. Quando a melhor ideia estiver na outra imagem, ela vence;
   - resolva conflitos com soluções de design: elevar o terreno para o landmark aparecer na linha de visão da panorâmica, mudar a chegada do jogador para o ângulo dela, curvar o caminho para revelar o ponto focal na hora certa, acrescentar camadas de fundo (montanhas, prédios distantes, skybox) que a aérea não mostra, juntar dois elementos num só;
   - se a conciliação gerar uma terceira ideia melhor, gere uma **imagem de conciliação** editando uma das duas com as decisões (pode usar a outra como referência: as duas são suas).
5. **Registre** em `design/zones/<área>/`: `aerial.png`, `panorama.png`, `reconcile.png` (se houver) e `ZONE.md` com as diferenças, o que veio de cada imagem, as decisões de conciliação (com o porquê) e o ponto de vista da panorâmica (posição, direção e altura da câmera). Uma linha resumo vai para `design/DECISOES.md`.

6. **Screenshots imaginárias do jogo.** Com a conciliação fechada, gere de **4 a 6 "prints" de como o jogo pronto vai parecer** em pontos aleatórios da área, para servir de referência e inspiração na construção:
   - Sorteie os pontos por script sobre a aérea conciliada (ou a de conciliação), só em áreas onde o jogador pode estar, longe uns dos outros e sem repetir o ponto de vista da panorâmica; pelo menos um perto de um landmark e um num trecho comum (caminho, canto, interior). Para cada ponto, sorteie a direção da câmera e use a altura e o FOV da câmera do jogo (terceira pessoa, primeira pessoa ou isométrica, conforme o projeto).
   - Gere cada print com a IA de imagem do usuário que aceita imagem de referência (edição), conforme a `gerando-assets-de-jogo` (seção 4), passando a aérea conciliada e a panorâmica como referência e descrevendo o que se vê daquele ponto (o que está à frente, ao fundo e dos lados, segundo a aérea).
   - **O prompt deixa claro que é print de jogo AAA renderizado em 3D.** Base: "in-game screenshot of a AAA video game, 3D render, next-gen graphics, full HD, 8K, ultra detailed PBR materials, physically based lighting, global illumination, volumetric atmosphere, [estilo do moodboard], view from [ponto e direção], [o que aparece no quadro], player camera at [altura], no HUD, no UI, no text, no watermark". Em jogo estilizado, mantenha o estilo do moodboard ("AAA stylized 3D game"), sem trocar por realismo. Em jogo realista, o print já sai live action.
   - Sem texto, HUD ou rótulos; se o modelo insistir, gere de novo ou recorte. Confira se o print respeita a aérea (o que está onde) antes de aprovar; se contradisser o layout, gere de novo naquele ponto.
   - **Registre** em `design/zones/<área>/shots/`: `shot_NN.png` e, no `ZONE.md`, a posição, a direção e a altura da câmera de cada um, o prompt e o gerador. Os pontos viram **câmeras fixas** da área: na etapa 2 e nos prints de evolução, capture o jogo nos mesmos enquadramentos e monte a prancha print imaginário × jogo.
   - Use os prints como referência de detalhe, materiais, densidade de props, luz e clima em cada trecho: no look (etapa 3), no kit e nas texturas (etapas 4 e 5), nos props (etapa 6) e no passe de assets do game-protocol. Eles inspiram; a aérea conciliada continua mandando no layout.

No Master e no Studio do game-protocol, Fable decide a conciliação e escreve as decisões; o Opus gera as imagens e constrói. Em Alto em diante, faça até 2 iterações de conciliação se o primeiro blockout não convencer.

Sem IA de imagem: desenhe a planta de cima por script (caminhos, landmarks, áreas) e use capturas do blockout como panorâmica.

### 2. Planta e blockout
1. Planta de cima da área **a partir da aérea conciliada** (ruas, cruzamentos, escadas, entradas, caminho crítico) em `design/` (skill `level-design`).
2. Blockout cinza em escala real a partir das métricas do jogador (altura dos olhos, largura de corredor, degrau, pulo), já com o relevo e as alturas decididos na conciliação.
3. Capture (a) uma vista de cima no mesmo enquadramento da aérea e (b) a câmera do jogador no ponto de vista da panorâmica. Monte uma prancha com as quatro imagens (aérea, panorâmica, as duas capturas) e confira: o layout segue a aérea conciliada? A composição segue a panorâmica? Ajuste o blockout antes de seguir. Esses dois enquadramentos viram pontos fixos dos prints de evolução da área.

### 3. Look
1. Mande o print do blockout **no ponto de vista da panorâmica** ao gerador de imagem (edição com imagem de entrada) e peça **3 looks** pintados sobre a geometria, descritos pelas regras do moodboard (nunca com imagem de terceiros). A panorâmica (ou a de conciliação) pode entrar como segunda referência de composição e luz.
2. **Escolha você** o que mais cumpre as regras do moodboard, a composição conciliada e o pedido do usuário; registre o motivo. Ele vira a **imagem-alvo**; extraia 5–8 regras visuais para `design/refs/REFS.md`.

### 4. Kit modular: Blender + texturas e sujeira geradas
Toda peça estrutural (paredes, fachadas, pisos, escadas, passarelas, pontes, interiores) segue este caminho:
1. Contrato do kit: grid, pivôs, pontos de encaixe e profundidade máxima de saliência (`design/KIT.md`).
2. O gerador desenha a peça de frente, com as medidas reais no prompt.
3. Um script Blender **mede o desenho** e constrói a peça parte por parte, no lugar exato onde o desenho mostra.
4. O gerador cria patches de 1 m × 1 m de cada material; `scripts/seamless.py` deixa sem emenda e deriva normal e roughness.
5. `scripts/dirt_mask.py` tira a sujeira do desenho e ela é projetada sobre a peça limpa.

Detalhes: `references/fachada-modular.md`.

A peça estrutural **não** usa o desenho como albedo (ele serve de medida e de fonte da sujeira): quem quer a textura vinda da própria imagem é o prop detalhado da etapa 6B.

### 5. Montagem e testes
- Monte a rua/cidade por script sobre o grid, seguindo a planta da etapa 2.
- **Teste de junções** (canos, calhas, faixas, fiação), provado com mutações: quebre de propósito ~10 casos e confirme que todos são pegos.
- **Bot de alcance** do chão a todos os telhados/passarelas.
- **Teste de faces** (etapa 5B) em toda malha montada por código, antes de texturizar.
- Variedade: **placas luminosas geradas em quantidade** (100+, num atlas), cores e combinações de peças. Com o kit e os testes passando, amplie de uma rua para a cidade (cada área nova passa pela etapa 1).

### 5B. Malhas montadas por código (regra obrigatória, Godot 4)
Vale para toda malha gerada em script (`SurfaceTool`, `ArrayMesh`, `ImmediateMesh`): terreno, caixas de ponte, escadas, muros, rampas, trilhos, qualquer forma procedural. Malhas importadas (GLB/FBX) não precisam: o importador já converte.

**O bug que já se repetiu (rodadas 2 e 3 de projeto real):** a ordem dos vértices (winding) estava ao contrário. Na Godot 4 a face da frente é a de vértices em sentido **horário** vista do lado que deve aparecer (o OpenGL padrão usa anti-horário), e o `CULL_BACK` padrão descarta a outra. Com o winding anti-horário, a Godot jogava fora o lado de fora e desenhava o de dentro. Sintomas: "textura invertida" ou "transparente", face externa sumindo e mostrando o interior; no terreno, o topo some e a cor de chão do céu procedural preenche o buraco, parecendo chão liso e escuro, enquanto o terreno de verdade só aparece do avesso nas encostas distantes. **A textura em si não está errada:** não mexa nela.

Regras ao montar:
1. **Grade de terreno** (vista de cima; `a` = canto, `b = a+1`, `c = a+largura`, `e = c+1`): triângulos `a, b, c` e `b, e, c`. Nunca `a, c, b`.
2. **Quads de caixa/parede** com normal desejada `n`: se `(p1-p0).cross(p2-p0).dot(n) > 0`, inverta para `p0, p3, p2, p1` antes de emitir `0,1,2` e `0,2,3`. O produto vetorial das arestas tem que apontar **contra** a normal desejada. Centralize isso numa função única (`add_quad(p0,p1,p2,p3,n)`) usada por todos os scripts, em vez de repetir a conta em cada malha.
3. **UV de paredes verticais:** `v = -y`, senão a textura fica de cabeça para baixo.
4. Normais sempre definidas explicitamente (ou `generate_normals()` depois de o winding estar certo).
5. **Proibido** usar `cull_disabled` para "resolver": esconde o erro, dobra o custo e deixa a luz errada no lado de dentro.

**Gate (antes de a malha entrar na cena):** teste headless com material vermelho chapado `unshaded` em toda malha procedural nova ou alterada; capture vistas de cima, de lado e de dentro. O vermelho tem que aparecer por fora e o lado de dentro tem que estar vazio. No terreno, desligue o céu procedural (fundo de cor sólida contrastante) durante o teste, porque a cor de chão do céu disfarça o buraco. Falhou → corrija o winding, nunca a textura.

**Erros vizinhos que vieram junto:**
- Contraste em shader sobre textura `source_color` roda em espaço linear: converta para sRGB (`pow(c, 1.0/2.2)`), ajuste e volte, senão os tons escuros viram preto.
- Antes de corrigir qualquer "invertido", capture a imagem exata e confirme o que está errado. Em projeto real, texturas de props que estavam certas foram viradas por engano.

### 6. Props
Escolha o caminho por prop e registre no manifesto da área. Props de fundo e de volume vão em lote (6A); props vistos de perto, que o jogador segura ou inspeciona (arma em primeira pessoa, item-chave, ferramenta, destaque da panorâmica), seguem o fluxo detalhado (6B).

#### 6A. Em lote (gerador 3D do usuário; senão Blender)
Gere os props de cenário em lote pelo gerador 3D do `FERRAMENTAS.md`, dentro do teto. Se o plano dele for ilimitado (confirmado), pode gerar mais variações. Sem gerador 3D, os props saem do Blender por script. Em qualquer caso:
Liste todos os props da área (posicionados conforme a aérea conciliada), gere 3 vistas de cada, gere todos de uma vez no gerador 3D (de preferência com várias vistas e topologia limpa) com manifesto retomável, e corrija automaticamente faces, orientação (4 lados), escala real, pivô e colisão antes de integrar. A textura é a do próprio gerador. Detalhes: `references/props-em-lote.md`.

#### 6B. Prop detalhado: imagem → modelo → textura projetada da imagem
A imagem do asset vira o modelo e depois a **textura** dele: a mesma imagem que serviu de referência é projetada sobre a malha e gravada (bake) no UV. O resultado final são **arquivos de textura reais** (`albedo`, `normal`, `roughness`, `metallic`), nunca projeção em tempo real na engine.

1. **Imagem do asset.** A primeira vista do objeto sai da IA de imagem geral do `FERRAMENTAS.md` (gerando-assets-de-jogo, seção 4). Em jogo realista, peça o visual realista direto. Para servir de textura, a imagem precisa de: objeto inteiro, fundo cinza neutro, **luz chapada e difusa** (sem sombra projetada nem reflexo de cenário, para a luz não ficar assada na textura), vista lateral com pouca perspectiva (tele/ortográfica) e o eixo maior do objeto paralelo ao quadro. Gere as outras vistas (lado oposto, topo, extremidades) por **edição** da primeira numa IA que edita por referência, mantendo os mesmos detalhes, e confira lado a lado. Sem IA de imagem: modele no Blender a partir de uma descrição e use textura procedural (pule os passos 3 e 4).
2. **Modelo.** Construa a malha olhando a imagem. Escolha a via pela complexidade:
   - **Blender direto** (script ou Blender MCP): construa, olhe o resultado, compare com a referência e corrija, em loop, igualando forma, proporções, materiais e cores. Prop simples: modelo executor mais barato; malha detalhada ou animada: Opus (segue o game-protocol). Em **Médio**, é esta via.
   - **Gerador 3D do usuário** (se houver): quando a melhor qualidade por tempo importar mais. Se a textura gerada destoar da imagem, rode os passos 3 a 5 sobre o modelo (refaça o UV, porque o UV gerado costuma vir fragmentado).
   - Prompt base para o Blender: "Using Blender, make a game-ready 3D model of the [objeto] in the attached image. Work directly in Blender: build, look at the result, compare it with the reference and fix it. Match the reference as closely as you can: shape, proportions, materials and colours. What it is: [função e como é visto no jogo]. Details to keep: [lista curta: forma, bordas, gravuras, materiais, acessórios]".
   - UV sem sobreposição nem esticamento, uma ilha por região de material, textura de 2048 (4096 para prop em primeira pessoa).
3. **Alinhar.** Ponha uma câmera ortográfica do Blender na mesma vista da imagem e compare a silhueta do modelo com a da imagem (máscara do fundo). Exija sobreposição (IoU) ≥ 0,9; abaixo disso, corrija a malha (preferido) ou deforme a imagem. Sem alinhamento, a projeção borra e escorrega.
4. **Projetar e bake.** Projete a imagem a partir da câmera alinhada sobre o modelo (Project from View / projeção de câmera por script; em three.js, projeção de textura por câmera). Para cada vista:
   - só recebem cor as faces voltadas para a câmera; pese pelo cosseno do ângulo da normal e descarte abaixo de ~0,3 a 0,5;
   - misture as vistas nas sobreposições com esse peso;
   - grave tudo no UV (bake de cor em Cycles) em `albedo.png`;
   - as áreas que nenhuma vista alcançou (espessura, lombada, extremidades) são preenchidas estendendo a cor vizinha (dilate) ou com uma vista extra; confira as emendas.
5. **PBR.** Derive `roughness`, `metallic` e `normal` do albedo e de máscaras por material (aço × couro × ferrugem; metallic por região, não global). O relevo (gravuras, arranhões) vem do high-pass da luminância do albedo, com força baixa. Remova qualquer luz assada que tenha sobrado.
6. **Conferir e integrar.** Renderize 4 lados sob luz neutra e compare com a imagem (nota ≥ 8 de aderência, critério do `game-protocol`); corrija o que destoar. Depois siga as checagens do `props-em-lote.md` (escala real, pivô na base ou na empunhadura, decimação ao limite, colisão) e integre. Guarde em `art/props/<área>/hero/<nome>/`: `ref.png`, vistas, `.blend`, texturas e `contact_sheet.png`.

#### 6C. Personagens: roupas, armaduras e acessórios no rig
> **Personagem novo a partir de uma imagem:** não gere o modelo inteiro de uma vez. Siga a skill `criacao-de-modelos-detalhados`: dividir a referência em partes (corpo base, cabeça, cada roupa, armadura, calçado, cauda, acessórios, armas), gerar cada parte no gerador 3D do usuário (ou no Blender), montar no Blender, rig e física. Passe de **1 hora** por padrão; passe de **6 horas** (limpeza, UV, PBR, olhos, rig e física completos) só quando o usuário pedir polimento. Esta etapa 6C continua valendo para o rig das partes.

> **Sempre de olho nas roupas.** Antes de animar qualquer personagem (gerado, riggado pelo usuário ou já no jogo), olhe peça por peça: toda roupa ou parte que deveria se mover independente do corpo (túnica, saia, manto, capa, cauda, asas, penas, cabelo) ganha **rig próprio**, separado do corpo. Roupa que dobra junto com a perna, cauda que se divide em duas ou capa colada na coxa é defeito, não detalhe: corrija na mesma rodada e registre no `LESSONS.md`.
O auto-rig (Meshy, Mixamo) trata o modelo como uma peça só: roupa, armadura, cinto e bolsa recebem os mesmos pesos dos ossos do corpo. Por isso uma ombreira de metal dobra como músculo e uma capa estica junto com a perna. Todo personagem riggado passa por esta etapa antes de animar; trate cada parte pelo tipo.

1. **Objetos rígidos** (placas de armadura, ombreiras, fivelas, bolsas, armas, capacetes): não deformam nunca.
   - Separe com a segmentação ("Dividir" no Meshy) ou, no Blender, selecione a parte e use *P → Selection*.
   - Prenda cada peça a **um único osso com 100% de peso**: ombreira no osso do braço ou da clavícula, peitoral no tronco, fivela no quadril. No Blender, *Ctrl+P → With Empty Groups*, crie o grupo do osso e atribua peso 1.0; ou parenteie direto ao osso. Arma de mão vai num `BoneAttachment3D` na Godot.
   - Peça que cruza uma articulação (ombreira grande) é dividida em duas: uma parte presa à clavícula e outra ao braço.
2. **Roupa justa** (camisa, calça, luvas): deforma com o corpo, mas suave.
   - Weight paint com *Smooth* nas articulações, para a dobra se espalhar em vez de vincar.
   - Nas axilas, mais peso no tronco e menos nos braços, para a roupa não puxar ao levantar o braço.
   - Clipping: apague a parte do corpo escondida sob a roupa (também economiza polígonos).
3. **Partes soltas** (capa, saia, casaco longo, cachecol, cabelo comprido, rabo): precisam de movimento secundário.
   - Cadeia de ossos dentro da peça: 3 a 5 ossos ao longo da capa; cada mecha ou ponta de saia é sua própria cadeia. Pese a peça nesses ossos.
   - Godot 4.4 ou mais nova: **`SpringBoneSimulator3D`** nessas cadeias (balanço em tempo real, reage a corrida, pulo e giro), com colisores em esfera nas pernas e no tronco para não atravessar o corpo. É o padrão para jogo.
   - Alternativa no Blender: addon *Wiggle Bones* ou simulação de tecido, assados (baked) na animação. Só para cutscene (fica fixo, não reage ao jogo).
   - Não use `SoftBody3D` da Godot para isso: pesado e instável.
4. **Na geração com IA:**
   - Conceito em A-pose, com roupa mais justa nas articulações e partes soltas afastadas do corpo (capa aberta atrás, não colada nas pernas).
   - Personagem principal: gere o corpo e as peças grandes (capa, armadura) separadas a partir de imagens próprias e encaixe no Blender; cada peça já nasce isolada.
5. **Teste antes de integrar:** correr, agachar, girar e braço acima da cabeça. Capa e saia mostram os problemas na hora. Registre em `design/LESSONS.md` o que precisou de correção.

**Lições de um projeto real (Godot 4.5, rig auto-gerado de 24 ossos em escala 0,01):**
- Túnica: 6 cadeias de 4 ossos + ponta saindo de `Hips`; repeso da saia por altura e ângulo em volta do quadril, com suavização; joelhos e botas ficam nas pernas. Cauda: uma cadeia de 7 ossos pela linha central. Manto de penas: como a túnica.
- Mantenha os 24 ossos originais com o mesmo nome, pai e escala (repouso igual até 0,01 mm) e guarde o GLB original: assim as bibliotecas de clipes existentes continuam tocando.
- O `SpringBoneSimulator3D` da Godot 4.5 quebrou nesses rigs (túnica jogada 70° para trás ou dobrada até o quadril, mesmo sem colisor e sem gravidade; suspeita: a escala 0,01). Se ele falhar no teste de poses, troque por um balanço secundário em código (mola amortecida por cadeia, contra a velocidade do corpo, mais brisa e rajadas; o joelho empurra o painel da frente) e desligue o simulador. Não deixe um simulador quebrado ligado.
- O balanço de vértice por shader (sway) soma com o balanço novo: reduza um dos dois.
- Asa sem osso não abre: para planar, a asa também precisa de cadeia própria.

Ordem padrão: segmentar e prender os rígidos a um osso → suavizar os pesos da roupa justa → cadeias de ossos nas partes soltas → `SpringBoneSimulator3D` na Godot → teste de poses.

### 7. Interiores
Escala real e generosa, **vidro de verdade**, prateleiras com milhares de itens por instâncias, portas abertas pelas mãos do jogador, vidro e garrafas destrutíveis. Detalhes: `references/luz-vfx-fisica.md`.

### 8. Iluminação por rodadas
Print → gerador repinta como deveria ficar → diagnostique as diferenças mensuráveis → corrija → repita até bater com a imagem-alvo. Use o ponto de vista da panorâmica como uma das câmeras de comparação. Você decide quando bateu (nota ≥ 8 de aderência, critério do `game-protocol`).

### 9. VFX e criaturas
**Prioridade: VFX nascem de imagens geradas** (sprites, flipbooks, GIFs ou vídeo, pela `gerando-assets-de-jogo`, seção 4.0), tocados como billboard ou partícula com textura. Primitivas e shader procedural só complementam o sprite, nunca são a leitura principal do efeito (VFX feitos só de formas simples costumam ficar muito ruins).

**Com IA de vídeo no `FERRAMENTAS.md`, VFX de ataque começa por um vídeo de referência do golpe:** replique o efeito naquele ataque, sincronizado pelos quadros do vídeo. Fluxo completo: `gerando-assets-de-jogo`, seção 4.0. A animação do personagem nesse ataque pode sair do mesmo vídeo (`animacao-a-partir-de-video`).

Explosão a partir de vídeo gerado sobre fundo preto (ou quadros gerados por imagem, ou simulação no Blender) → 64 quadros em flipbook, em camadas, comparada lado a lado com uma referência real. Criaturas geradas por IA com andar procedural de trípode e IA individual que cerca o jogador; partes de criatura (placas, chifres, cauda) seguem a etapa 6C. Detalhes: `references/luz-vfx-fisica.md`.

### 10. Entrega
- Prints da mesma câmera a cada etapa e uma prancha final: jogo × imagem-alvo × aérea e panorâmica conciliadas × moodboard.
- `design/LESSONS.md` com o que deu errado e como foi corrigido.
- Uma mensagem final: o que foi feito, decisões tomadas (incluindo as de conciliação) e gasto em cada serviço pago.

## Skills para onde direcionar

| Etapa | Skills |
|---|---|
| Conceito, planta, blockout, alcance | `level-design`, `design-game-design-fundamentals` (se existirem na sessão) |
| Tudo que roda no Blender: kit modular (`kit_check.py`), terreno e vegetação (`terrain.py`, `scatter.py`), cena, texturas e desgaste, limpeza de props gerados, retopologia, UV, bake, LODs, export GLB | `blender-para-jogos` (tabela da seção 3 dela) |
| Prop detalhado (6B) | `blender-para-jogos` (`uv_pack.py`, `bake_maps.py`, `build_pbr_material.py`, `smart_material.py`) |
| Personagens e rig (6C) | `criacao-de-modelos-detalhados` (personagem novo a partir de imagem), `blender-para-jogos` (rig, roupas, cabelo, teste de poses), `animacao-a-partir-de-video` |
| Visual na engine e luz | `cartoony-rendering`; referência de hora do dia e clima no Blender: `blender-para-jogos` (`scene_mood.py`, `precipitation.py`) |
| VFX e física | `gerando-assets-de-jogo` (4.0), `sprites-2d-de-video` (vídeo do efeito → flipbook), `blender-para-jogos` (`sim_setup.py` para destruição pré-assada) |
| Criaturas e combate | `animacao-a-partir-de-video` (2B), `devilmaycry-like` |
| Engine | `godot-*` ou `threejs-*` (se existirem na sessão) |
| Revisão | `blender-para-jogos` (QA obrigatório: `qa_check.py` + `review_shots.py` antes de qualquer asset sair do Blender), `game-protocol` |

Confirme que a skill existe na sessão antes de usar e leia só o necessário.

## Referências desta skill

| Arquivo | Quando ler |
|---|---|
| `references/fachada-modular.md` | Kit modular, desenho medido, texturas sem emenda, sujeira projetada, montagem e testes |
| `references/props-em-lote.md` | Gerar e integrar vários props em lote (o fluxo de correção vale para qualquer gerador 3D); também as checagens finais do prop detalhado |
| `references/luz-vfx-fisica.md` | Iluminação por rodadas, explosão por vídeo, interiores destrutíveis, criaturas |
| `scripts/seamless.py` | `python -P seamless.py entrada.png saida/` — textura sem emenda + normal + roughness |
| `scripts/dirt_mask.py` | `python -P dirt_mask.py desenho.png render_limpo.png saida/` — máscara e cor da sujeira |