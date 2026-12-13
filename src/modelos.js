// Ajustes › Modelos: quem faz cada papel do game-protocol-papayotron em cada MODO e NÍVEL (Complexidade Alto,
// Polimento Master…), em qualquer CLI (Claude, Antigravity, ChatGPT/Codex, OpenCode), mais papéis próprios.
// No início da rodada vira .papayotron/modelos-rodada.md, que o app põe no prompt de sistema e a skill lê.
import { call } from './api.js';
import { h, clear, icon, toast, select } from './ui.js';
import { app, saveSettings } from './main.js';

export const MODOS = ['Complexidade', 'Polimento', 'Expansão'];
export const NIVEIS = ['Normal', 'Médio', 'Alto', 'Máximo', 'Máximo+', 'Máximo++', 'Máximo+++', 'Legendary', 'Master', 'Master+', 'Studio'];
// Padrão do game-protocol (tabela "Níveis e graus"): direção, execução (teto) e revisão final em cada nível.
const PADRAO = {
  'Normal': ['Sonnet', 'Sonnet', 'revisor (Sonnet), nota ≥ 8'],
  'Médio': ['Opus (2 ou 3 auditorias)', 'Sonnet', 'Opus'],
  'Alto': ['Opus', 'Sonnet; Opus nas animações e bloqueios', 'Opus'],
  'Máximo': ['Opus xhigh (não executa)', 'Opus', 'Opus xhigh'],
  'Máximo+': ['Opus max (não executa)', 'Opus', 'Opus max'],
  'Máximo++': ['Fable 5.2 medium (não executa)', 'Opus', 'Fable 5.2 medium'],
  'Máximo+++': ['Opus', 'vários Opus em paralelo (ultracode)', 'Opus, passe separado'],
  'Legendary': ['Fable 5.2', 'Fable 5.2', 'Fable 5.2, passe separado'],
  'Master': ['Fable 5.2', 'Opus', 'Fable 5.2'],
  'Master+': ['Fable 5.2', 'Opus; Fable no que pede olho', 'Fable 5.2'],
  'Studio': ['Fable 5.2', 'vários Opus (ultracode)', 'Fable 5.2'],
};
// [chave, nome, descrição, padrão(nível) → texto]
export const PAPEIS = [
  ['orquestrador', 'Orquestrador (sessão principal)', 'Conversa com você, decide o caminho da rodada, divide o trabalho quando ajuda e chama os outros papéis. Em Claude, ChatGPT (Codex) ou Antigravity, o app abre a sessão da rodada nessa IA e nesse modelo (é ela quem fala no chat); em OpenCode, a sessão consulta esse modelo nas decisões.', () => 'o modelo escolhido no chat do projeto'],
  ['diretor', 'Direção', 'Curadoria do moodboard, decisões criativas, MASTER_BRIEF e packets, avaliação quando o rumo pode estar errado e revisão final nos níveis com diretor. Só lê, avalia e escreve direção.', (n) => PADRAO[n][0]],
  ['executor', 'Execução (teto)', 'Implementa sistemas, cenas e assets. O nível define o teto; o trabalho é dividido em subagentes quando isso ajuda.', (n) => PADRAO[n][1]],
  ['revisor', 'Revisão final', 'Revisa o trabalho pronto com evidência e nota, no formato Problema · Por que importa · Como corrigir · Como verificar. Nunca é quem implementou.', (n) => PADRAO[n][2]],
  ['mecanico', 'Tarefas mecânicas', 'Importar e exportar, integração, testes headless, capturas, pranchas, props em lote, conversões, PDF e relatório (o degrau Sonnet do Econômico).', () => 'o executor do nível; Sonnet no Econômico'],
  ['debate', 'Parceiro de debate', 'Contesta a direção quando há questão de design em aberto (1 a 3 rodadas); a direção decide.', () => 'o executor; Gemini Neon com o Antigravity (Máximo a Máximo++)'],
  ['extra', 'Força extra', 'Até 2 agentes a mais quando uma frente atrasa, trava depois de 2 tentativas ou não cabe no tempo.', () => 'Gemini Neon high com o Antigravity; senão, o executor'],
];
export const CLIS = [['', 'Padrão do nível'], ['claude', 'Claude'], ['agy', 'Antigravity (Gemini)'], ['codex', 'ChatGPT (Codex)'], ['opencode', 'OpenCode']];
const CLAUDE = [['claude-opus-5-5', 'Opus 5.5'], ['claude-fable-5-2', 'Fable 5.2'], ['claude-sonnet-5-5', 'Sonnet 5.5'], ['claude-haiku-5-5', 'Haiku 5.5']];
const ESF = { claude: [['', 'esforço padrão'], ['low', 'baixo'], ['medium', 'médio'], ['high', 'alto'], ['xhigh', 'muito alto'], ['max', 'máximo']],
  codex: [['', 'esforço padrão'], ['low', 'baixo'], ['medium', 'médio'], ['high', 'alto'], ['xhigh', 'muito alto']] };
