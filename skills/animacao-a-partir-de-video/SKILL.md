---
name: "animacao-a-partir-de-video"
description: "Cria animações de personagem e criatura 3D a partir de vídeo de referência (mocap por vídeo) até o clipe no jogo. O vídeo vem do usuário ou da IA de vídeo que ele tiver; se não houver nenhuma, usa GIF/quadros de uma IA de imagem ou quadros-chave à mão. Cobre pose (MediaPipe, quadros-chave ou GVHMR se a GPU aguentar), 3D pelos ossos, retarget, pés plantados, cauda/asas/manto, criaturas não humanoides por agente no Blender, recorte para gameplay e provas lado a lado. Nos ataques, o vídeo também guia o VFX. Use quando o jogo precisar de animações de personagem ou criatura, o usuário mandar vídeo para animar, pedir mocap, \"anima igual a este vídeo\" ou vídeo de referência para animação, mesmo sem citar a skill."
---

# Animação a partir de vídeo

Aprendido num projeto real em Godot 4.5: um vídeo de 4 s de uma dragoa virou o clipe de teste de uma personagem alada, e o trecho da decolagem virou o `takeoff`, que toca no pulo e passa para o planar. Complementa `assets-e-cenas-3d` (6C, rig de roupas e partes soltas) e `devilmaycry-like` (locomoção, pés no chão).

## 00. Quando usar e de onde vem o vídeo
Leia `design/FERRAMENTAS.md`. A fonte do vídeo de referência, em ordem:
1. **Vídeo que o usuário mandou** (gravado por ele, filmagem de referência com licença). Pule para a seção 1.
2. **IA de vídeo do usuário** (seção 0).
3. **Sem IA de vídeo:** GIF ou folha de quadros de uma IA de imagem (seção 0, último bloco) ou quadros-chave desenhados/descritos à mão. Servem como referência de timing e pose.

**Com IA de vídeo disponível, este é o caminho padrão para as animações do jogo:**
- **Liste os clipes** (parado, andar, correr, pulo, cada ataque, dano, morte, interações, especiais), com duração e loop, em `art/characters/<nome>/ANIMS.md`.
- **Rascunho primeiro:** animações prontas (Mixamo, gerador 3D) só para destravar o gameplay, marcadas como `DRAFT` com a origem.
- **Substitua cada rascunho** por uma animação feita a partir de vídeo (seções 0 → 1 → 2 → 3 → 4), na ordem do que mais aparece: parado, correr, ataques principais, especiais, depois o resto.
- A nova só entra depois de passar nas provas da seção 4 e de ficar melhor que o rascunho (prancha: rascunho × nova × vídeo). Marque como `FINAL`.
- **Ataques:** o mesmo vídeo do golpe também é a referência do VFX daquele ataque (`gerando-assets-de-jogo`, seção 4.0).
- **Personagem 2D:** o vídeo vira frames pela `sprites-2d-de-video`, não pelas seções 1 a 3 daqui.

**Sem IA de vídeo e sem vídeo do usuário:** os rascunhos podem ficar como finais; esta skill entra quando o usuário pedir ou mandar vídeo.

## 0. Gerar a referência em vídeo
Com a **IA de vídeo do `FERRAMENTAS.md`** (confirme nome do modelo, qualidade e opções na documentação ou listagem da ferramenta, sem adivinhar; se houver modo de qualidade alta ou "melhor movimento", use):
- De preferência **imagem → vídeo** a partir da vista lateral ou 3/4 do próprio personagem (modelo renderizado ou conceito), para o movimento já sair com as proporções certas. Texto → vídeo só se não houver imagem.
- Câmera fixa, lateral ou 3/4, corpo inteiro no quadro, fundo liso, sem cortes.
- **Meia velocidade** ("slow motion, half speed"): geradores raramente fazem vídeos curtos, e acelerar depois é fácil. Um ataque de 1 s no jogo vira um vídeo de 3–4 s.
- **2 versões por ação**; escolha a melhor. A segunda descreve o que faltou na primeira.
- Descreva o movimento com peso: antecipação, golpe, impacto e recuperação; pés no chão; para ataque, o efeito visível.
- Respeite o teto de gasto; confira o custo de 1 vídeo antes de um lote. Registre ferramenta, modelo, prompt e seed no manifesto.

Se o usuário já mandou um vídeo, pule direto para a seção 1.

**Sem IA de vídeo:** se houver IA de imagem que gere GIF ou folha de quadros, gere a referência por ela:
- Descreva só o movimento: corpo inteiro, câmera fixa e lateral ou 3/4, fundo liso, ação curta.
- **1 teste** antes de qualquer lote; informe o preço e confira se veio animação de verdade (vários quadros).
- **Avise o usuário:** o resultado quase sempre precisa ser **adaptado ao personagem** (não sabe as proporções nem o esqueleto, e costuma mudar de câmera ou de corpo entre quadros). É referência de timing e pose, não mocap pronto.

