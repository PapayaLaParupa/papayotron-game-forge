# Visualizador de modelos 3D (app à parte, obrigatório em jogo 3D)

Além do jogo, crie um **aplicativo simples só para ver os modelos 3D com as animações prontas**. Ele é separado do jogo (outro projeto ou outra cena principal, com build próprio), para o usuário abrir rápido e conferir assets sem jogar.

- **Lista de modelos** lida do mesmo índice de assets do jogo (personagens, criaturas, props, armas), com miniatura e busca. Asset novo entra sozinho, sem mexer no código do visualizador.
- **Lista de animações** do modelo escolhido: tocar, pausar, avançar quadro a quadro, velocidade (0,25× a 2×), loop ligado/desligado, nome e duração do clipe.
- **Câmera orbital** (girar, zoom, enquadrar), chão com grade em metros e uma silhueta de referência de 1,8 m para conferir a escala.
- **Luz neutra** e alternância para a luz do jogo; botões de wireframe, esqueleto (ossos) e física das partes soltas (cauda, capa, fitas) ligada ou desligada.
- Mostrar dados úteis: polígonos, materiais, tamanho das texturas e número de ossos.
- Mesmo pipeline de import do jogo (o que aparece no visualizador é o que vai aparecer no jogo).
- **Prova:** captura headless de cada modelo novo em 3 ângulos e uma prancha de quadros de cada animação nova, gerada pelo próprio visualizador; vão para os prints de evolução da etapa. O visualizador pode servir de base para essas provas nas skills `criacao-de-modelos-detalhados` e `animacao-a-partir-de-video`.
- Interface simples, no mesmo visual do editor. Não inclua o visualizador no build exportado do jogo.
