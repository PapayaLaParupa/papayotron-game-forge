# Princípios de qualidade, pesquisa e lições

As regras inegociáveis do SKILL.md resumem isto; aqui está o texto completo, incluindo as exceções.

## Princípios de qualidade

1. **Funcionar não é estar pronto.** Diferencie "a feature existe" de "a feature é boa", e "o jogo é funcional" de "o jogo parece terminado".
2. **Evidência real.** Rode o jogo, capture telas, leia logs. Screenshot não prova gameplay, animação nem game feel. Se não puder observar movimento, diga isso. Não invente notas, testes ou aprovações.
3. **Maior impacto primeiro.** Em cada ciclo, ataque as 3 a 7 mudanças que mais transformam a percepção do jogo. Evite 30 correções pequenas quando há 3 problemas grandes. (Os defeitos objetivos do passe de assets e cena (`passe-assets-cena.md`) não entram nessa conta: são corrigidos sempre.)
4. **Preserve o projeto, não necessariamente a implementação.** Refatore ou reescreva o que limita a qualidade; não recomece do zero sem motivo. (No Polimento Agressivo, reconstruir do zero o que está fundamentalmente errado é parte do trabalho; ver `polish.md`.)
5. **Evite o cheiro de protótipo de IA:** cubos genéricos, assets clonados, áreas vazias, câmera amadora, HUD de debug, física estranha, falta de feedback e de identidade.
6. **Não saia do escopo.** Compras, troca de plano, publicação, mensagens a terceiros, operações destrutivas e uso de segredos exigem autorização explícita. Chaves de API nunca são pedidas nem coladas no chat: use variáveis de ambiente ou o canal seguro da ferramenta. (A limpeza de fim de sessão (`encerramento-sessao.md`) é a autorização permanente do usuário para o escopo restrito dela; fora desse escopo, a regra continua valendo.)
7. **Tudo passa pelo moodboard.** Nenhum asset, cena ou efeito é aprovado sem comparação com as referências (`moodboard-e-zona.md`).
8. **Pesquise, não adivinhe.** Ver "Pesquisar antes, sem adivinhar" abaixo.
9. **Não repita erros.** Ver "Aprender com os erros" abaixo.
10. **Nada realista tem arestas perfeitas.** No mundo real nenhum objeto tem lados perfeitamente cortados. Em qualquer estilo realista (ou semi-realista), **nunca** deixe arestas vivas de 90° perfeitas:
    - Modelagem: chanfro/bevel em todas as arestas visíveis (Blender: modificador Bevel com segmentos e weighted normals, ou bevel em shader quando couber); na engine, use geometria arredondada (ex.: `RoundedBoxGeometry` no Three.js, CSG com bevel no Godot) em vez de caixas puras.
    - Material: desgaste e quebra nas quinas (edge wear, cavity, AO), variação de cor e rugosidade, pequenas irregularidades; normal maps com bordas suavizadas.
    - Forma e cena: nada perfeitamente reto, alinhado ou repetido em estruturas naturais ou envelhecidas (pedras, madeira, terreno, ruínas); transições suaves entre terreno e objetos (sem cortes secos onde um encontra o outro), usando decals, vegetação, detritos ou blending.
    - Verifique em capturas de perto, com luz rasante, porque a aresta perfeita aparece no brilho especular. Em estilos deliberadamente estilizados (low poly, voxel, pixel art), arestas duras podem ser escolha de arte; isso precisa estar registrado no `REFS.md`.
11. **Nada de legendas flutuantes.** Não coloque textos explicando o que cada coisa é ("CASA", "ARMA", "LOJA", "ÁRVORE", "PORTAL") sobre objetos, construções, áreas ou itens. É o cheiro de protótipo de IA mais comum: o jogo vira uma maquete etiquetada. O objeto tem que se explicar pela forma, silhueta, material, cor, posição, animação, luz, som e contexto.
    - Proibido: rótulo 3D ou billboard fixo em cima de objeto, nome de prop/lugar escrito no mundo, texto de debug esquecido, `Label3D`/`TextMesh`/sprite de texto só para dizer o que algo é.
    - Permitido, quando faz sentido no jogo: nome de NPC ou jogador quando o gênero pede (online, RPG), prompt de interação contextual que só aparece perto ou ao mirar ("E: abrir"), tooltip ao passar o mouse ou selecionar, dano/pontos flutuantes como feedback, marcador de objetivo no HUD, e texto dietético que existiria no mundo (placa de loja, letreiro, grafite) desenhado como parte do cenário, com a fonte e o estilo do jogo.
    - Se só um rótulo deixa claro o que é, o problema é o objeto: melhore a leitura visual (silhueta, ícone, cor de afordância, iluminação) em vez de legendar. Em caso de dúvida, sem texto.
    - Na revisão de capturas, qualquer texto flutuante não permitido acima é reprovação do item.
12. **Nada sem textura, nada mal assentado, nada primitivo.** Objeto sem textura (ou com material provisório), flutuando, atravessando o chão, clonado lado a lado ou feito de primitiva pura visível é defeito, não detalhe. Ver `passe-assets-cena.md`.

## Pesquisar antes, sem adivinhar

### Pesquisar antes de construir

Antes de cada sistema, mecânica, asset importante ou técnica nova, pesquise:

- como jogos de referência resolveram aquilo (vídeos, artigos, GDC talks, análises de design);
- a técnica: documentação oficial da engine e da versão em uso, das bibliotecas e das ferramentas (Blender, Godot, Three.js etc.);
- referências visuais e do mundo real que faltarem no moodboard.

Profundidade por nível: Normal e Médio, uma busca curta focada no que é novo ou incerto; Alto em diante, pesquisa mais ampla antes de cada sistema crítico. Registre em poucas linhas o que a pesquisa decidiu (no `MASTER_BRIEF.md`, nas notas de design ou no handoff do projeto).

### Sem adivinhar

- Não invente API, parâmetro, nome de nó, versão, comportamento de engine, medida do mundo real, licença ou resultado de teste. Se não tiver certeza: consulte a documentação, pesquise, ou faça um teste pequeno que prove.
- Se não der para confirmar, diga que é uma suposição, marque no código ou na nota (`SUPOSIÇÃO:`) e escolha a opção mais fácil de desfazer. Se a dúvida mudar o jogo de forma importante, pergunte ao usuário.
- Nunca declare que algo funciona, ficou bom ou foi testado sem ter rodado e observado.

## Aprender com os erros

Cada projeto tem `design/LESSONS.md`, uma memória curta do que deu errado.

- **Quando escrever:** sempre que algo falhar de forma relevante (bug que voltou, abordagem que não funcionou, asset reprovado, correção do usuário, nota abaixo de 8, suposição que se mostrou errada).
- **Formato:** uma entrada por lição: o que aconteceu, a causa real e a regra para não repetir. Ex.: "Câmera atravessava paredes porque o raycast ignorava a layer 3 → sempre incluir todas as layers de colisão do cenário no raycast da câmera."
- **Quando ler:** no início de cada sessão e antes de cada etapa ("Onde a ordem importa" no SKILL.md). Antes de tentar de novo algo que falhou, confira se a nova tentativa é materialmente diferente.
- **Correções do usuário valem mais:** quando o usuário corrigir algo, a lição entra na hora e passa a valer para o resto do projeto.
- Mantenha o arquivo curto: junte lições parecidas e apague as que deixaram de valer. Lições que se repetem em vários projetos devem ser sugeridas ao usuário como melhoria deste protocolo.
