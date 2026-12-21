---
name: "gerando-assets-papayotron"
description: "Versão do Papayotron do guia de geração de assets de jogo (use esta dentro do app Papayotron, no lugar da gerando-assets-de-jogo). Só o método: quando gerar e quando fazer no Blender, portão de qualidade, referências de 3 vistas, screenshots imaginárias da zona, VFX a partir de imagem gerada, rig de roupas e partes soltas, cuidados técnicos de imagem, música por prompts e plano de efeitos sonoros. Quais ferramentas existem, como usar cada uma e quanto gastar vêm do app (seções Ferramentas disponíveis e Orçamento por ferramenta do prompt). Use sempre que for criar, gerar ou melhorar qualquer asset de jogo (modelo 3D, prop, personagem, rig, animação, textura, partícula, efeito, sprite, UI, música, efeito sonoro, texto in-game) dentro do Papayotron."
---

# Gerando assets (Papayotron)

Esta skill diz **como** pensar a geração de cada asset. **Com o quê** e **quanto gastar** não estão aqui: vêm do app.

- **Ferramentas disponíveis** (prompt de sistema): o que o usuário tem, o que cada uma faz e as **preferências de uso** dele (ex.: "use só o modelo X", "use a skill Y com esse modelo"). Preferência do usuário vale mais que esta skill. Ferramenta fora da lista não existe para você: pergunte antes de depender dela.
- **Orçamento por ferramenta neste projeto**: o teto de cada uma. Estime antes, anote cada gasto em `.papayotron/gastos-ferramentas.md` e pare no limite. Não pergunte o orçamento de novo; sem teto definido, gaste com moderação e diga quanto gastou.
- Origem de todo asset gerado ou baixado vai em `.papayotron/assets.json` (ferramenta, modelo, prompt, data).
- Para os comandos de cada ferramenta, use a skill dela quando existir (as preferências do usuário costumam dizer qual).

## 1. Decidir: fazer à mão (Blender/código) ou gerar

1. **VFX e partículas seguem diretamente a seção 6 e a skill `vfx-a-partir-de-video`.** Nos demais assets, avalie se Blender por script ou código para 2D resolve bem, como em arquitetura, objetos modulares e formas geométricas de topologia controlada.
2. Gere com IA o que é orgânico, detalhado ou caro de modelar: personagens, criaturas, props esculpidos, texturas ricas, concept art.
3. Entre várias ferramentas que resolvem, a ordem é a das preferências do usuário; sem preferência, a mais barata que dá conta.
4. Nunca compre créditos, troque de plano ou faça upgrade sem autorização explícita.

## 2. Portão de qualidade (todo modelo 3D gerado)

Antes de entregar ou integrar:
1. Inspecione de verdade: render de 3 ou 4 ângulos (turntable) no Blender headless, contagem de polígonos, escala, normais, UVs, silhueta, costas, parte de baixo e partes finas. Um preview não prova topologia.
2. Pergunte: **"eu faria melhor no Blender?"** Sim (geometria simples, artefatos, proporção errada) → descarte e faça no Blender. Não (orgânico, escultural, textura rica) → mantenha e limpe (remesh, decimate, escala, pivô, UVs).
3. Ficou ruim e o Blender não serve → gere de novo **mudando as referências**, não o prompt ao acaso, dentro do orçamento.
4. Retopologia gera uma malha nova: mantenha a original até a nova passar.

## 3. Referências de 3 vistas (todo 3D gerado a partir de imagem)

Só a vista de frente gera modelos piores. Sempre **frente, lado e costas**:
1. Gere a frente. Depois lado e costas **a partir da frente** (edição com referência), pedindo o mesmo objeto, cores e detalhes, mudando só o ângulo. Pode pedir as vistas numa folha e recortar por script.
2. Padronize: mesma resolução, fundo liso neutro, luz plana, objeto inteiro e centralizado, mesma escala, câmera quase ortográfica. Personagem em A-pose ou T-pose, braços afastados.
3. Confira as três lado a lado com a original; a que divergir, gere de novo **a partir da original** (não encadeie edições: a identidade deriva).
4. Nunca mande uma folha com vários painéis como imagem única para o gerador 3D: recorte antes.