const nomeCli = (c) => (CLIS.find((x) => x[0] === c) || CLIS[0])[1];
const definido = (v) => !!(v && v.cli && v.modelo);

/** settings.modelos = { niveis: { [modo]: { [nivel]: { [papel]: {cli, modelo, esforco, provedor} } } }, extras: [...] } */
const cfg = () => {
  const m = app.settings.modelos || {};
  m.niveis = m.niveis || {}; m.extras = m.extras || []; delete m.modos;
  for (const md of MODOS) { m.niveis[md] = m.niveis[md] || {}; for (const n of NIVEIS) m.niveis[md][n] = m.niveis[md][n] || {}; }
  app.settings.modelos = m; return m;
};

// Listas de modelos por CLI (Antigravity e OpenCode vêm das próprias CLIs; Codex do catálogo do usuário).
let listas = null;
async function carregarListas() {
  if (listas) return listas;
  listas = { claude: CLAUDE, agy: [], codex: [], opencode: [] };
  try { const r = await call('gemini', { args: ['modelos'] }); listas.agy = (r.modelos || []).map((m) => [m.id, m.nome || m.id]); } catch { }
  try { const r = await call('agentes', { args: ['modelos', '--cli', 'opencode'] }); listas.opencode = (r.modelos || []).map((m) => [m, m]); } catch { }
  try {
    const r = await call('agentes', { args: ['modelos', '--cli', 'codex'] });
    // Lista da sua conta (~/.codex/models_cache.json), com os esforços que cada modelo aceita.
    listas.codex = r.detalhes?.length ? r.detalhes.map((m) => [m.id, m.nome]) : (r.modelos || []).map((m) => [m, m]);
    listas.codexEsf = Object.fromEntries((r.detalhes || []).map((m) => [m.id, m.esforcos || []]));
  } catch { }
  return listas;
}

/** Linha de um papel: CLI, modelo, esforço/provedor. v é o objeto salvo do papel (muda no lugar). */
function linhaPapel(v, salvar, repaint, padrao) {
  const cli = v.cli || '';
  const parts = [select(CLIS, cli, (x) => { v.cli = x; v.modelo = x === 'claude' ? 'claude-opus-5-5' : ''; v.esforco = ''; v.provedor = ''; salvar(); repaint(); })];
  if (cli) {
    const lista = (listas && listas[cli]) || [];
    const dl = 'dl-' + Math.random().toString(36).slice(2);
    parts.push(h('input', { list: dl, value: v.modelo || '', placeholder: cli === 'opencode' ? 'provedor/modelo' : 'modelo', style: { width: '230px' }, onchange: (e) => { v.modelo = e.target.value.trim(); if (cli === 'codex') v.esforco = ''; salvar(); repaint(); } }),
      h('datalist', { id: dl }, lista.map(([id, nome]) => h('option', { value: id }, nome !== id ? nome : null))));
    const NOME_ESF = { low: 'baixo', medium: 'médio', high: 'alto', xhigh: 'muito alto', max: 'máximo', ultra: 'ultra', persistent: 'persistente' };
    const esfCodex = cli === 'codex' && listas?.codexEsf?.[v.modelo]?.length ? [['', 'esforço padrão'], ...listas.codexEsf[v.modelo].map((e) => [e, NOME_ESF[e] || e])] : null;
    if (esfCodex || ESF[cli]) parts.push(select(esfCodex || ESF[cli], v.esforco || '', (x) => { v.esforco = x; salvar(); }));
    if (cli === 'codex') parts.push(select([['', 'conta do Codex'], ['chatgpt', 'forçar login ChatGPT']], v.provedor || '', (x) => { v.provedor = x; salvar(); }));
  } else if (padrao) parts.push(h('span.dim', { style: { fontSize: '12px' } }, 'protocolo: ' + padrao));
  return h('div.row', { style: { gap: '6px', flexWrap: 'wrap', alignItems: 'center' } }, ...parts);
}

