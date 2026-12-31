# Level design, mapas e ambientes

## Contrato espacial
- Verbo primário, objetivo/ameaça, distância/tempo, cápsula, velocidade, altura/FOV/câmera, alcance de interação, degrau, espaço de combate. Derivar do projeto, nunca impor métricas de terceira pessoa em FPS. Desenhe planta e cortes cotados, acessos, escadas, rota, pontos de interesse, checkpoints, áreas livres, vãos e câmeras.
- Grafo: entrada → descoberta/decisão → desafio → alívio/recompensa → revelação → saída. Rotas secundárias, atalho/laço quando trouxerem valor, mudança vertical por motivo. Mostrar objetivo antes de chegar; entender o bloqueio e o que muda depois. Criar área jogável com ação e história, não só um passeio bonito.
- Uma fonte de medidas/IDs/contornos/alturas alimenta terreno, casca, colisão, entidades, rotas e câmeras. Garantir concordância, IDs únicos e passagens reais; editar fonte e regenerar tudo afetado. Testar sem depender de um cenário feito por script às pressas que outro artista deve "arrumar".

## Composição por tipologia
- Cidade: rua inclinada ou curva motivada, marcos no eixo ou revelados, praças/estreitamentos, fachadas com espessura, beiral/janelas e fundações acompanham o terreno. Varie forma/uso por lote, sem z-fighting entre vizinhos. Fundo tem silhueta e parallax, sem borda vazia. Pavimento próximo: junta, guia e pedra/telha em relevo se a câmera mostra; diminuir geometria longe.
- Interior: sequência de expansão/compressão, funções e proporções próprias, portas/aberturas verdadeiras. Pilares, vigas, alcovas, cortinas, ductos e níveis justificam o espaço. Narrativa ambiental por clusters: leito usado, isolado, queimado; bacia, pano, cinto pelo uso, não uma caixa com móveis sorteados. Misture áreas de densidade e respiro/travessia.
- Natureza: massas/alturas, clareiras, curvas, landmark visível, profundidade com árvores e rochas. Carimbos de terreno e máscaras causais (trilha gasta, neve retirada por passagem, água na depressão), instancing longe, limites naturais. Não distribuir props mecanicamente por toda área.
- Arena: mostrar entradas/saídas e perigo, espaço de movimento, sinalização, cobertura e leitura de ataques. Câmera acompanha o jogador e ameaça inclusive nas bordas. Beleza não pode sacrificar gameplay. Um encontro agradável precede expansão.

Em cada quadro: primeiro plano enquadra sem obstruir; meio plano contém rota/ação; fundo mostra marco, ambiente e direção. Composição do concept precisa ser possível pela câmera real, não câmera livre. Conferir vista inversa e perto, além do frame de propaganda. Uma zona nova precisa identidade própria e continuidade com o resto.

## Luz, material e atmosfera
Defina paleta, fonte de luz motivada, contraste de valor e cor, foco claro, separação figura/fundo, profundidade por camadas. A sombra deve preservar informação necessária. Em horror, escuridão não equivale a ilegibilidade. Se há lampião/lanterna, capturar estados reais com/sem facho. Luz quente localizada vs ambiente mais frio pode funcionar, não é lei. Névoa revela profundidade sem lavar ou escurecer toda a cena; usar cartões/volumes seletivos, emissores com fonte e movimento alinhado. Evitar bloom exagerado e luzes com sombra em excesso. Água/reflexo nasce de depressão e condição do material, não brilho uniforme. Varie desgaste, sujeira e densidade de forma causal.

## Provar e revisar
1. Importar os assets e conferir visual/colisão/nível. Raycasts e capsula testam soleiras, vãos, degraus, bordas, chão e câmera de vários ângulos. Percorrer entrada→objetivo→atalho→saída por input normal; foco na porta e tecla, não chamada direta do método. Rota bot isolada sem combate é prova de navegação, não de lutas.
2. Guardar entrada, travessia e interação em câmera de gameplay, mesma resolução/FOV que o target quando possível. Antes/depois na mesma câmera. Testar rota, luz/estado, vista desfavorável e movimento se relevante. Criticar defeitos em composição, forma, textura, material, leitura e integração separadamente. Nada de maquiagem com fog.
3. FPS/frametime em execução limpa, sem screenshot/vídeo e outros processos GPU concorrendo. P50 e p95, resolução/hardware, draw calls/VRAM/triângulos conforme gargalo. LOD, instancing, sombra, oclusão e material só com A/B comparável; não aprovar com parte das casas ausentes. Headless verifica lógica, não gráficos.
4. Três gates (asset, composição, jogabilidade). Um quadro verde ou uma rota completa não basta. Pare quando a fatia for boa, quando o orçamento chegar ou houver bloqueio, declarando pendência; expandir somente após aprovação visual e técnica. Registrar mapa, fonte, rota, alterações, provas reais e deficiências.

## Anti-padrões
- "Base cinza" com planta e móveis sem arte definida; depois polir. Isso cristaliza layout ruim.
- Fachada, piso ou teto como placa plana com UV errado; tratar construção, volume, juntas, espessura e materiais conforme a câmera.
- Trilha atravessa colisor, casas inclinadas enterradas, porta sem foco, vazio entre lotes; corrigir a planta e o referencial, não afrouxar tolerância.
- Usar fotos de um único enquadramento, esconder ilha vazia com fog, ou aprovar render de estúdio sem jogo real.
- Saturar a GPU compartilhada. Fotografar múltiplas câmeras numa carga e sincronizar somente o necessário, em vez de importar seis cópias. Preservar a máquina e o orçamento do usuário.


## Antes de vestir o mapa
Escreva uma tese espacial única (ex.: a área comprime e depois abre numa praça), desenhe a planta com grafo, posições e cotas e bloqueie os quadros das câmeras reais. Para cada encontro, diga como o jogador percebe objetivo e perigo, duas abordagens e uma saída ou recuo. Uma área enorme com uma única rua e fachadas não é cidade. Se o blockout é fraco, corrija o espaço antes de decorar. Componha em camadas (moldura próxima, ação, marco, luz que indica continuidade) e volte a marcos em outro estado.