## 4. Rig e animação de modelos gerados

- **Roupas e partes soltas antes de animar (obrigatório).** O auto-rig pesa túnica, saia, capa, cauda e cabelo nos ossos do corpo. Para cada peça solta: cadeias próprias de ossos (3 a 5 por cadeia; saia ou túnica com 4 a 6 cadeias em volta do quadril), repeso tirando o peso das pernas e balanço secundário. Peça rígida (armadura, ombreira, arma) vai a um osso com 100% de peso. Não regere o modelo: acrescente ossos mantendo nomes e escala dos originais. Detalhes: `assets-e-cenas-3d`, etapa 6C.
- Personagem em partes vai ao auto-rig como **um personagem** (um esqueleto). Teste em poses extremas (braços acima da cabeça, agachado, giro de tronco) e prove com folha de poses antes × depois.
- Animações prontas de biblioteca ou do auto-rig são **rascunho** quando houver como fazer animação a partir de vídeo (`animacao-a-partir-de-video`). Avalie cada clipe: pé deslizando, contato com o chão, peso, antecipação e recuperação, loop sem salto.
- Geração é assíncrona: espere terminar e inspecione antes da etapa seguinte; timeout não é falha, não reenvie com o job rodando.
- No manifesto do personagem: rig, esqueleto, origem de cada clipe e o que foi gasto.

## 5. Imagens 2D

- **Modelo que o usuário nomeou: use o ID literalmente**, sem trocar por "equivalente". Na primeira imagem de um modelo pago, gere 1 de teste, veja o custo e informe antes do lote.
- **Concept de zona** (vista aérea + panorâmica conciliadas, antes do blockout): regras completas na `assets-e-cenas-3d`, etapa 1. Sem texto nem rótulos, nunca imagem de terceiros como entrada.
- **Screenshots imaginárias da zona** (logo depois da conciliação, valem em toda área, zona ou mapa novo): de 4 a 6 "prints" de como o jogo pronto vai parecer, para servir de referência e inspiração na construção.
  - Sorteie os pontos por script sobre a aérea conciliada, só onde o jogador pode estar, longe uns dos outros e fora do ponto de vista da panorâmica; pelo menos um perto de um landmark e um num trecho comum (caminho, canto, interior). Para cada ponto, sorteie a direção e use a altura e o FOV da câmera do jogo.
  - Gerador: a IA de imagem da lista "Ferramentas disponíveis" que aceita imagem de referência (edição), seguindo as preferências de uso do usuário. Passe a aérea conciliada e a panorâmica como referência e descreva o que se vê daquele ponto (frente, fundo e lados, segundo a aérea). Sem IA que aceite referência, use a melhor de texto para imagem da lista e descreva o lugar com mais detalhe.
  - **O prompt deixa claro que é print de jogo AAA renderizado em 3D.** Base: "in-game screenshot of a AAA video game, 3D render, next-gen graphics, full HD, 8K, ultra detailed PBR materials, physically based lighting, global illumination, volumetric atmosphere, [estilo do moodboard], view from [ponto e direção], [o que aparece no quadro], player camera at [altura], no HUD, no UI, no text, no watermark". Em jogo estilizado, mantenha o estilo do moodboard ("AAA stylized 3D game"), sem puxar para realismo.
  - Confira se o print respeita a aérea (o que está onde); se contradisser o layout, gere de novo naquele ponto. Sem texto nem HUD.
  - Guarde em `design/zones/<área>/shots/shot_NN.png` e anote no `ZONE.md` a posição, a direção e a altura da câmera, o prompt e o gerador (e a origem em `.papayotron/assets.json`). Os pontos viram **câmeras fixas** da área: nos prints de acompanhamento, capture o jogo nos mesmos enquadramentos e mostre a prancha print imaginário × jogo.
  - Use os prints como referência de detalhe, materiais, densidade de props, luz e clima em cada trecho (look, kit, texturas, props, passe de assets). Eles inspiram; o layout continua vindo da aérea conciliada.
