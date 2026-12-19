# Papayotron

Uma janela para criar jogos com o **Claude Code**. O Papayotron roda o próprio `claude` instalado no seu PC (mesmo login, mesmas skills, mesmos MCPs) e organiza o projeto em abas: chat, kanban, Intel, Lorebook, galeria de prints, assets, histórico e arquivos. Vem com um kit de skills de criação de jogos e um protocolo de qualidade por rodadas.

## O que ele faz

- **Rodadas com modo e nível.** Complexidade (jogo novo), Polimento ou Expansão, do Normal ao Studio, com orçamento em % do uso semanal. O app mede o uso e pede o fechamento antes de estourar.
- **Maratona.** Várias rodadas em sequência, com limites e horários de pausa.
- **Modelos por papel.** Em Ajustes › Modelos você escolhe, para cada modo e nível, quem orquestra, dirige, executa e revisa, em Claude, Antigravity (Gemini), ChatGPT (Codex) ou OpenCode. Papel em "Padrão do nível" segue o protocolo.
- **Suas ferramentas.** Na primeira abertura o app pergunta quais ferramentas você tem (Sogni, Meshy, Tripo, NovelAI, OpenRouter, Blender, Godot…) e passa a lista para a IA em todos os projetos. Dá para cadastrar ferramentas próprias com link e instruções.
- **Orçamento por ferramenta, por projeto.** Na aba Ajustes do projeto: "5 USD", "200 créditos", do seu jeito. A IA confere antes de cada geração paga, para no limite e anota os gastos.
- **Kanban e crítico visual.** Você e a IA trabalham no mesmo quadro. Um segundo modelo pode olhar os prints e abrir cartões de correção.
- **Histórico.** Fotos do projeto a cada rodada e resposta, com diff e restauração (git separado, sem mexer no seu repositório).
- **Mídia e Personagem.** Geração de imagens (Sogni, NovelAI, Gemini), imagem → 3D (Sogni, Meshy, Tripo), visualizador 3D e mocap por vídeo (GEM-X, opcional).

## Requisitos

