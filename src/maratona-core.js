// Regras puras da maratona (testadas em tests/maratona.test.mjs): horários de pausa e quando a rodada terminou.

const min = (hhmm) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim()); return m ? Math.min(23, +m[1]) * 60 + Math.min(59, +m[2]) : null; };

/** Está dentro de algum horário de pausa? Aceita janelas que cruzam a meia-noite (ex.: 23:00–07:00). */
export function dentroDaPausa(agora, pausas) {
  const t = agora.getHours() * 60 + agora.getMinutes();
  return (pausas || []).some(({ de, ate }) => {
    const a = min(de), b = min(ate); if (a == null || b == null || a === b) return false;
    return a < b ? t >= a && t < b : t >= a || t < b;
  });
}

/** Quando termina a pausa em que estamos agora (Date), ou null se não estiver em pausa. Janelas encostadas se somam. */
export function fimDaPausa(agora, pausas) {
  if (!dentroDaPausa(agora, pausas)) return null;
  let t = new Date(agora.getTime());
  for (let i = 0; i < 48 * 60 && dentroDaPausa(t, pausas); i++) t = new Date(t.getTime() + 60e3);
  t.setSeconds(0, 0);
  return t;
}

/**
 * A rodada atual terminou de verdade? Um "result" sozinho não basta: ele também vem depois de "pausado",
 * de uma interrupção, de um erro ou de uma pergunta no meio. Conta como terminada quando:
 *  - a IA não está trabalhando e não há pausa pendente; e
 *  - o relatório da rodada (escrito depois que ela começou) existe em lore/sessoes; ou
 *  - a rodada começou antes de a maratona ser ligada (não se espera relatório dela); ou
 *  - o wrap-up foi pedido pelo orçamento e a conversa está parada há mais de 10 min.
 */
export function rodadaTerminou({ temRodada, trabalhando, pausaPendente, relatorio, wrapPedido, paradaMs, rodadaAntiga }) {
  if (!temRodada) return true;
  if (trabalhando || pausaPendente) return false;
  if (relatorio || rodadaAntiga) return true;
  return !!wrapPedido && paradaMs > 10 * 60e3;
}

/**
 * O relatório da rodada n está em lore/sessoes (R7, R07, R007 …) e foi escrito depois que a rodada começou?
 * entradas: nomes ou [{ name, modified (segundos) }]. Nome solto (sem data) conta só pelo nome.
 */
export function temRelatorio(entradas, n, desdeMs) {
  const re = new RegExp(`^R0*${+n}(\\D|$)`, 'i');
  return (entradas || []).some((e) => {
    const nome = typeof e === 'string' ? e : e.name;
    if (!re.test(nome) || !/\.md$/i.test(nome)) return false;
    return !desdeMs || typeof e === 'string' || (e.modified || 0) * 1000 >= desdeMs - 60e3;
  });
}

/** Maior número de rodada já usado: rodadas.json, cartões do kanban e relatórios R<nn> em lore/sessoes. */
export function ultimaRodada({ rodadas = [], cartoes = [], relatorios = [] }) {
  const nums = [...rodadas, ...cartoes].map(Number)
    .concat(relatorios.map((x) => +((/^R0*(\d+)/i.exec(typeof x === 'string' ? x : x.name) || [])[1] || 0)));
  return Math.max(0, ...nums.filter((n) => Number.isFinite(n)));
}

/** Pode começar a próxima rodada agora? Devolve { ok, motivo, fim? }. Confere o horário antes do uso. */
export function podeComecar({ ativa, fila, uso, limite, agora, pausas }) {
  if (!ativa) return { ok: false, motivo: 'maratona parada' };
  if (!fila?.length) return { ok: false, motivo: 'fila vazia', fim: true };
  if (dentroDaPausa(agora, pausas)) return { ok: false, motivo: 'horário de pausa' };
  if (uso != null && limite != null && uso >= limite) return { ok: false, motivo: `uso semanal em ${uso}% (limite da maratona ${limite}%)`, fim: true };
  return { ok: true };
}
