---
name: vfx-a-partir-de-video
description: "Produza e revise efeitos visuais de jogo com vídeo, GIF ou quadros gerados por IA. Use ao planejar ou implementar VFX 2D, 2.5D ou 3D, partículas, ataques, rastros, impactos, avisos, dissoluções, magia, fogo, fumaça e efeitos ambientais no Papayotron."
---

# VFX a partir de vídeo, GIF e quadros gerados

## Decisão antes de programar

A arte gerada deve definir a aparência e a evolução visual principal de cada efeito. Use código para recortar, registrar, empacotar, reproduzir e integrar essa arte. Shaders, partículas, física, luz, deformação, geometria de suporte e rastros auxiliares podem reforçá-la. Um print de referência, uma textura genérica ou uma imagem gerada que a cena não usa são insuficientes.

- **Direção e orquestração.** No brief, liste por efeito o evento, a função para o jogador, o estilo, a superfície, o plano de geração, o tempo de tela, quem produz, quem integra e quem verifica. Reserve orçamento antes do lote. Inclua o caminho deste SKILL.md e as regras de origem e aprovação nas tarefas enviadas pela ponte. Preserve os papéis da rodada.
- **Execução.** Consulte as ferramentas habilitadas, limites e preferências da rodada. Aproveite material gerado já disponível se for específico para o efeito e tiver origem verificável. Confirme recursos reais do gerador e custo com um piloto. Respeite permissões de envio e geração. Não presuma assinatura, API, crédito gratuito ou suporte a dois quadros.
- **Se faltar material, ferramenta ou verba**, tente outra rota autorizada. Se nenhuma atender, registre PENDENTE, indique o que falta e continue as demais tarefas. Só use um substituto procedural com autorização explícita do usuário para aquele escopo. Identifique-o como PLACEHOLDER, salvo se o usuário aprovar a exceção como final. Uma instrução interna do executor ou orquestrador não concede essa autorização.

## Escolha a rota

1. **Vídeo isolado.** Prefira para transformações, explosões, impactos, projéteis e efeitos complexos. Para ataques especiais, comece com um vídeo de referência do golpe a partir de um print do jogo na pose, câmera e luz corretas, conforme o protocolo. Se precisar de vídeo externo, entregue print e prompt e marque essa dependência. Anote a origem, a direção, o pico em relação ao contato e a dissipação. Extraia os quadros aproveitáveis se o efeito for separável ou gere o efeito isolado. A referência do golpe orienta a produção, mas sozinha não conclui a entrega.
2. **GIF animado ou sequência.** Confirme que há quadros visivelmente diferentes. Reconstrua os quadros completos respeitando duração, transparência e descarte de cada quadro. Se veio só uma imagem, peça uma sequência coerente ou uma grade. Prefira PNG RGBA para preservar bordas suaves quando disponíveis.
3. **Arte gerada em camadas.** Para um efeito simples, peça ao gerador os estados ou elementos específicos necessários. Para um selo estático, uma imagem pode bastar. Para uma explosão, a expansão, a quebra e a dissipação precisam estar desenhadas nos quadros ou estados. Um emissor que espalha a mesma textura de fogo para representar cinzas, gelo e magia não atende.

## Dirija o movimento

- Use assets autorizados do jogo para orientar traço, textura, contraste e nível de detalhe. Preserve as restrições do moodboard. Verifique se a referência não introduziu um material errado, como pedra no lugar de cinza.
- Desenhe com IA os dois estados de um efeito único. Em uma dissipação, comece no estouro e termine quase vazio. Peça que os fragmentos encolham até sumir dentro do quadro. Quando precisar de preparação, inclua um estado anterior ao pico. Para loop, garanta continuidade de forma, direção e velocidade na emenda.
- Se o modelo aceitar início e fim, forneça ambos. Se aceitar só o início, use o fim como alvo de seleção ou gere os intermediários com a IA de imagem. Para um combo, separe preparação, golpes e recuperação. Reutilize a pose de saída como entrada do clipe seguinte.
- Depois de duas tentativas ruins, reavalie os desenhos, o espaço para movimento, as referências e a técnica antes de gastar novamente. Uma chama pequena demais pode ficar imóvel. Se houver borrão, divida o movimento. Se o efeito depende da superfície, faça variantes ou escolha um motivo coerente em todas elas.

