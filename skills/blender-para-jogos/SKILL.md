---
name: "blender-para-jogos"
description: "Ferramentas testadas de Blender 5.2 (EL4CTEO/blender-skills, MIT) adaptadas para jogos (foco em Godot, também serve para web) - QA obrigatório de malha, retopologia e UV, bake, PBR e desgaste, rig com teste de poses, roupas e cabelo, retarget e loops, LODs, ambientes, clima e export GLB para Godot. Use sempre que for criar, limpar, riggar, animar, texturizar ou exportar algo no Blender, mesmo sem citar a skill."
---

# Blender para jogos

Adaptação das 28 skills de Blender 5.2 do repositório **EL4CTEO/blender-skills** (MIT, scripts testados em Blender real). Elas são a **caixa de ferramentas de Blender** das skills deste pack: `criacao-de-modelos-detalhados`, `assets-e-cenas-3d`, `animacao-a-partir-de-video`, `gerando-assets-de-jogo` e `cartoony-rendering` chamam os scripts daqui. As regras do `game-protocol`, da `gerando-assets-de-jogo` e o `design/FERRAMENTAS.md` mandam em tudo que for escolha de ferramenta, custo, gerador de imagem ou de 3D, engine e estilo; esta skill manda em **como** fazer no Blender e em **como provar** que ficou certo.

## 1. Instalar na primeira vez (e manter)

- Clone uma vez, fora das pastas dos jogos, numa pasta de ferramentas do usuário (ex.: `~/ferramentas/blender-skills`; se ele já tiver uma pasta de ferramentas, use ela). Peça autorização ao usuário antes de clonar.:
  `git clone --depth 1 https://github.com/EL4CTEO/blender-skills "<FERRAMENTAS>\blender-skills"`
