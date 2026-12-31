# Efeitos, som e timing

## Feedback é consequência

O momento de feedback deve ser derivado do evento real do jogo, não de vários temporizadores independentes. Mapeie antecipação (aviso, energia acumulando), ação (movimento, fluxo), contato (flash, marca/pó, reação e som), dissipação (gravidade, spread, duração). Para miss, bloqueio, acerto, superfície, intensidade, morte e interrupção, use assinaturas próprias. Ancore posição e direção na pose/colisão; não no centro do objeto se o contato foi na ponta. Feedback precisa distinguir consequência, não só espetacularidade.

- Rastro: capture posições efetivas base/ponta ou amostras do item em ticks consecutivos; largura, opacidade e duração acompanham velocidade/força e estilo. Não gere trilha durante inatividade/pausa. Corte e limpe ao teleportar, morrer ou trocar item. Teste efeito sob FPS variáveis.
- Projéteis/objetos fictícios: sincronize preparação, soltura a partir de mão/boca animada, viagem, contato e dissipação. Pause com ação quando o objeto ainda pertence à pose, separe quando lançado; nunca sumir antes do dano nem deixar fantasma depois de cancelar. Valide evento e imagem no mesmo ponto temporal.
- Hitstop local: atrasos de pose, animação procedural, material e VFX que representam contato usam relógio coerente. Interface, input e agentes não envolvidos continuam conforme regras. Reação deve começar no contato lógico e permanecer legível depois da pausa, sem acrescentar blend lento que pareça atraso de centenas de ms.
- Câmera: use impulso pequeno e dirigido pelo evento e pela sensação solicitada. Recuperação sem drift; tremor não é substituto de peso. Teste conforto, visão do alvo, controles e opção reduzir motion.

## VFX de alta qualidade (quando autorizados)

Combine material gerado/autoral reutilizável com integração procedural do motor: núcleos luminosos somente onde fonte emite, partículas de material iluminadas, fumaça com profundidade, gradiente e luz da cena, faíscas com movimento, poeira que responde a gravidade e superfície, resíduos/decal conforme gênero. Não trate todos os PNGs como cards additive/unlit. Material brilhante sobre fundo claro some; sangue não é fumaça rosa; camadas não devem cortar no piso. Use múltiplas formas/variações, pivot correto, atlas com padding e alpha, filtering e tamanho adequado. Comprove bordas, orientação, billboards, blending, soft particles, depth/occlusion, clipping, densidade e intensidade. Teste cenário claro/escuro, chuva se houver, distância curta/longa, ângulo frontal/rasante, câmera real e vários efeitos simultâneos. Se o efeito original do gerador for ruim, não mascarar a deficiência com brilho excessivo; refaça asset ou aplicação.

## Som e ritmo

Use os sons autorizados no projeto ou crie por método explicitamente permitido. Não buscar música protegida, reconstruir melodias ou consumir créditos de terceiros por padrão. Para sons existentes, verifique licenças, arquivo, import, bus e roteamento. Passos devem corresponder ao pé plantado e material; contato e reação no mesmo evento; sequência de saque/recarga/interação em marcadores. Separe camadas trânsito/ar, transiente/impacto, corpo/material, ambiente; evite repetição idêntica, clipping e saturação. Limite simultâneos sem suprimir informação crítica. Ajuste distância, spatialização e mix em contexto. Silêncio/pausa dramática também comunica. 

Faça captura com áudio do jogo e escute (quando disponível). Um WAV localizado, green em headless, ou código de play() não comprova som ouvido nem qualidade do mix. Se não foi escutado, marque "mix não avaliado". Teste mute, volumes, pause/resume, repetição e efeitos em morte/carregamento.

## Tabela de eventos

Para cada instância da ação, logue input, prep, active, contato, dano, reação, FX spawn, áudio disparo, pause/resume, fim, cancel e cleanup de acordo com relevância. Use id de ação + target e clock comum de simulação; se relacionar vídeo, registre número do frame renderizado e tick. Compare atraso permitido conforme ação: por exemplo, dentro de 1 tick para dois eventos lógicos originados no mesmo contato, não universal para saída do dispositivo de áudio. Confirme graficamente o frame de contato; análise de logs sozinha não mede exibição ou latência acústica.