- Windows 10 ou 11 (64 bits).
- [Claude Code](https://claude.com/claude-code) instalado e logado (`claude` no terminal). O app usa a sua conta e o seu plano.
- [Node.js](https://nodejs.org) 18 ou mais novo (as pontes com Sogni, NovelAI, Gemini e os outros agentes rodam em Node).
- Opcionais: [Git](https://git-scm.com) (para a aba Histórico), Godot 4, Blender, ffmpeg, Python 3, Antigravity CLI, Codex CLI, OpenCode, e contas nos serviços que você quiser usar.

## Instalar

1. Baixe o `Papayotron_x.y.z_x64-setup.exe` na página **Releases** deste repositório.
2. Rode o instalador. O Windows pode mostrar "O Windows protegeu o computador" porque o app não é assinado: clique em **Mais informações › Executar assim mesmo**.
3. Abra o Papayotron. Na primeira vez ele:
   - mostra a lista de ferramentas para você marcar as que tem;
   - instala as skills do kit em `%USERPROFILE%\.claude\skills\` (veja abaixo);
   - cria `Documentos\Papayotron\Projetos` e `Documentos\Papayotron\Midia` (dá para mudar em Ajustes).

### Skills do kit

As skills ficam em [`skills/`](skills) e vão embutidas no app. Ao abrir, o Papayotron:

- instala cada skill que você ainda **não** tem, com um arquivo `.papayotron-kit` dentro para saber que foi ele;
- **nunca mexe** numa skill com o mesmo nome que já seja sua (pasta sem esse arquivo, ou sincronizada com o claude.ai);
- gera a `game-protocol-papayotron`, o mesmo game-protocol com uma seção para o app (ferramentas, orçamento e modelos vêm do app).

Para o app parar de atualizar uma skill do kit, apague o `.papayotron-kit` de dentro dela. O status aparece em Ajustes › Modelos.

| Skill | Para que serve |
|---|---|
| `game-protocol` | Protocolo de qualidade: checklist por rodada, níveis, moodboard, avaliação com evidência, prints de evolução. |
| `criar-jogo` | Atalho para criar um jogo, com editor de mapas (F1), relato de bugs com print (F2) e visualizador 3D. |
| `desenvolvedor-de-ideias-de-jogo` | Entrevista e monta um prompt completo do jogo. |
| `gerando-assets-de-jogo` | Escolhe como e com qual IA gerar cada asset, respeitando o orçamento. |
| `assets-e-cenas-3d` | Cenários e cidades 3D: conceito, kit modular, props em lote, luz, VFX. |
| `criacao-de-modelos-detalhados` | Personagem ou criatura 3D gerado em partes e montado no Blender. |
| `animacao-a-partir-de-video` | Animação 3D a partir de vídeo de referência. |
| `blender-para-jogos` | QA de malha, UV, bake, PBR, rig e export no Blender. |
| `sprites-2d-de-video` | Sprites 2D animados e VFX em flipbook a partir de vídeo. |
| `cartoony-rendering` | Visual cartoon/cel shading com contraste de verdade. |
| `revisoes-de-estudio` | Balanceamento, escopo, playtest, localização e publicação. |
| `brief-de-rodada` | Como dirigir uma rodada para ela fechar: brief com tese, rastreio de cada pedido, números com fonte, objeção e revisão contra o gabarito. É a skill padrão da Estrutura da rodada. |
| `openrouter`, `novelai` | Chamar essas APIs (opcionais). |

## Chaves de API

Nenhuma chave vem com o app e nenhuma é enviada a lugar nenhum além do próprio serviço.

- **NovelAI** e **Sogni**: cole em Ajustes. Ficam no `settings.json` do app, no seu PC (`%APPDATA%\Papayotron`).
- **OpenRouter, Meshy, ElevenLabs** e outras: variáveis de ambiente do Windows (`OPENROUTER_API_KEY`, `MESHY_API_KEY`, `ELEVENLABS_API_KEY`).
- Nunca cole chaves no chat.

## Compilar a partir do código

Precisa de Node.js 18+, [Rust](https://rustup.rs) (stable) e o WebView2 (já vem no Windows 11).

```powershell
npm ci
npx tauri build
```

O instalador sai em `src-tauri\target\release\bundle\nsis\`. Para desenvolver com recarga automática: `npx tauri dev`.

Testes: `cargo test --release` dentro de `src-tauri` e `node --test tests` na raiz.

Para testar como num PC novo sem mexer no seu perfil, defina `PAPAYOTRON_HOME` para uma pasta vazia (o app instala as skills e cria as pastas padrão lá) e `APPDATA` para outra pasta vazia antes de abrir o app.

## Onde fica cada coisa

| Pasta | O que tem |
|---|---|
| `src/` | Interface (JavaScript puro, three.js, marked). |
| `src-tauri/` | Núcleo em Rust (Tauri 2): sessões do Claude, arquivos, histórico, instalação das skills. |
| `sidecar/` | Pontes em Node: Sogni, NovelAI, Gemini (Antigravity), agentes de outras CLIs, geração 3D, fila do mocap. |
| `docs/` | Contrato que vai para a IA, versão do game-protocol para o app, instruções de importação. |
| `skills/` | O kit de skills que o app instala. |
| `tools/gemx-windows/` | Instalador opcional do mocap por vídeo (GEM-X) no Windows. |

## Créditos e licenças

- Código do Papayotron: [MIT](LICENSE).
- Partes das skills adaptam material MIT de [EL4CTEO/blender-skills](https://github.com/EL4CTEO/blender-skills), [0x0funky/agent-sprite-forge](https://github.com/0x0funky/agent-sprite-forge) e [Donchitos/Claude-Code-Game-Studios](https://github.com/Donchitos/Claude-Code-Game-Studios).
- O mocap opcional usa [localai-org/gem-x.cpp](https://github.com/localai-org/gem-x.cpp) (Apache-2.0). Os pesos dos modelos têm licenças próprias (NVIDIA Open Model License, SAM e DINOv3 da Meta): leia antes de usar em jogo comercial. O GVHMR citado na skill de animação é só para uso não comercial.
- Os serviços citados (Sogni, Meshy, Tripo, NovelAI, OpenRouter, ElevenLabs, Suno, Google, OpenAI, Anthropic) são marcas dos seus donos; o Papayotron não tem ligação com eles.
