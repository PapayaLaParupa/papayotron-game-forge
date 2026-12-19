# Molde do brief da rodada

Arquivo: `design/R<nn>_BRIEF.md`. Um título `#` por seção, com estes nomes (são os que o Papayotron confere por padrão; se a lista em Ajustes for outra, use a dela). Mantenha o texto dentro de cada seção; o que estiver entre colchetes é instrução, apague ao escrever.

Tamanho: o necessário para outro executor trabalhar sem perguntar. Em Normal e Médio, só as três primeiras seções e a de ordem de corte.

---

```markdown
# R<nn> · Brief da rodada · <assunto>

Base: <feedbacks, revisão anterior, cartões, referências lidas, com caminho>. Diretor: <papel/modelo>. Níveis: <C/P/E>. Orçamento: <o que o usuário liberou>.
Regras fixas do usuário que valem aqui: <copie as do projeto: estilo, escala, o que é proibido>.

# Tese (a frase que decide os conflitos)

<Uma ou duas frases. Diga de onde saiu (qual referência, qual frase do usuário).>
<Um exemplo de conflito que ela resolve: "pedido A × pedido B → vence A, porque…".>

# Rastreio (cada pedido → onde entra → como verificar)

O rastreio completo está em `design/R<nn>_RASTREIO.md` (o app gerou; já preenchido por mim). Resumo:
- Cobertos: <n> de <total>.
- Fora nesta rodada: <ID: motivo>, …
- NÃO AVALIADO previsto: <ID: o que falta para avaliar>.

# Medidas e fontes dos números

| Valor usado | De onde veio |
|---|---|
| <ex.: andar 1,6 m/s> | <jogo/perfil_movimento.json> |
| <ex.: lâmina de 11 m no conceito> | <medido em pan_a.jpg, FOV 55°, câmera a 7,5 m> |
| <ex.: corredor ≥ 4,5 m> | <SUPOSIÇÃO; conferir no checkpoint 1> |

<Conflitos entre referências e como foram resolvidos, uma linha cada.>

# Causa antes da correção

<Para cada bug ou defeito do rastreio:>
- **<ID> · <sintoma>.** Causa provável: <lida no código, arquivo:linha>. Hipóteses concorrentes: <…>. Experimento que separa: <desligar X, medir Y no ponto Z>. Correção pela causa confirmada: <…>.

# Trabalho

<Os itens da rodada, na ordem de execução. Cada um no formato:>

### <ID> · <título>
- **Problema:** <com evidência: print, número, arquivo/nó/linha>.
- **Por que importa:** <qual pedido, gate, pilar ou referência>.
- **Como corrigir:** <onde mexer, técnica, valores de partida com fonte, referência a imitar. Com mais de um caminho, recomende um e diga por quê.>
- **Como verificar:** <o teste, a medida ou o enquadramento fixo; com o número que passa>.
- **Dono:** <papel/frente>.

# O que não muda

- Fica como está: <sistemas, arquivos, valores aprovados>.
- Congelado: <o que ninguém toca nesta rodada>.
- Aprovado pelo usuário e não se refaz: <…>.

# Donos de arquivo, ordem e checkpoints

| Dono | Caminhos |
|---|---|
| <frente A> | <pastas/arquivos> |
| <frente B> | <…> |

- Ordem e dependências: <A1 → A2 → CP1 → …; B depende de A1 por causa de …>.
- Pedidos entre frentes: `<arquivo de interfaces>`, nunca editando arquivo alheio.
- Diário de cada frente: `<caminho>/PROGRESSO.md`.
- Checkpoints:

| CP | Quando | O que chega | O que trava |
|---|---|---|---|
| CP1 | <após a fatia/cinza> | <≤ 6 imagens já medidas, ao lado da referência> | <look e material> |

- Enquanto espera aprovação: <o que cada frente faz que não depende dela>.
- Recursos compartilhados: <trava de GPU, fila de geração, cota>.

# Ordem de corte e o que não se corta

- Se o orçamento acabar, sai nesta ordem: 1. <…> 2. <…> 3. <…>
- Não se corta: <lista curta>.

# Critérios da revisão final

<O que o revisor vai medir para dar ≥ 8. Numerado, cada um com número ou enquadramento.>
1. <…>
2. <…>
Aderência aos pedidos: nota separada, pelo rastreio linha por linha.

# Objeções recebidas

| Objeção | Decisão |
|---|---|
| <do contestador, com o número dele> | aceita: <o que mudou> / recusada: <motivo> |
```

---

## Antes de dar o brief por pronto

- [ ] A tese decide um conflito real (teste da regra 1).
- [ ] Todas as linhas do rastreio estão cobertas ou como `fora: motivo`; nenhuma `F?` sobrou.
- [ ] Todo número tem fonte ou `SUPOSIÇÃO`.
- [ ] Todo bug tem causa provável e experimento.
- [ ] Todo item tem "Como verificar" com número, enquadramento ou teste.
- [ ] Nenhum arquivo tem dois donos.
- [ ] Há checkpoint de gosto antes da metade do orçamento (se a rodada mexe em visual).
- [ ] A ordem de corte existe e a lista do que não se corta é curta.
- [ ] O brief passou pela objeção.