export function modelosView() {
  const root = h('div.modv');
  let modo = localStorage.getItem('modelos-modo') || MODOS[0];
  let nivel = localStorage.getItem('modelos-nivel') || 'Master';
  if (!NIVEIS.includes(nivel)) nivel = 'Master';
  const salvar = async () => { await saveSettings(); };
  const clis = h('div.modclis');
  async function paintClis() {
    let r = {}; try { r = await call('agentes', { args: ['clis'] }); } catch { }
    const INST = { agy: 'winget install Google.AntigravityCLI', codex: 'npm i -g @openai/codex', opencode: 'start https://opencode.ai/download' };
    // Caminho que a ponte achou (agy e OpenCode Desktop costumam não estar no PATH).
    const q = (x) => `"${x}"`;
    const LOGIN = { agy: r.agy && q(r.agy), codex: r.codex && `node ${q(r.codex)} login`, opencode: r.opencode && `${q(r.opencode)} auth login` };
    clear(clis).append(...['claude', 'agy', 'codex', 'opencode'].map((c) => h('div.modcli' + (r[c] ? '.ok' : ''), null,
      h('b', null, nomeCli(c)),
      // Claude: é o mesmo CLI e o mesmo login que o app já usa nas sessões (sem console, sem tela do Claude Code).
      c === 'claude' ? h('span.dim', { title: 'Os papéis em Claude rodam como subagentes da própria sessão do app, com a sua conta do Claude Code' }, r.claude ? 'o mesmo das sessões do app' : 'não encontrado (o app precisa do Claude Code instalado)')
      : h('span.dim', null, !r[c] ? 'não instalado' : c === 'codex' && r.login ? (r.login.codex ? `conectado (${r.login.codex})` : r.login.codex === '' ? 'instalado, sem login' : 'instalado') : 'instalado'),
      c === 'claude' ? null : r[c] ?h('button.btn.small', { title: 'Abre um console para entrar na conta', onclick: () => call('run_in_console', { cwd: 'C:\\', command: LOGIN[c], title: 'Entrar: ' + nomeCli(c) }) }, 'Entrar')
        : h('button.btn.small', { title: INST[c], onclick: () => call('run_in_console', { cwd: 'C:\\', command: INST[c], title: 'Instalar ' + nomeCli(c) }).then(() => toast('Instalando num console. Depois clique em Atualizar.')) }, 'Instalar'),
      // Codex: modelo novo da conta pede CLI nova ("not supported when using Codex with a ChatGPT account").
      c === 'codex' && r[c] ? h('button.btn.small.ghost', { title: 'npm i -g @openai/codex@latest', onclick: () => call('run_in_console', { cwd: 'C:\\', command: 'npm i -g @openai/codex@latest', title: 'Atualizar Codex' }).then(() => toast('Atualizando o Codex num console.')) }, 'Atualizar CLI') : null)),
      h('button.btn.small.ghost', { onclick: () => { listas = null; paintClis(); carregarListas().then(paint); } }, icon('round', 12), 'Atualizar'));
  }
  // Limites por IA: agentes ao mesmo tempo (o app bloqueia acima) e reserva de uso de cada conta.
  const limBox = h('div.limbox');
  const PAD_MAX = { claude: 4, agy: 2, codex: 2, opencode: 2 };
  async function paintLimites(forcar) {
    const st = app.settings; st.limites_agentes ||= {}; st.limites_uso ||= {};
    let r = {}; try { r = await call('agentes', { args: forcar ? ['uso', '--forcar'] : ['uso'] }); } catch { }
    const pct = (v) => (v == null ? '?' : Math.round(v) + '%');
    const usoTxt = (c) => {
      const u = r.uso?.[c];
      if (c === 'opencode') return 'uso depende do provedor (não medido)';
      if (c === 'agy') return u ? `Gemini: 5 h ${pct(u.gemini?.cinco)} · semana ${pct(u.gemini?.semana)} — Claude/GPT: 5 h ${pct(u.outros?.cinco)} · semana ${pct(u.outros?.semana)}` : 'não consegui medir';
      if (c === 'claude') return u ? `5 h ${pct(u.cinco)} · semana ${pct(u.semana)}` : 'medido quando uma sessão roda';
      return u ? (u.cinco == null ? `semana ${pct(u.semana)} (esta conta não tem limite de 5 h)` : `5 h ${pct(u.cinco)} · semana ${pct(u.semana)}`) : 'medido depois do primeiro uso';
    };
    const num = (obj, k, ph, salvar) => h('input', { type: 'number', min: 0, max: k === 'max' || k === 'min' ? 20 : 100, value: obj[k] ?? '', placeholder: ph, style: { width: '70px' },
      onchange: (e) => { const v = e.target.value.trim(); if (v === '') delete obj[k]; else obj[k] = +v; salvar(); } });
    const salvarLim = async (c) => { if (c === 'agy') { const m = st.limites_agentes.agy?.max; if (m >= 1 && m <= 4) st.gemini_max = String(m); } await saveSettings(); };
    clear(limBox).append(h('div.limgrid', null,
      h('b', null, 'IA'), h('b', null, 'Mín.'), h('b', null, 'Máx. ao mesmo tempo'), h('b', null, 'Parar no uso de 5 h (%)'), h('b', null, 'Parar no uso semanal (%)'), h('b', null, 'Uso agora'),
      ...['claude', 'agy', 'codex', 'opencode'].flatMap((c) => {
        const la = (st.limites_agentes[c] ||= {}), lu = (st.limites_uso[c] ||= {});
        const bloq = r.limites?.[c]?.bloqueio, rod = r.limites?.[c]?.rodando;
        return [h('span', null, nomeCli(c)), num(la, 'min', '0', () => salvarLim(c)), num(la, 'max', String(c === 'agy' && st.gemini_max ? st.gemini_max : PAD_MAX[c]), () => salvarLim(c)),
          c === 'opencode' ? h('span.dim', null, '—') : num(lu, 'cinco', 'sem', () => salvarLim(c)), c === 'opencode' ? h('span.dim', null, '—') : num(lu, 'semana', 'sem', () => salvarLim(c)),
          h('span.dim' + (bloq ? '.limbloq' : ''), { title: bloq || '' }, (rod ? `${rod} rodando · ` : '') + usoTxt(c) + (bloq ? ' · reserva atingida' : ''))];
      })),
      h('button.btn.small.ghost', { style: { marginTop: '6px' }, onclick: () => paintLimites(true) }, icon('round', 12), 'Medir agora'));
  }
  const corpo = h('div');
  function paint() {
    const m = cfg(), pn = m.niveis[modo][nivel];
    const conta = (md, n) => PAPEIS.filter(([k]) => definido(m.niveis[md][n][k])).length;
    clear(corpo).append(
      h('div.seg', { style: { margin: '10px 0 6px' } }, MODOS.map((md) => h('button' + (md === modo ? '.on' : ''), { onclick: () => { modo = md; localStorage.setItem('modelos-modo', md); paint(); } }, md))),
      h('div.seg.modniv', { style: { margin: '0 0 10px' } }, NIVEIS.map((n) => { const c = conta(modo, n); return h('button' + (n === nivel ? '.on' : ''), { title: c ? `${c} papel(is) trocado(s)` : 'tudo no padrão do protocolo', onclick: () => { nivel = n; localStorage.setItem('modelos-nivel', n); paint(); } }, n, c ? h('span.modcount', null, String(c)) : null); })),
      h('p.dim', { style: { fontSize: '12.5px' } }, `${modo} ${nivel}: papel em "Padrão do nível" segue o game-protocol (mostrado ao lado). Escolha um modelo só onde quiser trocar; vale para as rodadas de ${modo} no nível ${nivel}.`),
      ...PAPEIS.map(([k, nome, desc, pad]) => { pn[k] = pn[k] || {}; return h('div.modrow', null, h('div', null, h('b', null, nome), h('span.dim', null, desc)), linhaPapel(pn[k], salvar, paint, pad(nivel))); }),
      h('div.row', { style: { gap: '6px', margin: '8px 0 0', flexWrap: 'wrap' } },
        h('button.btn.small.ghost', { title: `Copia os papéis de ${modo} ${nivel} para o mesmo nível dos outros modos`, onclick: () => { for (const md of MODOS) if (md !== modo) m.niveis[md][nivel] = JSON.parse(JSON.stringify(pn)); salvar(); toast(`Copiado para ${nivel} em todos os modos.`, 'ok'); paint(); } }, `Copiar ${nivel} para os outros modos`),
        h('button.btn.small.ghost', { onclick: () => { m.niveis[modo][nivel] = {}; salvar(); paint(); } }, `Voltar ${modo} ${nivel} ao padrão`)),
      h('h4', { style: { marginTop: '18px' } }, 'Papéis próprios'),
      h('p.dim', { style: { fontSize: '12.5px' } }, 'Um modelo para algo específico (ex.: "revisor de shaders", "textos in-game", "level design"). Fica salvo e entra nas rodadas dos modos marcados, em qualquer nível.'),
      ...m.extras.map((x, i) => h('div.modrow', null,
        h('div', null,
          h('input', { value: x.nome || '', placeholder: 'Nome do papel', style: { width: '100%', marginBottom: '4px' }, onchange: (e) => { x.nome = e.target.value; salvar(); } }),
          h('textarea', { rows: 2, value: x.quando || '', placeholder: 'Quando usar e o que ele faz', style: { width: '100%' }, onchange: (e) => { x.quando = e.target.value; salvar(); } }),
          h('div.row', { style: { gap: '8px', fontSize: '12px' } }, MODOS.map((md) => h('label.row', { style: { gap: '4px' } },
            h('input', { type: 'checkbox', checked: !x.modos || x.modos.includes(md), onchange: (e) => { const s = new Set(x.modos || MODOS); e.target.checked ? s.add(md) : s.delete(md); x.modos = [...s]; salvar(); } }), md)))),
        h('div', null, linhaPapel(x, salvar, paint), h('button.btn.small.ghost', { style: { marginTop: '6px' }, onclick: () => { m.extras.splice(i, 1); salvar(); paint(); } }, 'Tirar papel')))),
      h('button.btn.small', { onclick: () => { m.extras.push({ nome: '', quando: '', cli: 'claude', modelo: 'claude-sonnet-5-5' }); salvar(); paint(); } }, icon('plus', 12), 'Papel próprio'));
  }
  root.append(h('h3', null, 'Modelos por papel (game-protocol-papayotron)'),
    h('p.dim', null, 'Quem orquestra, dirige, executa e revisa em cada modo e nível, em qualquer uma das CLIs abaixo. Quando sair um modelo novo, é só escolher aqui; a skill não precisa ser reescrita.'),
    clis,
    h('h4', { style: { marginTop: '14px' } }, 'IA principal do chat'),
    h('p.dim', { style: { fontSize: '12.5px' } }, 'Quem conversa com você no chat e chama os agentes, nos projetos que não escolheram outra no topo do chat. Codex e Antigravity recebem o mesmo prompt do app e chamam os outros papéis pela ponte. O papel Orquestrador de um nível, se definido, vale para as rodadas daquele nível.'),
    select([['claude', 'Claude'], ['codex', 'ChatGPT (Codex)'], ['agy', 'Antigravity']], app.settings.chat_engine || 'claude', async (v) => { app.settings.chat_engine = v; await saveSettings(); toast('Vale para as próximas sessões.', 'ok'); }),
    h('h4', { style: { marginTop: '14px' } }, 'Limites por IA'),
    h('p.dim', { style: { fontSize: '12.5px' } }, 'Máximo = agentes daquela IA rodando ao mesmo tempo (vazio = padrão; 0 = sem limite). Acima dele o app recusa o subagente Claude e a ponte põe a tarefa na fila. Mínimo é só uma orientação para a IA dividir o trabalho. A reserva para de usar aquela conta quando o uso passar do número (ex.: semanal 90 guarda 10% da semana).'),
    limBox, corpo);
  paintClis(); paint(); paintLimites(false); carregarListas().then(paint);
  return root;
}

