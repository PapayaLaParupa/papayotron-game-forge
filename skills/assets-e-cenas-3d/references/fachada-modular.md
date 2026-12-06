# Fachada / peça modular: Blender + texturas geradas

Conteúdo: 1 Contrato do kit · 2 Desenho da peça · 3 Script que mede o desenho · 4 Texturas · 5 Sujeira projetada · 6 Montagem e testes

## 1. Contrato do kit (antes de qualquer imagem)

Defina e grave em `design/KIT.md`:
- **Grid** (ex.: módulo de 3,0 m de largura × 3,4 m por andar; espessura de parede).
- **Pivô** de cada peça (canto inferior esquerdo, face da rua em −Y, por exemplo) e eixo "frente".
- **Pontos de encaixe** que precisam continuar entre peças: cano/calha (x, diâmetro), beiral/faixa (z), fiação, passarela. Todas as peças usam as mesmas cotas.
- **Profundidade máxima** de saliências (ar-condicionado, placa, toldo); o script respeita esse limite.
- Lista de peças: térreo loja, térreo porta enrolar, andar janela, andar varanda, canto, topo/platibanda, escada, passarela, ponte.

## 2. Desenho da peça (gerador de imagem)

Um prompt por peça, **vista frontal ortográfica**, com as **medidas reais** no texto. Exemplo do caso:

> ONE modular facade piece, front view. A 2-storey slice of a narrow Tokyo backstreet building, 3.0 m wide and 6.8 m tall. A ribbed steel roller shutter, pulled down, dented, grimy. One aluminium sliding window, an air-conditioner under it. Small beige-grey mosaic tiles, dark rain streaks under the sill.

- Fundo neutro, sem perspectiva, peça inteira no quadro, sem cortes.
- A imagem serve para **duas coisas**: referência de posição das partes e fonte de sujeira (seção 5).
- Guarde em `art/kit/<peca>/drawing.png` com o prompt ao lado (`prompt.txt`).

## 3. Script Blender que mede o desenho

- Escala: `metros_por_pixel = largura_real / largura_da_peça_em_pixels` (recorte o fundo antes).
- Meça no desenho os retângulos de cada parte (janela, porta, ar-condicionado, faixa, cano): olhe a imagem e anote os pixels, ou detecte por limiar/contorno em numpy. Converta para metros e **arredonde para o grid** do `KIT.md`.
- Construa parte por parte com funções simples e nomeadas: `box(x0,x1,y0,y1,z0,z1,mat)`, `quad(...)`, `ring(...)` para cano/grade, perfil extrudado para porta de enrolar (nervuras). Comentário de uma linha por parte ("# janela: caixilho, 2 folhas, vidro escuro").
- Materiais por slot nomeado (`concrete`, `tiles`, `shutter`, `glass`, `ac`, `metal`) — a textura entra depois.
- UV por projeção em caixa com **escala em metros** (1 UV = 1 m), para todas as peças compartilharem a mesma densidade de texel.
- Rode headless: `blender -b -P build_<peca>.py -- <args>`; exporte GLB e renderize 3/4 + frente para conferir contra o desenho.
- Verifique: saliências ≤ limite do kit, pivô, normais, sem faces duplicadas.

## 4. Texturas geradas (sem texturas da internet)

1. Prompt de **patch de 1 m × 1 m**, vista de topo chapada, luz uniforme, sem sombra direcional. Ex.: "A 1 m × 1 m patch of old grey concrete with small holes and chips, flat even lighting, top-down".
2. `scripts/seamless.py`: copia deslocada pela metade (offset 50%) e mistura com a original numa máscara que esconde as bordas → tileável. Confira lado a lado 2×2.
3. Do mesmo arquivo, o script deriva **height → normal** e **roughness** (o concreto passa a pegar luz). Opcional: AO leve.
4. Repita para cada material (azulejo, porta de enrolar, metal). Potência de 2 (1024/2048).
5. Pastas: `art/textures/<material>/{albedo,normal,roughness}.png`.

## 5. Sujeira projetada

1. Renderize a peça limpa **na mesma vista e enquadramento** do desenho (ortográfica frontal, mesma proporção).
2. `scripts/dirt_mask.py`: compara desenho × render limpo em luminância; **tudo que está mais escuro que o limpo = sujeira** (escorrido, mancha, ferrugem). Gera máscara em escala de cinza + cor da sujeira.
3. No material: base tileável (seção 4) e a sujeira por cima **projetada pela frente como um projetor** (UV planar frontal da peça inteira, segundo canal UV), misturando cor e aumentando roughness onde está sujo.
4. Resultado: forma exata do Blender + sujeira real do desenho.

## 6. Montagem e testes

- Script de montagem lê um layout (JSON/planta) e instancia as peças no grid. Variação: espelhar, trocar placa, cor do azulejo, estado da porta.
- **Teste de junções** (obrigatório): para cada par vizinho, o cano/calha/faixa de saída de uma peça encontra a entrada da outra dentro da tolerância. Prove o teste: crie N mutações (deslocar cano, remover segmento, girar peça, trocar altura de andar…) e confirme que todas falham. Teste que nunca falha não prova nada.
- **Bot de alcance**: navmesh ou agente que caminha do chão a todos os telhados/passarelas; reporte pontos inalcançáveis.
- Colisão: proxies simples por peça (`blender-collision-proxy`), não a malha visual.
- Desempenho: instâncias da mesma peça, LOD para andares altos, atlas de placas.
