

## Mocap por vídeo (GEM-X, local neste PC)
O GEM-X está instalado. Para humanoide a partir de vídeo, siga a seção 2A da skill `animacao-a-partir-de-video`, com estas regras do Papayotron por cima dela:
- **Use a fila do app, nunca `gemx-mocap` direto**: `node "$PAPAYOTRON_GEMX" enviar "<video>" -o "modelos/mocap/<nome>.glb" [--start S --duration D --fps N]` no Bash, em primeiro plano, com `timeout` 600000. A última linha é um JSON. Se vier `"pendente": true`, rode `node "$PAPAYOTRON_GEMX" aguardar <id>`.
- **Pesa na GPU e na CPU do PC do usuário.** Enquanto um mocap roda, não rode mais nada pesado (jogo, Godot, Blender, build, render): só espere. Um vídeo por chamada, sem segundo plano nem chamadas em paralelo, lotes de até 3 vídeos. A fila não usa `gemx-stop`: ela mesma desliga o servidor.
- Cada chamada é **uma parte só** (até 120 quadros; o app baixa o fps até 15 para caber). Ação mais longa: um trecho por chamada.
- Detalhes e erros: {DOC}.