## 1. Ler o vídeo
- `ffprobe` (duração, fps, tamanho) e uma prancha de quadros (`ffmpeg -vf "fps=2,scale=320:-1,tile=4x3"`) para entender o movimento antes de qualquer coisa.
- **MediaPipe Pose** (gratuito, local) num venv isolado dentro do projeto:
  - Fixe a versão `mediapipe==0.10.14`. A 1.2.x vem sem modelo de pose.
  - Rode a partir de um caminho curto **só com ASCII**: um "ç" no caminho quebra a biblioteca.
  - Confira a sobreposição dos pontos nos quadros antes de usar.
- **O MediaPipe só entende humanos.** Em criatura (dragão, quadrúpede, monstro) ele não acha nada ou confunde asa com braço. Nesse caso:
  - leia as articulações 2D **à mão** em 10 a 15 quadros-chave e grave num JSON (`keys2d.json`);
  - para partes de cor marcante (asa, cauda), rastreie por **cor** em todos os quadros, com um script que mede o ângulo da parte em relação ao ombro ou quadril;
  - confira a leitura em ~12 quadros com uma prancha de verificação.
- Suavize no tempo (filtro One Euro ou média móvel curta) e interpole os quadros-chave.

## 2. Levar para 3D e retargetar
- Converta o 2D em 3D pelo **comprimento dos ossos** do personagem: a profundidade sai da diferença entre o comprimento projetado e o real.
- Retarget e loop no Blender com os scripts da `blender-para-jogos` (`retarget.py --show-map`, `bake_action.py`, `loop_check.py --fix`), quando o retarget for feito lá.
- Faça o retarget **no mesmo lugar em que os clipes atuais do jogo foram feitos**. Na Godot, com a pose de repouso do próprio jogo, ele bate exatamente. Rotação por osso a partir dos vetores dos membros: quadril, coluna, pescoço, cabeça, braços, antebraços, mãos, coxas, canelas e pés.
- **Pés plantados:** quando o pé do vídeo está parado, o pé fica parado no mundo. Meta: 0 cm de deslize parado e menos de 1 cm de penetração no chão. Joelho nunca dobra ao contrário.
- **Raiz:** se a câmera do vídeo acompanha o personagem, a altura e o deslocamento reais não podem ser medidos. Defina à mão (ex.: subida de 1,5 m entre 1,3 s e 2,0 s) e diga isso ao usuário.
- **Partes sem equivalente no vídeo:**
  - **Cauda e manto:** seguem o quadril com atraso e nunca entram no chão.
  - **Asas sem ossos** (pele presa ao braço): mova os **braços** como as asas do vídeo. Leia o ângulo da asa por quadro e aplique em ombro, braço, antebraço e mão, com o ombro puxando e o antebraço e a mão atrasando 1,5 e 3 quadros (arrasto). Em trecho parado, mantenha a pose atual dos braços.
  - **Peça que precisa de osso próprio e não tem:** faça o rig dela pela 6C da `assets-e-cenas-3d` (ossos novos, repeso), sem mexer nos ossos originais.

## 2A. Caminho HQ para humanoide: GVHMR (prompt2rig), só depois do teste do PC
O **blendi-remade/prompt2rig** (Apache-2.0) roda o GVHMR na GPU local: lê o vídeo inteiro de uma vez e devolve rotações 3D de um corpo de proporção fixa, com o caminho da raiz ciente da gravidade (sem tremor, sem membro esticando, sem antebraço torcido), e dedos opcionais (WiLoR). Para humanoide é bem melhor que MediaPipe 2D + comprimento dos ossos (seções 1 e 2).
- **Hardware:** foi feito e testado numa GPU de ponta, e o GVHMR local pede pelo menos ~8 GB de VRAM. Pergunte ao usuário qual GPU ele tem e anote no `FERRAMENTAS.md`: **fica desligado até um teste passar.** Teste uma vez, com o usuário de acordo (baixa ~5 GB e exige registro grátis no site do SMPL-X): clone o repositório na pasta de ferramentas, rode `hq\setup.ps1`, ponha o `SMPLX_NEUTRAL.npz`, suba `hq\worker.py` **sem os dedos** (o WiLoR tem 2,5 GB), chame `GET /health` e um `POST /process` com um vídeo de 5 s gerado, medindo VRAM com `nvidia-smi` e o tempo. Passa se terminar sem falta de memória (CUDA out of memory) em até ~2 min. Registre o resultado no `design/LESSONS.md`; se falhar, use as seções 1 e 2.
- **Vídeo:** não configure provedores pagos do prompt2rig; o vídeo vem da seção 0 (ou do usuário). O worker recebe `{"video_url": ...}`: sirva o arquivo em `http://127.0.0.1`.
- **Retarget:** o worker devolve SMPL (`global_orient`, `body_pose`, `transl`). O `public/retarget.js` do repositório mostra o mapeamento SMPL → Mixamo; aplique no rig do personagem (Mixamo ou do gerador 3D) e siga pés plantados, partes sem equivalente, gravação e provas desta skill.
- **Licença:** GVHMR, SMPL-X e WiLoR são **só para uso não comercial ou pesquisa**. Antes da primeira vez, avise o usuário e registre a decisão dele: jogo vendido ou com receita (e talvez vídeo monetizado) precisa de outro caminho ou licença.
- Funciona bem: chutes, golpes, danças, gestos de mão, de frente para a câmera. Mal: piruetas, mortais, chão, braços cruzados ou escondidos.

