# Início de projeto e retomada (detalhe)

Detalhe da seção "Início e retomada" do SKILL.md.

**Quando reler o SKILL.md:** ao retomar o projeto numa sessão nova e na primeira resposta depois de o contexto ser compactado ou resumido. Nesses dois casos a lembrança da rodada anterior se perdeu. Dentro da mesma sessão, não precisa reler a cada pedido.

**Ao retomar:**
1. Releia o SKILL.md e a referência do que a rodada vai fazer (mapa de referências do SKILL.md).
2. Confira os níveis em vigor no `CLAUDE.md` do projeto, o `design/LESSONS.md` e o `design/FERRAMENTAS.md` (se não existir, faça a configuração "Antes de tudo" do SKILL.md).
3. Confira se o bloco do `CLAUDE.md` (abaixo) existe. Se sumiu, recrie.

**Bloco do `CLAUDE.md` (gravar na primeira rodada de cada projeto, depois da configuração de ferramentas, e manter):** o `CLAUDE.md` na raiz do projeto é carregado automaticamente em toda sessão e depois de compactações. Crie ou acrescente este bloco, sem apagar o que já existir:

```markdown
## Game protocol
- Este projeto segue a skill `game-protocol`. Ao retomar numa sessão nova ou depois de compactar o contexto, releia o SKILL.md dela e a referência da etapa.
- Ferramentas e IAs permitidas: ver `design/FERRAMENTAS.md` (não usar nada fora dele).
- Níveis em vigor: Complexidade <…> · Polimento <nível, grau> · Expansão <nível, grau> (atualize quando o usuário mudar).
- Ao fim de cada rodada, gere e envie `reports/rodada-NN_AAAA-MM-DD.pdf` (changelog + capturas de novidades, alterações, processo e antes/depois).
- Lições em `design/LESSONS.md`; problemas do ambiente em `design/PROBLEMAS.md`.
```

**Memória do assistente**, se o ambiente tiver memória persistente (ex.: memória automática do Claude Code, Projetos do claude.ai): um item curto "Projeto <nome> usa o game-protocol; níveis atuais …". Atualize quando os níveis mudarem; não crie duplicatas.

**Subagentes** não herdam o protocolo: o brief de cada um traz objetivo, motivo, critérios de pronto, as regras pertinentes à tarefa dele e a lista de ferramentas do `FERRAMENTAS.md` (ou manda ler o SKILL.md), e a revisão final confere se foram seguidas.