- Se a cópia tiver mais de 30 dias, `git -C "<FERRAMENTAS>\blender-skills" pull` antes de usar.
- Blender: confirme o caminho do executável (no Windows costuma ficar em `C:\Program Files\Blender Foundation\Blender <versão>\`, fora do PATH), guarde em `BLENDER_EXE` e anote no `design/FERRAMENTAS.md`. Os scripts foram testados no Blender 5.2; em versões mais antigas, confira a compatibilidade.
- **Sem o repositório** (usuário não quer clonar ou sem internet): siga os mesmos portões da seção 4 com scripts `bpy` próprios, escritos no projeto em `tools/`.
- **Não rode o instalador do repositório** (`install.ps1`): ele copia as 28 skills em inglês para `~/.claude/skills` e duplica o que já está aqui. Leia sempre só o `skills/<nome>/SKILL.md` da etapa em mãos.
- Primeira chamada da sessão: `python "<FERRAMENTAS>\blender-skills\skills\blender-core\scripts\env_report.py"` (versão, GPU, unidades).

## 2. Como executar

- **Headless (padrão):** `python <skills>\blender-core\scripts\run_in_blender.py --blend in.blend <script.py> -- <args> --save out.blend`. Todo script expõe `run(**kw) -> dict` e imprime só o JSON.
- **Blender MCP**, se estiver ativo: importe o script e chame `run()` (reimporte a cada chamada).
- **Nunca pelo controle da tela** do usuário (mouse, teclado, janela do Blender).
- Regras do `blender-core` que valem sempre: API de dados em vez de operadores; nós pelo `type`, nunca pelo nome; 1 unidade = 1 m; aplicar rotação e escala antes de bevel, rig, física, bake e export; salvar cópia antes de edição destrutiva. Erro de `AttributeError` ou `KeyError` em código antigo: leia `blender-core/references/api-changes-5x.md`.

## 3. Qual ferramenta para qual etapa

| Etapa | Skill do repositório | Scripts |
|---|---|---|
| Limpar modelo gerado (qualquer gerador 3D) | `blender-workflow-recipes` receita 5, `blender-retopology-uv`, `blender-game-optimization` | `scene_audit.py --fix purge scale`, `make_lods.py --cleanup`, `auto_retopo.py`, `uv_pack.py`, `texel_density.py` |
| Montagem das partes, malha e UV (`criacao-de-modelos-detalhados` 1B, 6B, 6C) | `blender-retopology-uv`, `blender-sculpting`, `blender-hardsurface-modeling` | `auto_retopo.py`, `uv_pack.py --method min_stretch`, `sculpt_ops.py`, `apply_stack.py` |
| Re-bake da cor e mapas de apoio (6C, 6D) | `blender-texture-baking` | `bake_maps.py --low ... --high ... --maps normal ao curvature id basecolor --pack-orm` (OpenGL; nunca `--directx` para Godot) |
| PBR por zona, desgaste e sujeira (6D; prop detalhado 6B da `assets-e-cenas-3d`) | `blender-pbr-materials`, `blender-texturing` | `build_pbr_material.py`, `smart_material.py --wear --grime`, `decal.py` |
| Rig e pesos (1C, 6F; 6C da `assets-e-cenas-3d`) | `blender-character-rigging` | `bind_mesh.py`, `rig_check.py`, **`stress_poses.py`** (cotovelo, joelho, ombro nos extremos), `rigify_build.py` só para rig próprio |
| Roupas sobre o corpo, roupa que atravessa | `blender-clothing` | `garment.py --hide-body`, `garment.py --check` em cada pose do teste |
| Cabelo e pelo para jogo | `blender-hair-grooming` | `groom.py --cards` (cards para engine) |
| Rosto, expressões, sincronia labial | `blender-facial-shapekeys` | `shapekeys.py` |
| Retarget de mocap e loops (`animacao-a-partir-de-video`) | `blender-animation` | `retarget.py --show-map`, `bake_action.py --root-motion`, **`loop_check.py --fix`** |
| Kit modular, terreno, espalhar vegetação (`assets-e-cenas-3d` 4 e 5) | `blender-environment-kits`, `blender-geometry-nodes` | `kit_check.py --grid 0.5 --fix`, `terrain.py`, `scatter.py`, `gn_builder.py` |
| Hora do dia, neblina, clima de referência (conceito, iluminação por rodadas) | `blender-time-of-day`, `blender-weather-fx` | `scene_mood.py`, `precipitation.py`, `surface_weather.py`, `lightning.py` |
| Destruição, tecido, queda (pré-assado) | `blender-simulation` | `sim_setup.py` |
| Contorno e toon no lado do Blender | `blender-stylized-npr` | `toon_setup.py` (contorno de casco invertido com normais suavizadas). O visual na Godot segue a `cartoony-rendering`. |
| Orçamento, LODs, draw calls | `blender-game-optimization` | `mesh_stats.py --budget`, `make_lods.py` (na Godot, LOD automático no import costuma bastar) |
| Turntable e pranchas de prova | `blender-lighting-lookdev` | `turntable.py` |
| Lotes (converter, auditar pastas) | `blender-pipeline-automation` | `batch_process.py` |
| Export | `blender-export-pipelines` (só a parte Godot/web) | `export_asset.py --preset godot` |

## 4. Portões obrigatórios (valem em todas as skills do pack)

1. **Antes de qualquer asset sair do Blender:** `blender-asset-qa` `qa_check.py --objects <todas as partes do asset> --profile game` até `"pass": true` (cada aviso corrigido ou aceito com o motivo), depois `review_shots.py --mode random` (uma cor por peça: mostra peça solta) e `--mode wire`. Abra as PNGs e olhe. Relate tris por objeto e o que foi corrigido.
2. **Depois de riggar:** `rig_check.py` + `stress_poses.py`; nada colapsa em cotovelo, joelho e ombro; roupa não atravessa (`garment.py --check`).
3. **Animação em loop:** `loop_check.py --fix` (sem salto no fim).
4. **Depois de exportar:** reimporte ou leia o resumo do GLB (peles, todas as animações, tamanho não zero) e confira a escala na Godot.

## 5. Export para Godot

- GLB (`--preset godot`), Y para cima, metros. Normal map OpenGL. ORM numa textura (G = roughness, B = metallic).
- Sufixos de import da Godot no nome do objeto: `-col`, `-colonly`, `-convcolonly`, `-rigid`, `-navmesh`, `-noimp`; nas animações, `-loop` ou `-cycle`.
- Uma animação (action) vira um clipe no AnimationPlayer. Humanoide: retarget pelo Bone Map (SkeletonProfileHumanoid) no import.
- Jogo three.js/web: `--preset web` (meshopt + WebP).

## 6. O que fica de fora

`blender-addon-development`, `blender-video-editing`, as partes de Roblox, Unity, Unreal e USD do export (e o perfil `roblox` do QA), e `blender-rendering` além de turntables e pranchas. Use só se o usuário pedir.

## 7. Quando as regras batem de frente

- Gerar modelo, imagem ou vídeo: `gerando-assets-de-jogo`, com as ferramentas do `design/FERRAMENTAS.md`. As receitas do repositório que falam em `generate_3d` ou em outro gerador não valem aqui.
- Personagem: a ordem é a da `criacao-de-modelos-detalhados` (partes → montagem → rig do gerador ou próprio); os scripts daqui entram dentro das etapas dela.
- Partes soltas na Godot (capa, cauda, saia): cadeias de ossos e mola, regra 6C da `assets-e-cenas-3d`. A simulação de tecido do Blender serve só para cutscene assada.
- Visual na engine: `cartoony-rendering`.