# Início de rodada e lembrete persistente (detalhe)

Detalhe dos passos 1 e 2 do checklist do SKILL.md. Os subtítulos abaixo vêm do protocolo original.

Depois de algumas rodadas, a tendência é seguir de memória e pular regras. Por isso este protocolo é **relido do arquivo** no início de toda rodada.

**O que conta como rodada:** cada nova mensagem do usuário que pede construir, polir, expandir, corrigir, testar ou revisar; cada novo ciclo ou etapa do nível (inclusive dentro de uma mesma resposta longa); toda nova sessão; e a primeira resposta depois de o contexto ser compactado ou resumido.

**No início de cada rodada:**
1. **Releia este SKILL.md** (invoque a skill `game-protocol` de novo ou abra o arquivo). Não confie na lembrança da rodada anterior.
2. Releia a referência do que a rodada vai fazer (mapa de referências do SKILL.md) e confira os níveis em vigor (Complexidade, Polimento, Expansão).
3. Confira o lembrete persistente (abaixo). Se sumiu, recrie.
4. Registre a rodada em `design/PROTOCOL_LOG.md`: uma linha com data, nº da rodada, níveis, arquivos do protocolo relidos e o que a releitura mudou no plano (ou "nada").
5. Abra a resposta com uma linha: `Protocolo relido: rodada N · níveis C/P/E · refs: ...`. Sem essa linha, a rodada começou errado: pare e releia.
6. Crie `evolution/process/round-NN/` e capture o "antes" de cada item que a rodada vai mexer; durante a rodada, capture o processo; ao fechar, gere o PDF (`relatorio-pdf.md`).

**Lembrete persistente (gravar na primeira rodada de cada projeto e manter):**
- **`CLAUDE.md` na raiz do projeto** (é carregado automaticamente em toda sessão e depois de compactações). Crie ou acrescente este bloco, sem apagar o que já existir:
  ```markdown
  ## Game protocol (obrigatório)
  - Este projeto segue a skill `game-protocol`. Antes de CADA rodada (novo pedido, nova etapa, nova sessão ou depois de compactar o contexto), releia o SKILL.md dela e a referência da etapa; não siga de memória.
  - Ferramentas e IAs permitidas: ver `design/FERRAMENTAS.md` (não usar nada fora dele).
  - Níveis em vigor: Complexidade <…> · Polimento <nível, grau> · Expansão <nível, grau> (atualize quando o usuário mudar).
  - Registre cada rodada em `design/PROTOCOL_LOG.md` e abra a resposta com "Protocolo relido: rodada N …".
  - Ao fim de cada rodada, gere e envie `reports/rodada-NN_AAAA-MM-DD.pdf` (changelog + capturas de novidades, alterações, processo e antes/depois).
  ```
- **Memória do assistente**, se o ambiente tiver memória persistente (ex.: memória automática do Claude Code, Projetos do claude.ai): salve um item curto "Projeto <nome> usa o game-protocol: reler a skill antes de cada rodada; níveis atuais …". Atualize quando os níveis mudarem; não crie duplicatas.
- **`design/PROTOCOL_LOG.md`**: o histórico das rodadas (uma linha por rodada). Serve para conferir se alguma rodada pulou a releitura.

**Subagentes** não herdam o protocolo: o brief de cada um traz as regras do protocolo pertinentes à tarefa dele (ou manda ler o SKILL.md), e a revisão confere se foram seguidas.
