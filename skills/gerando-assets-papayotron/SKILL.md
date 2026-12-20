---
name: "gerando-assets-papayotron"
description: "Versão do Papayotron do guia de geração de assets de jogo (use esta dentro do app Papayotron, no lugar da gerando-assets-de-jogo). Só o método: quando gerar e quando fazer no Blender, portão de qualidade, referências de 3 vistas, VFX a partir de imagem gerada, rig de roupas e partes soltas, cuidados técnicos de imagem, música por prompts e plano de efeitos sonoros. Quais ferramentas existem, como usar cada uma e quanto gastar vêm do app (seções Ferramentas disponíveis e Orçamento por ferramenta do prompt). Use sempre que for criar, gerar ou melhorar qualquer asset de jogo (modelo 3D, prop, personagem, rig, animação, textura, partícula, efeito, sprite, UI, música, efeito sonoro, texto in-game) dentro do Papayotron."
---

# Gerando assets (Papayotron)

Esta skill diz **como** pensar a geração de cada asset. **Com o quê** e **quanto gastar** não estão aqui: vêm do app.

- **Ferramentas disponíveis** (prompt de sistema): o que o usuário tem, o que cada uma faz e as **preferências de uso** dele (ex.: "use só o modelo X", "use a skill Y com esse modelo"). Preferência do usuário vale mais que esta skill. Ferramenta fora da lista não existe para você: pergunte antes de depender dela.
- **Orçamento por ferramenta neste projeto**: o teto de cada uma. Estime antes, anote cada gasto em `.papayotron/gastos-ferramentas.md` e pare no limite. Não pergunte o orçamento de novo; sem teto definido, gaste com moderação e diga quanto gastou.
- Origem de todo asset gerado ou baixado vai em `.papayotron/assets.json` (ferramenta, modelo, prompt, data).
- Para os comandos de cada ferramenta, use a skill dela quando existir (as preferências do usuário costumam dizer qual).

## 1. Decidir: fazer à mão (Blender/código) ou gerar

1. Primeiro pergunte se o **Blender por script** (ou código, para 2D e efeitos) resolve bem: hard-surface, arquitetura, props simples, modulares, low-poly, formas geométricas, qualquer coisa em que topologia limpa e controle importam. Se sim, faça e termine.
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
- **Jogo realista:** concept estilizado aprovado pode virar versão live action por edição com referência, mantendo composição e design.
- **Tipos que você pode gerar:** partículas (spritesheet com alpha), texturas tileáveis e mapas PBR, VFX, cartões de vegetação, decals, céus, sprites e spritesheets, UI (ícones, molduras, HUD), máscaras e utilitários (ruído, ramps, matcaps), concept art.
- **Cuidados técnicos:** fundo transparente quando o modelo suportar, senão cor chapada fácil de remover e recorte por script; tileável conferida com deslocamento de 50%; potência de 2 (256 a 2048); pós-processo com Pillow/numpy; pastas por tipo (`textures/`, `vfx/`, `particles/`, `references/`).

## 6. VFX: sempre a partir de imagem gerada

- A leitura principal de todo efeito (corte, impacto, faísca, fogo, fumaça, explosão, aura, magia, raio, escudo, telegraph, rastro) é **sprite, flipbook ou GIF gerado**, tratado (fundo removido, alpha suave, atlas) e tocado como billboard ou partícula. **Nunca** primitivas ou só shader procedural como efeito principal; shader e malha entram só como complemento.
- **Regra:** todo efeito do jogo (partícula, ataque, habilidade, impacto, ambiente) usa um gerador de imagem ou de vídeo da lista "Ferramentas disponíveis". Sem nenhum marcado, avise o usuário antes de fazer o efeito; não troque por partícula procedural sem ele aceitar.
- **Ataque especial ou habilidade com efeito: comece por um vídeo gerado a partir de um print do jogo.**
  1. Tire um print do jogo com o personagem na pose inicial do golpe, na câmera, na luz e na escala do jogo.
  2. Gere com a IA de vídeo da lista um clipe curto do golpe com o efeito visível, a partir desse print (imagem → vídeo, meia velocidade se o modelo permitir). Assim o vídeo já vem no ângulo e no tamanho do jogo.
  3. Guarde o clipe e uma prancha de quadros em `referencias/vfx/<golpe>/` e anote a origem em `.papayotron/assets.json`.
  4. Leia o vídeo quadro a quadro (quando o efeito nasce e some, forma, cor, camadas, rastro) e recrie no jogo sincronizado com a animação. Com orçamento, gere também o efeito isolado (fundo removido, ou GIF/quadros) e converta em flipbook (`sprites-2d-de-video`).
  5. Sem IA de vídeo na lista: mande no chat o print e o prompt prontos e sugira que o usuário gere o vídeo na ferramenta dele (por exemplo Seedance ou Dreamina); siga com as outras tarefas e retome quando o vídeo chegar.
- Confira quadros, loop sem salto, tamanho e leitura na câmera do jogo. Prancha final: efeito no jogo × 2 ou 3 referências do moodboard. Sem orçamento para um efeito, pergunte antes de cair em procedural e marque `PLACEHOLDER`.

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
