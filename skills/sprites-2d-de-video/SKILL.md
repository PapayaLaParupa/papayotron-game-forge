---
name: "sprites-2d-de-video"
description: "Sprites 2D e VFX a partir de vídeo (Agent Sprite Forge, MIT, adaptado) - um still aprovado vira o conjunto inteiro de ações do personagem, um vídeo por ação gerado pela IA de vídeo do usuário, depois recorte do fundo, registro, loop ou retime, acabamento HD ou pixel e export para Godot (SpriteFrames ou Sprite3D); também transforma vídeo de efeito em flipbook com alpha. Use para personagem 2D animado, sprite, spritesheet, animação quadro a quadro, mapa 2D com parallax, ou para limpar e empacotar o vídeo de um VFX, mesmo sem citar a skill."
---

# Sprites 2D a partir de vídeo

Adaptação do **0x0funky/agent-sprite-forge** (MIT): ferramentas determinísticas em Python que pegam um vídeo de ação e entregam frames com alpha, registrados, em loop ou no tempo do jogo, prontos para a engine. Aqui o vídeo vem da **IA de vídeo do `design/FERRAMENTAS.md`** (ou de vídeos que o usuário mandar) e as imagens vêm das regras da `gerando-assets-de-jogo`; o repositório só entra com os scripts.

**Sem IA de vídeo:** a seção 2 não se aplica. Faça o personagem 2D por folha de quadros gerada por IA de imagem (uma folha por ação, mesma identidade) ou por pixel art direta, e use as seções 3 e 4 (acabamento e export) sobre esses quadros.

**Divisão com outras skills:**
- **Pixel art direta, tileset e UI kit:** uma ferramenta de pixel art do usuário, se houver (ex.: plugin SpriteCook), ou IA de imagem + acabamento pixel da seção 3.
- **Personagem ou criatura 2D animada, sprite HD, VFX a partir de vídeo, mapa 2D com parallax:** esta skill.
- **Animação 3D a partir de vídeo:** `animacao-a-partir-de-video`.

## 1. Instalar na primeira vez

- Só as pastas de skills e scripts (o repositório inteiro tem ~200 MB de mídia), numa pasta de ferramentas fora dos jogos:
  `git clone --depth 1 --filter=blob:none --sparse https://github.com/0x0funky/agent-sprite-forge "<FERRAMENTAS>\agent-sprite-forge"` e depois `git -C "<FERRAMENTAS>\agent-sprite-forge" sparse-checkout set skills shared`.
- Requisitos: Python 3.10+, `numpy`, `Pillow`, `scipy`, ffmpeg 5.1+ (`video2dsprite.py doctor` confere o VP9 com alpha). Se a saída der erro de encoding no Windows, `PYTHONUTF8=1`.
- `<skills>` abaixo = `<FERRAMENTAS>\agent-sprite-forge\skills`. Scripts de vídeo, acabamento e loop ficam em `<skills>\video2dsprite\scripts`; os de still e export, em `<skills>\generate2dsprite\scripts`. `--help` lista todas as opções. Rode tudo a partir da pasta do projeto do jogo; cada comando grava num `--output-dir` novo.
- **Não configure chaves de outros provedores** (OpenAI, xAI, fal, BytePlus) para o roteador do repositório. Sem chave ele responde "sem rota" (saída 3), e é por esse caminho que entram as imagens e os vídeos gerados pelas ferramentas do usuário. As skills `codeart2d` e `generate2dmedia` do repositório ficam de fora (só se o usuário pedir arte desenhada por código).

## 2. Personagem 2D: um still aprovado → todas as ações

1. **Master still (identidade).** Gere a imagem do personagem pelas regras da `gerando-assets-de-jogo` (com a IA de imagem do `FERRAMENTAS.md`), de lado, corpo inteiro, fundo chapado magenta (verde ou azul se o personagem tiver roxo ou rosa). Aprove-a com:
   `python "<skills>\generate2dsprite\scripts\master_still.py" approve --still <png> --route "<nome da IA usada>" --output-dir <novo>`
   Isso grava `master.json` (identidade, lado, enquadramento, cor de fundo).
