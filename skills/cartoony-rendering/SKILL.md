---
name: cartoony-rendering
description: Renderização cartoon / cel shading para jogos 3D em tempo real (Godot 4 e afins) com contraste de verdade - corte duro entre luz e sombra, sombra fria na cor da zona, rim, contorno, matcap de tinta, AO, luzes de acento, personagem sempre legível, interiores que não viram breu, materiais que não "brilham", relevo no cenário, fallback para PC fraco (OpenGL/Compatibility) e como medir tudo isso. Use sempre que o usuário pedir visual cartoon, cel shading, toon shader, "o jogo está plano", "sem contraste", "o personagem some/vira silhueta", "a parede está brilhando", iluminação estilizada, contorno (outline), ou rodar em PC fraco, mesmo sem citar a skill.
---

# Cartoony rendering

Destilado de um projeto real em Godot 4.5 (Forward+, shader toon próprio). As reclamações que guiaram as regras: o jogo "inteiro estava plano, mesmo cartoon precisa de contraste de luz e sombra"; depois, o herói sumia e uma parede "brilhava". As regras abaixo saíram de corrigir isso com medição. Complementa `assets-e-cenas-3d` (etapa 8, iluminação por rodadas) e `game-protocol`.

## Regras de ouro
1. **Cartoon é valor, não só cor.** Lado iluminado e lado em sombra precisam de razão de luminância de ~2,5–3:1 no cenário e ~2:1 no personagem. Meça (esfera de teste ao lado do herói, luma das metades); não julgue a olho.
2. **Um corte duro entre luz e sombra.** Sem banda do meio, sem rampa suave. Sombra **fria** na cor da zona, luz quente. O cenário e o personagem usam o mesmo corte (cenário numa rampa de 3 degraus e personagem em corte duro parecem dois jogos).
3. **O herói é achável em < 1 s em qualquer zona.** Personagem tem regras próprias: piso de sombra, rim também no lado da sombra, luz de preenchimento só dele. Personagem de roupa preta vista de costas é o pior caso: teste com ele.
4. **Nada do cenário mais claro que o chão sob o mesmo sol.** Material que passa disso parece emissivo ("a parede está brilhando"). Corrija cor no tint com boost perto de 1,0, nunca com boost alto.
5. **Interior escuro não é breu.** Sombra de cenário clara o bastante para ler a parede; poucas poças de luz fortes sobre base escura.
6. **Meça antes e depois, no mesmo enquadramento, e faça A/B com a mudança desligada** (flag de linha de comando) antes de culpar a luz por uma regressão.

## 1. Shader toon (luz)
- `light()`: `nd = dot(N, L)*0.5+0.5`; corte duro `smoothstep(0.485, 0.515, nd*ATTENUATION)` (a sombra projetada entra pelo ATTENUATION); `shade = mix(sombra, 1, q)`.
- Sombra do cenário = cor global da zona (`sx_scn_shadow`); sombra do personagem = cor da zona puxada **30% para o branco** (piso: sem isso, roupa escura vira preto puro).
- Especular duro só em metal (máscara por classe de material), só no lado iluminado.
- Rim na cor da zona: no cenário só no lado iluminado; no personagem **metade do rim também na sombra** (silhueta). No herói controlado, um rim de recorte mais forte.
- Luzes pontuais: queda suave nas bordas (`smoothstep(0, 0.35, ATTENUATION)`) para a poça ter borda dura mas não serrilhada.
- **Matcap de "tinta" por classe de material** (pano, metal, pele, osso, pena…) multiplicado sobre o albedo dá volume desenhado sem textura nova. Mapa de look por personagem (classe, emissivo, brilho).
- **Contorno** em passe próprio (casco invertido), cor por material e largura pela distância. O gancho de fade (dither) fica sozinho na própria linha do shader (um comentário na mesma linha virou código na cópia e quebrou a compilação).

## 2. Ambiente
- Ambiente por cor com energia **baixa** para o personagem (`AO` como "quanto de ambiente o elenco guarda") e mais alta para o cenário: dá para clarear o cenário sem achatar o elenco.
- SSAO em todas as zonas; sombras do sol em 4 cascatas com distância por zona; sombra só nas luzes de acento principais.
- Luzes de acento por zona num arquivo de dados (âncora, cor, energia, raio, sombra): quentes em fogo e lava, frias em painel e holograma. Poucas e fortes.
- Névoa em camadas, fundo mais claro e frio (separa planos). Nada de névoa volumétrica se a direção de arte proibir.
- **Luz de preenchimento só de personagens:** DirectionalLight presa à câmera, `light_cull_mask` numa camada só dos atores (as malhas deles ganham `layers |= 2`), vindo de cima e de lado em relação à câmera.

## 3. Materiais e texturas
- Cenário com textura do kit precisa que o toon **leia o normal map** (senão painéis viram chapas lisas a meia distância) e um contraste local.
- glTF: emissão que vem só do mapa chega com cor de emissão preta; trate o mapa com branco.
- Personagem de material metálico "preto" (cromado) precisa de tint e matcap claros para bater com a referência (era luma 8, ficou 92 contra 86 da arte).
- Cartões de atmosfera (`fx_*`, brilho de porta, feixe) com fade por distância (somem a < 2–5 m): a câmera dentro de um vira um bloco creme na tela. Atenção: se o material estiver em `material_override`, trocar o da superfície não tem efeito.

## 4. Iluminação por rodadas (alvo)
- Print do jogo → gerador de imagem como **referência de luz** → liste diferenças mensuráveis (temperatura de cada fonte, razão luz/sombra, focos, cor das paredes) → corrija → prancha antes | depois | alvo.
- Não ponha nome de franquia no prompt (veio personagem da franquia; descartado). O gerador tende a desenhar uma cena nova em vez de repintar: use como referência de luz, não de layout.

## 5. PC fraco (GPUs integradas antigas, ex.: Intel HD 4000)
- GPU sem Vulkan/D3D12 não abre o Forward+. Ligue `rendering/rendering_device/fallback_to_opengl3=true` e teste todo build com `--rendering-driver opengl3 --rendering-method gl_compatibility`.
- Preset Baixo (liga sozinho quando o renderizador não é Forward+, e também nas Opções): resolução interna 70%, sem MSAA/SSAO/SSIL/glow, sombra do sol ortogonal até ~45 m, luzes locais sem sombra, câmera até ~220 m, 60 fps. Guarde os valores originais em meta para voltar ao Alto sem reabrir o jogo.
- Atalho `.bat` que força o modo de compatibilidade para quem tem PC fraco.

## 6. Medições que valem como prova
Leia `references/medicoes.md` (razão de luz por esfera, luma do herói contra o fundo, luma de panorâmica por zona, detalhe a meia distância, FPS por zona, A/B por flag).
