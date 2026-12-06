# GEM-X pela fila do Papayotron

O método (o que o GEM-X faz, formato SOMA, mapa de nomes para o Mixamo, retarget no espaço do mundo, prova rápida, licença) está na seção 2A da skill `animacao-a-partir-de-video`. Aqui fica só o que muda dentro do Papayotron.

## Por que a fila
A IA e o usuário (aba Mídia › Mocap) dividem a mesma GPU de 6 GB. A fila garante, para o PC inteiro:
- um vídeo por vez, com prioridade baixa e menos threads de CPU;
- VRAM livre antes de começar (~4,3 GB; se faltar, espera até 15 min e falha com uma mensagem clara);
- uma parte de até 120 quadros por chamada;
- servidor desligado quando a fila esvazia.

`gemx-mocap` direto pula tudo isso. Não use.

## Tempo e carga medidos (RTX 3050 6 GB, 2026-11-16)
- **Custo fixo de ~2 min por chamada** (carregar os modelos) mais **~4 s por quadro** (quase tudo no SAM 3D Body). 15 quadros ≈ 3 min; 30 quadros ≈ 4 min; 119 quadros = 8,4 min. Então prefira um trecho bem recortado por ação a vários pedacinhos.
- VRAM: ~3,9 GB acima da base. RAM: +2,6 GB. CPU: média de 33% (prioridade baixa). GPU a 100% durante o SAM 3D Body.
- **Use o fps mais baixo que ainda lê o movimento.** Referência em meia velocidade: `--fps 15` (metade dos quadros, metade do tempo), depois acelere 2× no retarget.

## Comandos
```bash
node "$PAPAYOTRON_GEMX" enviar "arquivos/videos/chute.mp4" -o "modelos/mocap/chute.glb" --start 0.5 --duration 3.5
node "$PAPAYOTRON_GEMX" aguardar <id>     # se o enviar voltou "pendente": true
node "$PAPAYOTRON_GEMX" status            # fila (inclui o que o usuário mandou), servidor, VRAM
```
- `enviar` espera até ~9 min e devolve na última linha `{"ok":true,"saida":"…glb","fps":…,"parts":[{"frames":…,"inference_s":…}]}`.
- Se o vídeo tem mais de 120 quadros, o app reduz o fps (até 15). Abaixo disso, recusa: recorte com `--start/--duration`. Referência em meia velocidade: `--fps 15–20` e acelere 2× no retarget.
- Salve em `modelos/mocap/`: o usuário vê o esqueleto animado na aba Modelos.

## Erros
- `GEM-X não instalado`: avise o usuário (Ajustes › Mocap por vídeo).
- `Pouca VRAM livre`: algo pesado está aberto. Peça ao usuário para fechar; não mate processos dele.
- Inferência falhou: veja `gemx-server.log` e `jobs\<id>\inference.log` na pasta do GEM-X (`status` mostra a pasta).

## Carga
Enquanto roda, só espere: nada de jogo, Godot, Blender, build ou render ao mesmo tempo. Lotes de até 3 vídeos. Depois, faça o trabalho leve (conferir o GLB, retarget, ligar no jogo) antes do próximo lote.