Exemplo de direção para cinzas em um jogo ilustrado

> Câmera e escala fixas. Só lascas finas de papel carbonizado com pequenas bordas de brasa, no traço granulado do jogo. Fundo preto uniforme. O estouro parte do centro, sobe, desacelera e cada lasca encolhe até sumir. No fim ficam apenas três pontos minúsculos e depois o quadro vazio. Mantenha margem em volta. Sem chão, mãos, personagens, texto, cortes ou movimento de câmera.

## Trate e integre

1. Inspecione uma prancha numerada. Retire pausas e duplicatas, descarte deformações, saltos e resíduos. Preserve início, contato, pico e cauda. Mantenha o mesmo pivô e área de recorte. Por exemplo, 16 quadros selecionados de um clipe de 4 s podem ocupar uma grade 4×4 e tocar em cerca de 0,25 s. Ajuste ao jogo e à taxa de exibição. Evite perder o pico entre dois frames.
2. **Matéria e luz.** Separe cinza, fumaça e fragmentos opacos em RGBA com recorte suave que preserve áreas escuras. Isole a emissão em outra folha sincronizada sobre preto com mistura aditiva. Evite duplicar o brilho. Adicione luz local breve se fizer sentido. Confira halos e contraste sobre fundos claros e escuros.
3. Exporte atlas PNG ou sequência com duração, pivô, grade, margens entre células, índices e marca de impacto. Confira os arquivos importados. Se disponíveis, use `sprites-2d-de-video` para recorte e tempo, e `vfx-texturas-fisica-godot` para integração 3D.
4. Em 2D, confira camadas e âncora. Em 2.5D, ajuste pivô e profundidade do billboard para evitar cortes pelo chão. Em 3D, use billboard axial para feixes, decal na superfície ou trilha presa à lâmina conforme o caso. Verifique de lado, perto, longe e atrás de obstáculos. Preserve a oclusão real.
5. Dispare a animação no evento correto. Diferencie ataque no ar, bloqueio e acerto. Sincronize pico, som e reação com o contato. Evite que brilho e fumaça escondam o próximo aviso do adversário.

## Prove a origem e o resultado

- Preserve o esquema de `.papayotron/assets.json` e os registros existentes. Registre por efeito a origem gerada, ferramenta, modelo, prompt, data, arquivo, intervalo ou índices escolhidos, atlas ou camadas, recurso e cena que os utilizam. Registre o custo conforme o app. Se necessário, relacione detalhes em um manifesto auxiliar por efeito. Não invente metadados ausentes.
- Na varredura, compare o inventário com os arquivos e as referências reais da cena, incluindo recursos carregados em execução. Confira se o atlas é lido e se a sequência avança. Compartilhar atlas é válido quando cada efeito usa as células adequadas. Diferencie uma grade de texturas independentes de uma sequência temporal.
- Grave na câmera de jogo e compare fonte, quadros e partida em velocidade normal. Use `gameplay-video-review` quando disponível. Em caso de dúvida, faça um teste isolado desativando as camadas auxiliares. A forma e as fases essenciais ainda devem ser reconhecíveis. Restaure a configuração e confira o resultado integrado.
- Informe por efeito a evidência, o tempo no vídeo, a decisão e o próximo teste. Sem prova de origem ou integração, marque PENDENTE. Sem observar a reprodução, marque NÃO AVALIADO. Não aprove nem libere como final um item pendente, sem avaliação ou provisório. Registre exceções explícitas do usuário e seu escopo na varredura do build.
