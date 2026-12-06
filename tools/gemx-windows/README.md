# gem-x.cpp no Windows — mocap por vídeo para o Claude CLI

Transforma um vídeo de uma pessoa num **esqueleto 3D animado (GLB)**, rodando local na GPU (Vulkan).
Base: [localai-org/gem-x.cpp](https://github.com/localai-org/gem-x.cpp) (port em C++ do GEM-X da NVIDIA),
na versão `756f6b3`, com 4 patches pequenos de compatibilidade com Windows (pasta `patches/`).

## Instalar

1. Descompacte este zip em qualquer pasta.
2. PowerShell **normal** (não precisa de administrador):
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\install.ps1
   ```
   - Instala o MSYS2 pelo winget (se não tiver) e os pacotes: GCC, CMake, Ninja, Vulkan, Go, ffmpeg, Python.
   - Compila tudo em `%USERPROFILE%\ferramentas\gem-x`, baixa os modelos (~8,7 GB, conferidos por SHA-256)
     e coloca a pasta no PATH do usuário.
   - No fim, roda um teste rápido do ViTPose na GPU.
3. Abra um terminal **novo** (para o PATH valer).

Se o Vulkan der problema: `.\install.ps1 -Backend CPU` (funciona, mas fica bem mais lento).
Rodar o instalador de novo é seguro: ele pula o que já está pronto.

## Comandos

| Comando | O que faz |
| --- | --- |
| `gemx-mocap VIDEO [-o saida.glb]` | Envia o vídeo, espera e baixa o GLB. Sobe o servidor sozinho se ele estiver parado. |
| `gemx-server` | Só sobe o servidor (http://127.0.0.1:8098, com a interface web da demo). |
| `gemx-stop` | Para o servidor e os workers. |
| `gemx-benchmark` | Teste rápido do ViTPose no backend configurado. |

Opções do `gemx-mocap`:
- `--start S --duration D` — recorta o trecho (em segundos).
- `--fps N` — quadros por segundo amostrados (padrão: o do vídeo, no máximo 30).
- Limite do modelo: **120 quadros por parte** (4 s a 30 fps). Vídeos mais longos viram
  `saida_part01.glb`, `saida_part02.glb`... (`--max-parts`, padrão 8).
- `--keep-frames` mantém os JPGs extraídos (debug); `--no-start` não sobe o servidor.

Saída: o progresso vai para o stderr, e o resultado sai em **JSON numa linha no stdout**:
```json
{"ok": true, "fps": 30.0, "size": [812, 720], "parts": [{"glb": "C:/.../tennis.glb", "job": "…", "frames": 120, "start_s": 0.0, "duration_s": 4.0, "inference_s": 95.2}]}
```
Códigos de saída: `0` ok · `1` entrada/uso · `2` falha na inferência · `3` servidor indisponível.

## Uso pelo Claude CLI

Cole no `CLAUDE.md` do projeto (ou nas instruções globais):

```markdown
## Mocap por vídeo (gem-x)
- Para tirar animação de um vídeo de pessoa: `gemx-mocap "<video>" -o "<saida>.glb"` (Bash).
  Espere terminar (pode levar minutos); leia o JSON da última linha do stdout.
- Recorte o trecho útil com `--start/--duration`; mais de 120 quadros vira várias partes.
- Funciona com uma pessoa, corpo inteiro, câmera parada. Não serve para criaturas.
- O GLB tem o esqueleto SOMA (77 juntas) animado, sem malha, em metros e com Y para cima. Faça o retarget
  para o rig do personagem no espaço do mundo (os ossos do SOMA apontam no eixo X local) pela skill
  animacao-a-partir-de-video, seção 2A.
- Se der erro, veja `%USERPROFILE%\ferramentas\gem-x\gemx-server.log` e `jobs\<id>\inference.log`.
```

## O que esperar

- Uma pessoa, corpo inteiro no quadro, câmera parada ou quase. Ele acompanha a pessoa principal (a que mais aparece).
- No caminho offline (vídeo gravado), o GEM-X usa o clipe inteiro (contexto futuro), com correção de contato
  com o chão, aterramento e IK.
- RTX 3050 6 GB: os modelos são F32 (~4,3 GB na etapa do SAM3D Body), então a VRAM fica apertada. Se faltar
  memória, feche jogos e o navegador, ou instale com `-Backend CPU`.

## Licenças (importante para jogo comercial)

- Código: Apache-2.0 / MIT.
- Pesos do GEM-X/SOMA: **NVIDIA Open Model License**, que diz "Models are commercially usable".
- SAM 3D Body / DINOv3 (usados no vídeo gravado): **SAM License** e **DINOv3 License** da Meta, licenças
  gratuitas, sem royalties e sem cláusula de "só não comercial" (com regras de uso aceitável e de controle de exportação).
- Diferente do GVHMR/SMPL-X (só não comercial). Mesmo assim, antes de vender um jogo, leia
  `gem-x.cpp\LICENSES\`, `gem-x.cpp\sam3d.cpp\LICENSES\` e `gem-x.cpp\docs\LICENSING.md` (isto não é parecer jurídico).
