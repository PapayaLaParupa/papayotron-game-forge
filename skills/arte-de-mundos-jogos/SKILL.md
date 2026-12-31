---
name: arte-de-mundos-jogos
description: Modelos 3D, kits arquitetônicos, texturas, materiais, mapas, ambientes, HUD e menus de jogos, com direção visual e comparação dentro do jogo. Use para construir uma zona, cenário, prop, personagem, pacote de materiais ou UI; não para correção puramente lógica.
---

# Arte de mundos

Alvo: direção, detalhe material e composição fortes, preservando a jogabilidade. Não existe "base não visual": planta, proporção, volume, câmera e iluminação já são direção visual. A estética nasce junto do espaço jogável, não na última passada. Não imponha um estilo ao projeto.

## Antes da execução

- Leia o brief, estilo, estrutura, ferramentas, permissões, orçamento e restrições de autoria do projeto. Em jogo existente, mantenha a linguagem aprovada e o estado jogável. Esta skill não libera funções que o projeto reservou a outro responsável. Resolva conflito antes de editar.
- Fixe um quadro-alvo do gameplay: câmera/FOV/altura, gênero, escala de personagem, silhueta, foco, paleta, luz, momento da rota e história espacial. Use concept próprio, gerador autorizado ou referência fornecida. Não apresente concept como screenshot do jogo.
- Decomponha o alvo em macroformas (proporção e silhueta), meso (estrutura e props), micro (juntas, texturas e desgaste), luz e movimento. Defina defeitos que reprovam; medir a referência antes de estabelecer metas numéricas. Não importar valores de um jogo para outro.
- Para um cenário, faça uma fatia mínima completa: entrada, leitura/objetivo, desafio/interação, marco e saída, tudo na câmera real. Pode fazer o fio crítico em blockout cedo para reduzir risco, mas o blockout não é a entrega. Primeiro valide uma arena, um cômodo ou uma quadra excelente; não expanda uma base medíocre.

## Seleção de técnica

- [Modelos e materiais](references/modelos-materiais.md): props, personagens, GLB, kit arquitetônico, texturas, PBR e curadoria. Objetos herói complexos pedem concept isolado → gerador de imagem para 3D, se autorizado, ou modelagem manual cuidadosa → inspeção → redução/bake → import. Estruturas de encaixe pedem geometria precisa, planos cotados e peças reais — não um cubo pintado.
- [Mapas e ambientes](references/mapas-ambientes.md): planta e grafo de rota, terreno, arquitetura, narrativa ambiental, câmera, luz e desempenho.
- [Menus e UI](references/menus-ui.md): direção de título, pausa, opções, inventário, mapa, HUD, notas e telas de morte; estados, acessibilidade, controles e transições reais. Na UI, a fatia inicial é título + pausa ingame, concept com identidade, foco e composição; faça os demais menus só depois de validar. Para HUD, prove o gameplay sob condições distintas.


## Loop de produção de cenário (para UI, use o gate de menus; para prop isolado, o de modelos)

1. Separe responsabilidades e dependências. Uma fonte de medidas, IDs e alturas alimenta casca/terreno, colisão, entidades, rota e câmeras. Preserve a interface entre frentes e não escreva simultaneamente no mesmo arquivo. Faça a planta, os cortes e o concept como um conjunto, com ações do jogador e sequência de revelações.
2. Liste assets por importância visual: heróis únicos, estrutura modular, adereços repetíveis, fundo. Produza um de cada família crítica; resolva macroforma e função antes de encher de detalhes. Use geometria nas juntas, vãos, chanfrados e relevos que mudam silhueta/sombra. Use materiais para microdetalhe. A variação deve ter causa e contexto; não espalhar móveis e ruído aleatórios.
3. Importe no motor e prove o resultado na câmera de jogo. Compare concept e gameplay no mesmo enquadramento ou declare diferenças. Fotografe **entrada (rota e objetivo), travessia (escala, composição e câmera), interação (forma, material e luz)**. Inclua uma vista desfavorável e movimento quando necessário. Render de Blender prova o modelo, não a cena.
4. Faça crítica visual fundamentada: 3 defeitos concretos mais importantes, causa provável em forma, layout, material, luz ou integração, correção priorizada. Repita a mesma câmera após corrigir. Não mascare geometria ruim com névoa, brilho ou escuridão. Se continuar reprovado após revisão dirigida, pare o lote e troque método/escopo, em vez de replicar a falha.
5. Valide jogo real: route bot/input, colisões, soleiras e degraus, foco/interação, câmera, ameaças e saída. Separe teste da rota sem combate do jogo completo. Medir frame real com máquina/resolução/carga declaradas; não inventar FPS, orçamento ou aprovação visual por testes verdes.
6. Escale apenas após a fatia passar a régua; cada área precisa de identidade e ação próprias. Preserve o frame de qualidade da primeira fatia e a continuidade. Finalize com pranchas reais, rota testada, arquivos finais, origem/licença, desempenho e pendências.

## Triagem de trabalho existente
Antes de decidir refazer, faça inventário FICA / CONSERTA / SAI com evidência. Preserve sistemas e contratos robustos; refaça planta, materiais, personagem ou menu que falham o alvo, sem se apegar ao volume produzido. Para textura realista, combine referência fotográfica com NPC sob mesma luz; para orgânico, aprovar malha crua antes do rig (não usar cápsulas como anatomia final). Para UI, preserve lógica de saves, Bus e configurações, mas mude hierarquia e composição quando necessário. Não declarar nova autoria por comparação entre ramos.

## Gates e orçamento

- Asset: forma, material, escala, função, importação, pivô/colisão. Composição: quadro no motor e leitura em movimento. Jogabilidade: entrada normal, percurso, controle, câmera e desempenho. PASS/FAIL/NÃO AVALIADO com evidência por gate; um não substitui outro. Para UI, acrescente gate de composição e navegação completa: título, pausa, opções, inventário, morte, voltar ao título e novo jogo por input real; um teste que abre telas diretamente não prova transição/save. Não declarar qualidade só por quantidade de assets, polígonos, resolução ou teste verde.
- Cuide de topologia: se duas sementes falham no mesmo ponto, substitua técnica ou modele parte específica. Não publique candidato reprovado. Registre origem, método, hash, versão e limitações.
- Orçamento externo é teto: pare novos trabalhos antes do limite, salve progresso e encerre/retome. Não iniciar geração ou serviço pago sem autorização; não insistir em WAF, limite ou erro de créditos. Em GPU compartilhada, serializar render/import/geração; não abrir outra sessão só para executar a skill. Se sem renderizador, provar apenas o que é verificável e marcar fotos pendentes.
- Nunca alterar a régua apenas para passar teste. Se alguma regra mudar por projeto, documente. Testar com imagens existentes e sem gastar novas chamadas quando possível. Antes de concluir um lote, compare num quadro representativo de gameplay (ver script e exemplos), não apenas no estúdio.

## Integração de level design e aplicação das skills

Para criar/refazer espaços jogáveis (não mero prop/bug), use [level-design-jogos](../level-design-jogos/SKILL.md) antes da construção: planta própria com coordenadas, escolhas, narrativa e eventos reativos, prova de cada rota. O mapa não é só composição nem teste de travessia. Aplique o [método de rastrear uso real das skills](../direcao-criativa-jogos/references/aplicar-skills.md) às skills pertinentes: ler -> decisão -> artefato -> prova; sem fingir aplicação. No orçamento ou pausa, registrar parcial. Não substituir direção aprovada.