## 2B. Criatura não humanoide: rig e animação por agente no Blender
Método de um escorpião de jogo RTS (agente com o Blender MCP, ~2 h para andar, correr, ataque, morte, parado e viradas). Use quando não houver esqueleto pronto: escorpião, aranha, inseto, quadrúpede estranho, monstro, veículo.
- **Modelo antes:** a criatura precisa estar em partes lógicas e otimizadas (cada pata, pinça, segmento de cauda e objeto preso como objeto próprio, poucos polígonos), pela `criacao-de-modelos-detalhados`. Malha inteira de uma peça só dá peso errado e artefato.
- **Lista de ações**, com duração no jogo e se faz loop: parado, andar, correr, ataque, dano, morte, virar à esquerda e à direita. Uma referência em vídeo por ação (seção 0).
- **No Blender pelo MCP ou por script `bpy` headless, nunca pelo controle da tela.** Trabalhe dentro da pasta do projeto, para conhecer o jogo. Siga um `ANIM_WORKFLOW.md` no projeto: uma ação por vez; ler o vídeo quadro a quadro (prancha da seção 1); criar o rig (osso por segmento, cadeias nas patas e na cauda, IK nas pontas das patas); posar as chaves; testar; renderizar prancha; comparar com o vídeo; corrigir.
- **Peças rígidas** (cada segmento de pata e de carapaça) vão 100% a um osso. Peças secundárias (bandeiras, fitas, lanças cravadas) ganham osso próprio com balanço simples.
- **Conte com 2 rodadas de correção**, a partir de print marcado ou texto do usuário. O que mais melhorou no escorpião:
  - exagero de leitura: aumentar a cauda ou a pinça por poucos quadros no impacto do ataque, para o golpe ler na câmera do jogo;
  - pose mais dinâmica: recolher perto do corpo antes do bote, erguer o quadril;
  - quebrar a simetria (patas na morte, passos);
  - recortar o trecho útil de um "parado" longo e encurtar ao tempo do jogo;
  - loop perfeito em andar, correr e parado (primeiro quadro = último).
- **Ações sem vídeo:** variações próximas (virar, strafe) podem sair só por pedido, a partir das ações prontas.
- **Tempo:** reescale as ações ao ritmo do jogo (as referências vieram em meia velocidade).
- **Entrega:** exporte só o necessário (GLB com as ações nomeadas) para a pasta de import da engine e teste numa cena de testes de unidades antes de ligar no jogo.

## 3. Gravar e ligar no jogo
- Grave o clipe numa biblioteca extra do personagem (ex.: `<id>_extra_anims.res`, biblioteca "x"), sem quebrar os clipes que já estão lá. Caminhos de trilha iguais aos das bibliotecas atuais.
- **Para gameplay, recorte o trecho útil** e tire o deslocamento vertical da raiz, porque quem sobe é a física do pulo. Ajuste a duração ao tempo real do jogo. Exemplo: o impulso, nos quadros 22 a 48, acelerado para 0,56 s, para acabar quando o pulo atinge o topo (0,45 s) e o planar começa (0,55 s).
- No código, proteja com `ap.has_animation("x/<clipe>")`, para valer só para quem tem o clipe. Transições curtas (~0,2 s). Não deixe o andar ou o idle substituírem o clipe no próprio quadro em que ele começa.
- Guarde a versão anterior dos arquivos de código e das bibliotecas que você mudar.

## 4. Provas (obrigatórias)
- Prancha **lado a lado**: vídeo em cima, personagem embaixo (frente e 3/4), ~8 quadros na mesma pose.
- MP4 curto do clipe, com vídeo, frente e 3/4 lado a lado, mudo, em janela pequena, montado com ffmpeg a partir das capturas de quadros.
- No jogo: folha de quadros e MP4 do personagem usando a animação (ex.: pular → impulso → planar), mais o bot de combate dele sem SCRIPT ERROR.
- Verificações por número: deslize do pé, penetração no chão, joelho invertido, cauda abaixo do chão.
- Versões novas com sufixo (`_v2`), sem apagar as anteriores.

## Limites
- Só ferramentas locais e gratuitas para a pose. Sem serviço pago de mocap, sem criar conta. Gerar vídeo de referência só dentro do teto combinado no `FERRAMENTAS.md`. O caminho GVHMR (2A) só depois de passar no teste do PC e com a decisão do usuário sobre a licença.
- Testes mudos, em janela pequena, sem tomar mouse ou teclado do usuário.
- Diga sempre o que foi medido e o que foi feito à mão (quadros-chave manuais, altura de voo definida à mão, partes sem equivalente).