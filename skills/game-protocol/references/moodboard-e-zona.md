# Moodboard e conceito de zona

Detalhe de "Onde a ordem importa" no SKILL.md (moodboard e conceito de zona).

## Moodboard e referências visuais

Todo jogo com visual tem um moodboard, e **tudo** é comparado com ele.

### Quando montar o próprio moodboard

Se o usuário forneceu um moodboard ou imagens de referência, eles mandam: use-os primeiro. Se o que ele mandou **não for suficiente**, complete; se ele não mandou nada, monte do zero. Considere insuficiente quando faltar alguma destas categorias para o que vai ser construído:

- ambiente e composição (cenários, escala, profundidade);
- paleta e iluminação (hora do dia, atmosfera, contraste);
- personagens e criaturas (silhueta, proporção, estilo de forma);
- materiais e superfícies (texturas, desgaste, nível de detalhe);
- props e arquitetura;
- UI/HUD e VFX, quando o jogo tiver.

Meta: de 15 a 40 imagens no total, com pelo menos 3 por categoria pertinente. Menos que isso só se o usuário pedir.

### Como montar

- **Fonte principal: Pinterest.** Pesquise com termos visuais específicos ("stylized low poly floating island sunset", "weathered stone ruins concept art"). Use busca de imagens, WebFetch ou um navegador headless; use o navegador do usuário só se ele pedir. Se o site exigir login, peça ao usuário para entrar; nunca crie conta nem digite senha. Se nada disso estiver disponível, peça ao usuário algumas imagens de referência ou monte o moodboard só em texto (regras visuais).
- **Complementos:** ArtStation e sites de concept art para direção de arte; screenshots reais de jogos do gênero para legibilidade, câmera e HUD; **fotos do mundo real** quando o estilo for realista (materiais, desgaste, escala, luz).
- **Onde guardar:** `design/refs/` com as imagens, uma montagem (`design/refs/moodboard.png`, feita com ImageMagick ou similar) e `design/refs/REFS.md` com, para cada imagem: categoria, URL de origem e o que ela ensina (ex.: "névoa azulada no fundo separa os planos").
- **Resumo de direção:** no topo do `REFS.md`, 5 a 10 regras visuais extraídas do conjunto (paleta, contraste, forma, nível de detalhe, luz). São essas regras, e não as imagens soltas, que guiam a construção.
- Mostre ao usuário a montagem e as regras antes de construir; se ele estiver presente, ele pode trocar imagens. Se não estiver, siga e registre a escolha.
- Se não conseguir abrir ou ver uma imagem, não diga que viu e não a use.

### Limites (direitos dos artistas)

- As imagens do moodboard são **referência**, nunca asset: não entram no jogo, nem como textura, nem recortadas.
- Não envie imagens de terceiros como imagem de entrada, edição ou "style reference" para geradores (qualquer IA de imagem ou 3D), e não peça cópia de uma obra ou de um artista específico. Traduza o moodboard em descrição de estilo (paleta, luz, forma, material) e gere a partir disso.
- O moodboard fica em `design/`, fora das pastas de assets do jogo, e não vai em builds.

### Comparar tudo com o moodboard

- **Antes de criar** qualquer asset, cena, UI ou efeito, aponte quais referências e regras do `REFS.md` ele segue.
- **Depois de criar**, compare: monte uma prancha lado a lado (captura real do jogo + 2 a 4 referências pertinentes) e avalie paleta, luz, forma, proporção, material e nível de detalhe.
- **Toda avaliação com nota** (mínima de 8, gates, revisão do Fable) inclui a nota de **aderência ao moodboard** e a prancha usada como evidência. Divergência só é aceita se for decisão consciente registrada no `REFS.md` com o motivo.
- **Sem dados, NÃO AVALIADO.** Gate, nota ou revisão que não teve o que medir (sem captura, sem teste, sem dado, sem plano) sai como `NÃO AVALIADO — SEM DADOS`, dizendo o que faltou, nunca como aprovado. Uma busca que não achou nada porque não havia o que buscar não verificou nada.
- Se o jogo e o moodboard brigarem, corrija o jogo, ou atualize o moodboard com o usuário. Nunca ignore a diferença.

