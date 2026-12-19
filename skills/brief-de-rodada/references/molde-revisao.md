# Molde da revisão final

Quem revisa não é quem executou: outro papel, ou um subagente com contexto novo (pode ser o mesmo modelo). O revisor só lê, mede e escreve; não corrige o jogo.

## Regras

- **Julgue pelo gabarito.** Os critérios estão na seção "Critérios da revisão final" do brief, e os pedidos no rastreio. Não escolha um recorte para avaliar.
- **Uma linha por item do rastreio.** Sem exceção. Item sem evidência é `NÃO AVALIADO: o que faltou`, nunca aprovado por dedução.
- **Desconfie do número.** Confira onde cada medida foi tirada: o retângulo cai na superfície que nomeia? A câmera é a do brief? O "antes" é do mesmo ponto? Número medido no lugar errado não vale.
- **Veja a imagem inteira.** Abra as pranchas em resolução cheia, com recortes a 100%. Pergunte sempre: está deformado? atravessando? flutuando? lê como a referência?
- **Separe as notas.** Nota técnica, aderência à referência e aderência aos pedidos do usuário são três números diferentes.
- **Não aprove com gate aberto.** Se um critério não passou, a nota fica abaixo do limiar e o item vira pedido para a próxima passada ou rodada.
- **Decida.** O que fica aprovado, o que reabre, o que desbloqueia, o que fica congelado.

## Molde

```markdown
# R<nn> · Revisão final

Base: <brief, rastreio, relatórios e pranchas abertos, com caminho>. O que não li ou não rodei: <…>.

## Notas
| | Nota | Base |
|---|---:|---|
| Global | <x/10> | <1 linha> |
| Aderência à referência | <x/10> | <1 linha> |
| Aderência aos pedidos | <x/10> | <n de m linhas do rastreio feitas> |

## Contra os critérios do brief
| # | Critério | Medido | Fica |
|---|---|---|---|
| 1 | <copiado do brief> | <número, onde foi medido> | passa / falha / parcial / NÃO AVALIADO |

## Rastreio, linha por linha
| ID | Pedido | Estado conferido | Evidência |
|---|---|---|---|
| K1 | <…> | feito / falha / NÃO AVALIADO: motivo / fora: motivo | <caminho da prova> |

## Decisões
- <aprovado, reaberto, desbloqueado, congelado>

## Itens para a próxima passada ou rodada
### <n> · <P0/P1/P2> · <título>
- **Problema:** <com evidência>.
- **Por que importa:** <pedido, gate ou referência>.
- **Como corrigir:** <onde, técnica, valores de partida>.
- **Como verificar:** <teste, medida ou enquadramento>.
```

## Antes de entregar

- [ ] A tabela do rastreio tem o mesmo número de linhas do `R<nn>_RASTREIO.md` (sem contar a `F?`).
- [ ] Nenhuma aprovação depende só de número sem conferir onde foi medido.
- [ ] Toda falha tem item com "Como corrigir" e "Como verificar".
- [ ] A nota de aderência aos pedidos está separada.