2. **Plano das ações:** `python "<skills>\video2dsprite\scripts\sprite_set.py" plan --master <art>\master.json --output-dir <set> --actions idle,walk,run,attack,jump,hurt` (acrescente as do jogo: `cast`, `guard`, `defeat`...). Leia o `prompt` de cada ação em `set_plan.json` e ajuste `motion`, `negatives` ou `gates` se precisar.
3. **Vídeos pela IA de vídeo do usuário.** Rode `sprite_set.py run --plan <set>\set_plan.json`: sem rota, cada ação fica esperando e o resumo diz o arquivo de entrada e o prompt. Para cada ação, gere o vídeo na IA de vídeo do usuário (imagem → vídeo a partir do `input.png` da ação, com o `prompt.txt` dela; se a ferramenta tiver modo de qualidade alta ou de melhor movimento, use), salve em `takes/tNN/media/` (qualquer .mp4) e rode `run` de novo: o clipe é adotado, recortado (matte suave), passa pelos portões numéricos (área, pés, identidade, zoom, virar de costas, bordas, objetos extras, pose final) e é registrado. Até 3 tomadas por ação, cada nova com a correção do portão que falhou.
4. **Olhe tudo:** `sprite_set.py review --plan ...` e abra cada `-sheet.png`, cada `-final.png` e o `lineup`. Os números não veem rosto trocado, arma diferente, texto nem personagem virando.
5. **Decida por ação:** `accept --action <id> --take <n>` (com `--window INICIO:FIM` para aproveitar um trecho) ou `retake --action <id> --fix <correção>` e `run` de novo.
6. **Relatório:** `sprite_set.py report --plan ...` (rotas, tomadas, QC, loops, tempo, pacotes).

Regras de movimento que valem sempre: um clipe, uma ação; o jogo controla deslocamento, dano e tempo do golpe; altura do corpo única para todas as ações (a do master); loop escolhido por medida (`gait_loop.py select`), nunca no olho; andar nunca vai e volta (ping-pong); ataque nunca volta tocando quadros ao contrário.

## 3. Acabamento

- **HD (padrão):** `finish_frames.py hd ... --target-height <px> --role hero --character <id>`; as outras ações do mesmo personagem com `--scale-ref <pasta do idle>`.
- **Pixel (se o jogo for pixel art):** paleta única do personagem (`finish_frames.py palette build`), depois `finish_frames.py pixel`. Nunca peça "pixel art" ao gerador de imagem: o pixel sai do acabamento.
- **Hibit (visual hi-bit):** master liso sem contorno e `finish_frames.py hibit --target-height 80`.
- **Escala do elenco:** `finish_frames.py lineup` (herói 1,0; mob ≤ 1,0; chefe ~2,0).

## 4. Export para Godot

- Frames de clipes: `python "<skills>\generate2dsprite\scripts\export_engine.py" --clips <animation-clips.json> --target godot-spriteframes --output-dir <novo> --godot-fps 12` (2D) ou `--target godot-sprite3d --world-height <m>` (sprite num jogo 3D).
- O próprio repositório avisa que o import na Godot não foi testado lá: **abra a cena exportada na Godot headless, confira que todas as animações tocam no tempo certo** e registre o resultado.
- Pacotes de vídeo (`engine_export.py package --formats png,webm,packed`) só para jogo web; na Godot use os frames.

## 5. VFX a partir de vídeo (complementa a `gerando-assets-de-jogo` 4.0)

Quando o efeito vier de um vídeo gerado (só o efeito, fundo preto ou chapado):
1. Se o fundo já foi removido por outra ferramenta, siga com os frames; se não, recorte aqui: `video2dsprite.py process --video <clip> --output-dir <novo>` (matte suave; leia `matte-report.json` e olhe os frames sobre fundo claro e escuro).
2. Registre com `register_clip.py apply ... --profile fx`.
3. Tempo: `retime.py --range 0:N --auto-oneshot --duration <ms> --key hit=<quadro do impacto>@0.4` para one-shot (corta pausas, prende o impacto, comprime ao tempo do jogo); loops de aura, fogo ou fumaça com `gait_loop.py select --kind idle`.
4. Acabamento HD ou pixel e export como no item 4 (flipbook em atlas para partícula ou billboard).

## 6. Mapas 2D

Para fase 2D, tilemap, parallax ou cenário pintado com colisão e saídas, leia `<skills>\generate2dmap\SKILL.md` e siga, com a mesma regra de imagens (arte pela `gerando-assets-de-jogo`, entrando como imagem existente) e export para Godot 4.

## 7. Provas

- Prancha por ação (quadros do clipe final) e o `lineup` do elenco.
- GIF de cada ação no tempo real do jogo e o personagem no jogo andando, parando e atacando (captura headless).
- Números citados do QA (`matte.qa`, portões, loops); nunca "tudo passou" se houver aviso.