# Exemplos: ruim e bom, de rodadas reais

Tirados de dois projetos reais feitos com o Papayotron. O "ruim" é texto que foi escrito de fato e levou a uma rodada que não fechou; o "bom" é o formato das rodadas que fecharam.

## Intenção × item verificável

- **Ruim:** "Dar escala humana à chegada, às vielas e à praça."
  **Bom:** "Em cada momento, um objeto de escala humana (porta de 2,4 m, guarda-corpo de 1,0 m) e um elemento ≥ 20 m no mesmo quadro. Verificar: tira de 12 quadros por zona com os dois marcados."
- **Ruim:** "Concentrar calor nos lampiões e caixilhos."
  **Bom:** "Todo conjunto dourado a ≤ 6 m de uma luz quente (#FFB060, energia 1,5–2,5, alcance 6–9 m), com emissão própria 0,15–0,40 nos veios. Verificar: ouro/quente entre 4% e 8% na média da tira de 12, com as classes pintadas sobre a prancha."
- **Ruim:** "Variar os recortes e suavizar encontros locais."
  **Bom:** "Cada buraco é uma taça de geometria: boca de Ø 2–10 m, profundidade 0,8–1,2 × Ø, lábio de 0,3–0,6 m, fundo escurecido por cor de vértice. 12–16 buracos em 3–4 grupos nos 30 m de baixo. Verificar: ≥ 5 lidos como cavidade com borda iluminada a 25 m, lado a lado com a ref 5."

## Métrica com escapatória × métrica fechada

- **Ruim:** "Variação ≥ 0,13 pelo método R37 ou medida real explicitada."
  **Bom:** "Desvio ÷ média ≥ 0,13 no recorte (1100,700,1700,1000) da FATIA-B, ao lado do recorte (700,600,1000,680) do pan_a, com a média entre 0,95 e 1,05 da atual."

## Número inventado × número derivado

- **Ruim:** "Trilha de ~500–700 m descendo a encosta."
  **Bom (objeção do contestador):** "O padre anda a 1,6 m/s (`perfil_movimento.json`): 600 m são mais de 6 minutos só andando numa fatia de ~15. Alvo: 260–300 m, cerca de 3 minutos."
- **Ruim:** "Agulhas visíveis por cima da borda da falésia."
  **Bom:** "Falésia de 50 m a 85 m ocupa ~29° de elevação; agulhas de 110–160 m a 900–1600 m ficam em 4–8°, atrás dela. Abrir um cânion de 40 m em x −6..34 e subir uma agulha para 320 m (≈ 14°)."

## Medir a referência antes de pedir

- **Bom:** "Medi o pan_a (FOV vertical 55°, câmera a 7,5 m): a lâmina da direita tem só 11 m e a falésia ~30 m. Mantemos o enquadramento e aumentamos as alturas (maciço 55–70 m, lâminas 25–70 m)."

## Causa antes da correção

- **Bom:** "O Alsom trava fora do acampamento porque herda `_ensure_bandit_nav()` (`bandit.gd:1002`), com meia-caixa de 28 m em volta do posto; fora dela anda em linha reta contra a rocha. Correção: sobrescrever com a região da cena 3. Verificar: `nav.following == true` em 100% das amostras."
- **Bom:** "Halo de luz no paredão: 4 hipóteses (scatter da névoa, névoa volumétrica, glow, reprojeção). Capturar a base e mais 5 variações, cada uma com uma coisa desligada; a culpada é a que zera ≥ 80% da máscara."

## Escopo do diretor × rastreio

- **Ruim:** "Escopo escolhido: UX de fim da fuga, contenção do lago, Mental Blast e o desvio da Casa-Bulbo." (os cartões de level design do usuário ficaram de fora sem nenhuma linha dizendo por quê)
- **Ruim:** a direção da R5 de um dos projetos cobriu 2 dos 5 pedidos do feedback; o bug do padre e os zumbis restantes sumiram.
  **Bom:** tabela com cada pedido nas palavras do usuário, onde entra e como verificar; o que fica fora aparece como `fora: motivo`.

## Revisão do recorte × revisão do gabarito

- **Ruim:** "Aprovado no gate visual final do recorte testado: 8,3/10." (nenhuma linha sobre os pedidos do usuário)
- **Ruim:** "O portão visual de 8 segue aberto." e a rodada entregue mesmo assim.
  **Bom:** "Dos cinco critérios do §9, só o 4 e o 5 passam inteiros. Abaixo de 8 por carga, paleta, paralaxe sem prova e A4 não iniciado." Seguido de uma linha por critério, com o número medido e onde.
- **Bom:** "G3 '12/12' não vale. Três retângulos não caem na superfície que nomeiam." (o revisor conferiu onde a medida foi tirada)

## Decidir × oferecer

- **Bom:** "Discordo de um ponto da divisão pedida: a luz dos personagens vai para o A. A causa está em `scene4.gd` (≈ linhas 264–275), que é arquivo do mapa."
- **Bom:** "Z7 encurtado para 70–80 m: 222 m de túnel de 8 × 7 m é corredor apertado simples, que a regra do usuário proíbe."
- **Bom:** "O erro é do meu brief: pedi agulhas por cima da borda com uma parede de 50 m a 85 m."
