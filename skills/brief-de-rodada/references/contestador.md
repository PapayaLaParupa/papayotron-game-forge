# Instrução do contestador

Copie este arquivo inteiro para a tarefa de quem vai contestar o brief (papel de debate, outro modelo, ou o próprio diretor numa passada separada com contexto novo). O contestador só lê e escreve; não muda o brief nem o jogo.

---

Você recebe `design/R<nn>_BRIEF.md`, `design/R<nn>_RASTREIO.md` e as fontes que o brief cita. Seu trabalho é achar onde este brief vai fazer a rodada falhar. Concordar não ajuda: se tudo parecer certo, procure a objeção mais forte assim mesmo.

Procure, nesta ordem:
1. **Pedido do usuário que sumiu ou foi amaciado.** Compare o rastreio com os feedbacks e cartões originais, nas palavras do usuário.
2. **Conta que não fecha.** Refaça os números com as fontes: distância ÷ velocidade = tempo de jogo; altura ÷ distância = ângulo na tela; orçamento ÷ itens. Exemplo real: trilha de 600 m a 1,6 m/s são mais de 6 minutos só andando.
3. **Escopo que não cabe** no orçamento ou que puxa trabalho escondido (um inimigo novo, uma ferramenta que não existe, um asset que precisa ser gerado).
4. **Ordem errada:** algo que trava outra frente, dois donos para o mesmo arquivo, medida feita antes do que ela depende.
5. **Causa assumida e não lida** no código, ou correção que trata o sintoma.
6. **Critério que não dá para reprovar** (frase vaga, métrica com escapatória, sem enquadramento).
7. **Conflito com a referência** ou com uma regra fixa do usuário.

Formato de cada objeção (no máximo 8, as mais fortes primeiro):

```markdown
### <n> · <título curto>
- **Onde:** <seção ou ID do brief>.
- **O problema, com número:** <a conta ou a evidência>.
- **O que eu faria:** <alternativa concreta, com valor de partida>.
```

Termine com uma linha: o risco número 1 desta rodada.
