# Modelos 3D e materiais

## Seleção de técnica
- Objeto herói, criatura, veículo, escultura ou móvel complexo: concept isolado e consistente, image-to-3D autorizado ou modelagem autoral, curadoria, redução e bake. A função e a silhueta vêm antes do orçamento de triângulos.
- Arquitetura, escadas, portas, telhado, pavimento, modularidade: Blender/código com medidas cotadas, peças de encaixe e espessura/vãos verdadeiros. A estrutura precisa funcionar; caixa lisa com textura não é cenário acabado.
- Adereço repetível e longe: kit existente/licenciado, variações, instancing/LOD, custo adequado. Textura de grande área: PBR fotográfico ou estilizado coerente, escala física, tiling/trim/atlas e máscara. Nada de impor realismo se a direção é cartoon.

## Concept → malha → revisão → produto
Descreva função, era/estilo, dimensões, silhueta, material de cada parte e desgaste. Peça objeto inteiro isolado, fundo neutro, luz plana, projeção quase ortográfica, margem, sem sombra de chão ou texto. Multiview: frente, lateral e traseira DO MESMO objeto, altura e proporção iguais, orientação e sentido explícitos. Imagens diferentes em lote são assets independentes, não multiview.
Amostra: "Single isolated [object], whole in frame, neutral backdrop, diffuse studio light; [era, metric dimensions, silhouette, construction and material distinction, wear causes]. Exact front view; same object rotated 90/180 degrees for side/back. No background, labels or ground shadows." Adaptar ao jogo.

Inspecione quatro vistas (3/4 frente, lateral, 3/4 traseira, base), wireframe/UV quando relevante e leitura na câmera do jogo. Procurar cavidades fechadas, rodas/raios ou junturas fundidas, membros duplicados, textura esticada, frente invertida, dedos/pivôs ruins. Se reprovado, segunda tentativa dirigida ou modelar a parte à mão; não promover o defeito só porque o GLB abre. Para personagens conferir rig, pesos, pose neutra e clipes com raiz; testar contato de mãos/pés e arma/acessório no motor.

Ajustar unidades, pivô de chão/eixo de movimento, orientação, nomes, escala; separar partes móveis, vãos, colisores convexos ou segmentados, não bloquear vazio funcional. Reduzir por regiões e refazer UV/bake PBR se necessário. Preservar detalhes/silhueta em LOD e comparar original/reduzido lado a lado antes de publicar. Testar GLB efetivamente importado, dimensões, colisor, pivô, materiais e interação; hashes e origem atestam qual arquivo foi testado. LOD deve efetivamente existir no motor, não só no export.

## Arquitetura que parece construída
- Macro: proporção de época, parede com espessura, fundação, beiral, aberturas, níveis e escala. Detalhe que altera a silhueta ou sombra precisa de forma.
- Meso: caixilho recuado, vergas e peitoris, batentes, telha física, trinca em quina, viga, canaleta, nervura, flange, parafusos e junta; perfil varrido, chanfros, malha modular e variação controlada. Pedra por pedra ou detalhe real quando próximo; simplificação longe.
- Micro: grão e poros com normal/roughness, microdisplacement apenas quando necessário. Não transformar todos os objetos em ruído uniforme ou adicionar polígonos para corrigir design.
- Material responde à forma: madeira com veio por tábua; aço com ferrugem em base, solda e raspagem; reboco danificado nas quinas e umidade perto do piso; telha com canal/capa, beiral irregular, barro fosco e brilho localizado. Máscara de vértice ou UV2 (declare canais) guarda dano/umidade/AO e rebote. Causas físicas dão realismo.

## PBR e textura
1. Fonte/gerador autorizado: textura ortogonal sem sombras macro baked, escala física, estilo do jogo. Prefira fonte PBR CC0 quando apropriada; mapas derivados do albedo são heurísticas, inspecione.
2. Albedo sRGB, normal na convenção do motor (Godot OpenGL Y+ no caso), ORM linear (R=AO G=roughness B=metallic) ou equivalente, height opcional. Tinta/ferrugem são dielétricos; metal exposto é metálico. Não pintar reflexo no albedo.
3. UV em metros/texel density coerente, direção do veio/escorrido, repetições. Corrigir emenda e verificar 2x2/4x4; barrado pode repetir só no eixo horizontal; mapas na mesma UV. Luz rasante e distância real revelam stretch, emenda, reflexo e normal invertida.
4. Máscaras causais: sujeira no rodapé, trilha gasta, água em depressões, escorrido abaixo de peitoril, desgaste em contato/manuseio. Não camuflagem de noise global. Variação e paleta coerentes com época/zona.
5. 1K-2K funcionaram em diversos exemplos, mas escolher conforme ocupação em pixels, VRAM, mip e reutilização. Material comum aprovado recebe variante local se necessário; alterar material global afeta outras peças.

## Diagnosticar e reprovar
- Brinquedo: revisar proporção, função, silhueta, espessura e materiais; trocar macroforma genérica por malha específica/curada, não mais noise.
- Papel estampado/cartoon: testar eixo de UV, texel density, roughness/normal, natureza do material. Madeira não deve ler como metal.
- Látex: roughness baixa + placa lisa; ondulação física, brilho quebrado e variação de material podem resolver.
- Forma legítima, jogo errado: reimportar, verificar pivot/colisão/vazio, testar sob luz real. Guardar o original anterior até provar substituição.


## Três escalas de matéria
Separe poro e fenda (detalhe fotografado), cada peça (lasca, tom, junta) e o pano inteiro (escorrido, idade, umidade). Verifique o material de perto e em miniatura, sob a mesma luz de um personagem, em recortes idênticos. Tirar o brilho de uma superfície "encerada" não devolve um grão que a foto, o normal ou o mip já apagaram. Em orgânicos, aprove referência e topologia crua antes do rig. Em estruturas em encosta, teste o apoio nas bordas e no perfil, não só no centro.
