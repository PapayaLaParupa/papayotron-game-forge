# Medições de renderização cartoon

Sempre no mesmo enquadramento antes e depois (um script de capturas fixas por zona: câmera de jogo + panorâmica), janela pequena, mudo.

| Medida | Como | Alvo de partida |
|---|---|---|
| Razão luz/sombra | Esfera de teste neutra ao lado do herói; luma média da metade iluminada ÷ da metade em sombra | cenário 2,5–3:1; personagem ≥ 2:1 |
| Chão iluminado × sombra projetada | Luma do chão ao sol ÷ luma dentro da sombra de um objeto | ≥ 4:1 ao ar livre |
| Herói achável | Luma mediana do herói ÷ p90 da tela, nas 5 zonas, com o herói de costas | ≥ 0,35 |
| Interior legível | Luma média da panorâmica do interior | não cair abaixo de ~25–30 (cela 45 → 15 foi regressão) |
| Material "brilhando" | Luma do material iluminado ÷ luma do chão iluminado na mesma captura | ≤ 1,0 |
| Detalhe a meia distância | Desvio padrão local da luma numa janela da parede a ~8 m | não pode cair em relação à versão anterior |
| FPS | Média e mínimo a 960×540, sem vsync, janela fixa de 4 s | ≥ 120 de média (Forward+); 60 travado no preset Baixo |

Toda mudança de luz tem um A/B por flag (ex.: `--sx_luz_off=1`) para separar o custo e o efeito da mudança do que já era assim.