- **Jogo realista:** concept estilizado aprovado pode virar versão live action por edição com referência, mantendo composição e design.
- **Tipos que você pode gerar:** partículas (spritesheet com alpha), texturas tileáveis e mapas PBR, VFX, cartões de vegetação, decals, céus, sprites e spritesheets, UI (ícones, molduras, HUD), máscaras e utilitários (ruído, ramps, matcaps), concept art.
- **Cuidados técnicos:** fundo transparente quando o modelo suportar, senão cor chapada fácil de remover e recorte por script; tileável conferida com deslocamento de 50%; potência de 2 (256 a 2048); pós-processo com Pillow/numpy; pastas por tipo (`textures/`, `vfx/`, `particles/`, `references/`).

## 6. Efeitos visuais com arte e movimento gerados

- Leia `vfx-a-partir-de-video` antes do primeiro efeito, inclusive em 3D. Liste efeitos e reserve orçamento para o material que chegará ao jogo. Inclua essa regra nas tarefas da ponte. Teste um exemplo na câmera do jogo antes de produzir o lote.
- Para ataques especiais e habilidades com efeito, capture a pose inicial na câmera e na luz do jogo e gere o vídeo do ataque. Guarde print, prompt, clipe e prancha em `referencias/vfx/<golpe>/`. Se faltar ferramenta de vídeo, entregue o print e o prompt ao usuário para geração externa e registre a dependência.
- Para o efeito jogável, use quadros extraídos do clipe quando separáveis, vídeo ou GIF isolado, sequência ou camadas específicas geradas por IA. Se a ferramenta só gerar imagens, peça estados coerentes para montar a animação. Respeite o tempo de contato. Código faz recorte, reprodução e integração. Uma animação procedural com textura genérica ou vídeo usado só de inspiração não atende.
- Confira origem, atlas, índices, cena e reprodução em gameplay. Registre no manifesto e na varredura. Sem orçamento ou ferramenta, deixe pendente, proponha uma rota viável e avance nas demais tarefas. Uma substituição procedural exige autorização expressa do usuário para o item.

## 7. Texto in-game

Se houver modelo de texto marcado para isso, use-o como rascunho e **sempre revise**: selecione o aproveitável, corrija nomes, fatos do lore, tom e continuidade, descarte o resto. Sem ferramenta, escreva direto. Nada vai para o jogo sem revisão.

## 8. Música

Ferramenta de música que **o usuário** opera (você não acessa): entregue os prompts de **todas** as faixas de uma vez em `audio/MUSIC_PROMPTS.md`, cada uma com arquivo esperado (nome e pasta), uso, duração, se loopa, estilo (gênero, instrumentos, BPM, humor, em inglês), "Instrumental" por padrão e o que evitar. Defina uma paleta sonora (3 a 5 timbres) e mantenha combate e exploração da mesma área compatíveis. Enquanto não chega, siga com silêncio ou placeholder no mesmo caminho. Nunca diga que ouviu ou aprovou uma faixa.

## 9. Efeitos sonoros

1. **Plano** em `assets/audio/SFX_PLAN.md`, ordenado por importância (ações do jogador, golpes e acertos, dano e morte, sons-assinatura, ambiência principal, UI essencial), com fonte e status de cada um.
2. Gere com IA os mais importantes; o resto sai de bancos gratuitos (Kenney, Freesound, OpenGameArt, Sonniss) ou Bfxr (primeira escolha em jogo retrô). Quanto gerar segue o orçamento e as preferências do app.
3. Prompts concretos em inglês: fonte, material, ação, ambiente, caráter. Mesmo estilo entre os sons.
4. Trate (cortar silêncio, normalizar, converter), verifique com ffprobe e registre no `CREDITS.md` a origem e a licença. Você não escuta: o usuário ouve e troca o que não gostar.

## 10. Fluxo resumido de um asset 3D

1. Faz parte de um cenário? Siga `assets-e-cenas-3d`, que aplica este guia num fluxo único.
2. Blender resolve? Faça.
3. Senão: 3 vistas (seção 3) → gerador 3D das preferências → portão de qualidade (seção 2).
4. Retopo e UV no Blender; rig e animação pela seção 4.
5. Exporte no formato da engine e confira no destino (vários props por script: um GLB com nós e materiais nomeados).
6. Relate: ferramenta, por quê, o gasto e, em personagens, rig e origem das animações.