/** Texto da rodada (vai para .papayotron/modelos-rodada.md). Devolve também o modelo Claude do orquestrador, se houver. */
export function modelosRodada(modo, nivel, motorAtual = 'claude') {
  const m = cfg(), pn = m.niveis[modo]?.[nivel] || {};
  const def = PAPEIS.filter(([k]) => definido(pn[k]));
  const extras = m.extras.filter((x) => x.nome && definido(x) && (!x.modos || x.modos.includes(modo)));
  const orq = ['claude', 'codex', 'agy'].includes(pn.orquestrador?.cli) && pn.orquestrador?.modelo ? pn.orquestrador : null;
  // Sessão em Claude: papéis Claude são subagentes; em Codex/Antigravity, tudo vai pela ponte.
  const motor = orq ? orq.cli : motorAtual;
  if (!def.length && !extras.length) return { doc: '', orq: null };
  const como = (v) => v.cli === 'claude' && motor === 'claude'
    ? `subagente (Agent) com \`model: ${v.modelo}\`${v.esforco ? ` e \`effort: ${v.esforco}\`` : ''}`
    : `ponte: \`node "$PAPAYOTRON_AGENTES" rodar --cli ${v.cli} --modelo ${v.modelo}${v.esforco ? ` --esforco ${v.esforco}` : ''}${v.provedor ? ` --provedor ${v.provedor}` : ''} --titulo "…" --tarefa .papayotron/agentes/<papel>-<assunto>.md (--so-leitura | --escopo "…")\``;
  const linhas = def.map(([k, nome, desc, pad]) => {
    const v = pn[k], mod = `${nomeCli(v.cli)} \`${v.modelo}\`${v.esforco ? ` (${v.esforco})` : ''}`;
    if (k === 'orquestrador' && orq) return `- **${nome}:** ${mod}: é esta sessão (o app já a abriu nesse modelo). ${desc}`;
    return `- **${nome}:** ${mod} (no lugar de: ${pad(nivel)}). ${desc}\n  Como chamar: ${como(v)}.`;
  });
  const ex = extras.map((x) => `- **${x.nome}** (papel próprio): ${nomeCli(x.cli)} \`${x.modelo}\`. Quando usar: ${x.quando || '—'}\n  Como chamar: ${como(x)}.`);
  const doc = [`## Modelos por papel nesta rodada (${modo} ${nivel}) — configurados pelo usuário`,
    `Siga a seção "Versão Papayotron" do game-protocol-papayotron. Objetivo, critérios de pronto, regras de limite e escalonamento continuam os do nível ${nivel}; só muda quem faz os papéis listados aqui. Papel ausente segue a tabela do nível.`,
    'O usuário escolheu estes modelos: quando o trabalho chegar num desses papéis, use o modelo indicado em vez de fazer você mesmo.',
    'Depois de rodar pela ponte, espere com `node "$PAPAYOTRON_AGENTES" aguardar <id>` (ou siga trabalhando e confira depois) e leia o relatório. Direção, revisão final e debate usam `--so-leitura` e respondem no formato da revisão (Problema, Por que importa, Como corrigir, Como verificar); execução usa `--escopo` com os arquivos da parte dele.', '',
    ...linhas, ...ex].join('\n') + '\n';
  return { doc, orq };
}