## Conceito de zona: vista aérea + panorâmica

Vale em jogos 3D (e em 2D com mapa, adaptando os ângulos) sempre que uma etapa **cria uma zona ou mapa novo, ou muda o layout de um existente** (Complexidade, Expansão, Polimento Agressivo de mapas, recomposição grande no passo 4 do passe de assets e cena (`passe-assets-cena.md`)). Vem antes do blockout. As imagens são geradas pela `gerando-assets-de-jogo`, com a IA de imagem do `FERRAMENTAS.md` (seção "Conceito de zona"), a partir das regras do `REFS.md` e da descrição da zona, nunca com imagem de terceiros como entrada. Entram no orçamento de imagens combinado.

### 1. Duas imagens por zona

- **Vista aérea** (câmera alta, de cima ou quase): é o **plano**. Serve para layout e posicionamento: caminhos, entradas e saídas, onde fica cada objeto e landmark, distâncias, escala, áreas de gameplay.
- **Panorâmica** (grande-angular a partir de um ponto de vista de jogador, um pouco elevado, como a chegada na zona ou um mirante, pegando **a cena inteira** do primeiro plano ao horizonte): é a **composição**. Serve para pontos focais, silhuetas, alturas, camadas de profundidade (frente, meio, fundo), luz, atmosfera e a primeira impressão do jogador.

### 2. Conciliar com criatividade

A aérea costuma sair como um mapa top-down, ótimo para posicionar, mas chapado; a panorâmica costuma inventar relevo, alturas e posições diferentes. **Elas quase nunca vão bater, e isso é esperado.** Não escolha uma e descarte a outra, nem faça uma média sem graça:

1. **Liste as diferenças:** landmark em outro lugar, relevo que a aérea não mostra, escala, caminhos, o que só existe numa das duas.
2. **Decida o que manda em cada aspecto:** em geral, fluxo, posição e jogabilidade vêm da aérea; silhueta, altura, profundidade, luz e enquadramento vêm da panorâmica. Quando a melhor ideia estiver na outra imagem, ela vence.
3. **Resolva conflitos com soluções de design:** elevar o terreno para o landmark aparecer na linha de visão da panorâmica; mudar a chegada do jogador para o ângulo da panorâmica; curvar o caminho para revelar o ponto focal na hora certa; acrescentar camadas de fundo (montanhas, prédios distantes, skybox) que a aérea não mostra; juntar dois elementos num só.
4. **Se a conciliação gerar uma terceira ideia melhor**, gere uma imagem de conciliação (editando uma das duas com as decisões) e use-a como alvo.

No Master e no Studio, Fable decide a conciliação e escreve as decisões; o Opus gera as imagens e constrói. Em Alto em diante, faça até 2 iterações de conciliação se o primeiro blockout não convencer.

### 3. Registrar

Em `design/zones/<zona>/`: `aerial.png`, `panorama.png`, `reconcile.png` (se houver) e `ZONE.md` com as diferenças encontradas, o que veio de cada imagem, as decisões de conciliação (com o porquê) e o ponto de vista da panorâmica (posição, direção e altura da câmera).

### 4. Conferir o blockout contra as duas

Depois do blockout, capture (a) uma vista de cima no mesmo enquadramento da aérea e (b) a câmera do jogo no ponto de vista da panorâmica. Monte uma prancha com as quatro imagens (duas geradas e duas do jogo) e confira: o layout segue a aérea conciliada? A composição segue a panorâmica? Ajuste antes de detalhar. Esses dois enquadramentos viram pontos fixos dos prints de evolução da zona e entram nas comparações do passe de assets e cena (`passe-assets-cena.md`). As duas imagens são assets próprios gerados: podem ser usadas como imagem de entrada nos geradores e entram no moodboard da zona.
