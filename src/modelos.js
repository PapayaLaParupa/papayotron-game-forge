// Ajustes › Modelos: quem faz cada papel do game-protocol-papayotron em cada MODO e NÍVEL (Complexidade Alto,
// Polimento Master…), em qualquer CLI (Claude, Antigravity, ChatGPT/Codex, OpenCode), mais papéis próprios.
// No início da rodada vira .papayotron/modelos-rodada.md, que o app põe no prompt de sistema e a skill lê.
import { call } from './api.js';
import { h, clear, icon, toast, select } from './ui.js';
import { app, saveSettings } from './main.js';

export const MODOS = ['Complexidade', 'Polimento', 'Expansão'];
export const NIVEIS = ['Normal', 'Médio', 'Alto', 'Máximo', 'Máximo+', 'Máximo++', 'Máximo+++', 'Legendary', 'Master', 'Master+', 'Studio'];
// Padrão do game-protocol (tabela "Níveis e graus"): quem dirige, executa e revisa em cada nível.
const PADRAO = {
  'Normal': ['Sonnet', 'Sonnet', 'revisor (Sonnet), nota ≥ 8'],
  'Médio': ['Opus (2 ou 3 auditorias)', 'Sonnet', 'Opus'],
  'Alto': ['Opus', 'Sonnet; Opus nas animações e bloqueios', 'Opus'],
  'Máximo': ['Opus', 'Opus', 'Opus, passe separado'],
  'Máximo+': ['Opus (esforço xhigh)', 'Opus (esforço xhigh)', 'Opus, passe separado'],
  'Máximo++': ['Opus (esforço max)', 'Opus (esforço max)', 'Opus, passe separado'],
  'Máximo+++': ['Opus', 'vários Opus em paralelo (ultracode)', 'Opus, passe separado'],
  'Legendary': ['Fable 5.2', 'Fable 5.2', 'Fable 5.2, passe separado'],
  'Master': ['Fable 5.2 (não executa)', 'Opus', 'Fable 5.2'],
  'Master+': ['Fable 5.2', 'Opus; Fable no que pede olho', 'Fable 5.2'],
  'Studio': ['Fable 5.2 (não executa)', 'vários Opus (ultracode)', 'Fable 5.2'],
};
// [chave, nome, descrição, padrão(nível) → texto]
export const PAPEIS = [
  ['orquestrador', 'Orquestrador (sessão principal)', 'Conversa com você, divide o trabalho em packets, chama os outros papéis e aprova cada etapa. Com modelo Claude, o app abre a sessão da rodada nesse modelo; com outra CLI, a sessão consulta esse modelo em cada decisão.', () => 'o modelo escolhido no chat do projeto'],
  ['diretor', 'Diretor (quem dirige)', 'Moodboard, discussão criativa, MASTER_BRIEF e packets, avaliação dos checkpoints e nota final (passos 4 a 6, plano do 8 e 10).', (n) => PADRAO[n][0]],
  ['executor', 'Executor (quem executa)', 'Implementa sistemas, cenas e assets (passos 8 e 9).', (n) => PADRAO[n][1]],
  ['revisor', 'Revisor (quem revisa)', 'Avaliação com evidência e nota (passo 10).', (n) => PADRAO[n][2]],
  ['mecanico', 'Executor de tarefas mecânicas', 'Importar e exportar, testes headless, capturas, pranchas, conversões e relatório.', () => 'o executor do nível'],
  ['debate', 'Parceiro de debate', 'Contesta o diretor na discussão criativa (Master, Master+ e Studio).', () => 'o executor (Opus)'],
  ['extra', 'Força extra', 'Até 2 agentes a mais quando uma frente atrasa ou trava.', () => 'o executor do nível'],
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
  try { const r = await call('agentes', { args: ['modelos', '--cli', 'codex'] }); listas.codex = (r.modelos || []).map((m) => [m, m]); } catch { }
  return listas;
}

/** Linha de um papel: CLI, modelo, esforço/provedor. v é o objeto salvo do papel (muda no lugar). */
function linhaPapel(v, salvar, repaint, padrao) {
  const cli = v.cli || '';
  const parts = [select(CLIS, cli, (x) => { v.cli = x; v.modelo = x === 'claude' ? 'claude-opus-5-5' : ''; v.esforco = ''; v.provedor = ''; salvar(); repaint(); })];
  if (cli) {
    const lista = (listas && listas[cli]) || [];
    const dl = 'dl-' + Math.random().toString(36).slice(2);
    parts.push(h('input', { list: dl, value: v.modelo || '', placeholder: cli === 'opencode' ? 'provedor/modelo' : 'modelo', style: { width: '230px' }, onchange: (e) => { v.modelo = e.target.value.trim(); salvar(); repaint(); } }),
      h('datalist', { id: dl }, lista.map(([id, nome]) => h('option', { value: id }, nome !== id ? nome : null))));
    if (ESF[cli]) parts.push(select(ESF[cli], v.esforco || '', (x) => { v.esforco = x; salvar(); }));
    if (cli === 'codex') parts.push(select([['', 'provedor do config'], ['chatgpt', 'login ChatGPT']], v.provedor || '', (x) => { v.provedor = x; salvar(); }));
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
      : h('span.dim', null, r[c] ? 'instalado' : 'não instalado'),
      c === 'claude' ? null : r[c] ?h('button.btn.small', { title: 'Abre um console para entrar na conta', onclick: () => call('run_in_console', { cwd: 'C:\\', command: LOGIN[c], title: 'Entrar: ' + nomeCli(c) }) }, 'Entrar')
        : h('button.btn.small', { title: INST[c], onclick: () => call('run_in_console', { cwd: 'C:\\', command: INST[c], title: 'Instalar ' + nomeCli(c) }).then(() => toast('Instalando num console. Depois clique em Atualizar.')) }, 'Instalar'))),
      h('button.btn.small.ghost', { onclick: () => { listas = null; paintClis(); carregarListas().then(paint); } }, icon('round', 12), 'Atualizar'));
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
    clis, corpo);
  paintClis(); paint(); carregarListas().then(paint);
  return root;
}

/** Texto da rodada (vai para .papayotron/modelos-rodada.md). Devolve também o modelo Claude do orquestrador, se houver. */
export function modelosRodada(modo, nivel) {
  const m = cfg(), pn = m.niveis[modo]?.[nivel] || {};
  const def = PAPEIS.filter(([k]) => definido(pn[k]));
  const extras = m.extras.filter((x) => x.nome && definido(x) && (!x.modos || x.modos.includes(modo)));
  const orq = pn.orquestrador?.cli === 'claude' && pn.orquestrador?.modelo ? pn.orquestrador : null;
  if (!def.length && !extras.length) return { doc: '', orq: null };
  const como = (v) => v.cli === 'claude'
    ? `subagente (Agent) com \`model: ${v.modelo}\`${v.esforco ? ` e \`effort: ${v.esforco}\`` : ''}`
    : `ponte: \`node "$PAPAYOTRON_AGENTES" rodar --cli ${v.cli} --modelo ${v.modelo}${v.esforco ? ` --esforco ${v.esforco}` : ''}${v.provedor ? ` --provedor ${v.provedor}` : ''} --titulo "…" --tarefa .papayotron/agentes/<papel>-<assunto>.md (--so-leitura | --escopo "…")\``;
  const linhas = def.map(([k, nome, desc, pad]) => {
    const v = pn[k], mod = `${nomeCli(v.cli)} \`${v.modelo}\`${v.esforco ? ` (${v.esforco})` : ''}`;
    if (k === 'orquestrador' && v.cli === 'claude') return `- **${nome}:** ${mod}: é esta sessão (o app já a abriu nesse modelo). ${desc}`;
    return `- **${nome}:** ${mod} (no lugar de: ${pad(nivel)}). ${desc}\n  Como chamar: ${como(v)}.`;
  });
  const ex = extras.map((x) => `- **${x.nome}** (papel próprio): ${nomeCli(x.cli)} \`${x.modelo}\`. Quando usar: ${x.quando || '—'}\n  Como chamar: ${como(x)}.`);
  const doc = [`## Modelos por papel nesta rodada (${modo} ${nivel}) — configurados pelo usuário`,
    `Siga a seção "Versão Papayotron" do game-protocol-papayotron. O fluxo, a cadência, os gates e a regra de parada continuam os do nível ${nivel}; só muda quem faz os papéis listados aqui. Papel ausente segue a tabela do nível normalmente.`,
    'Depois de rodar pela ponte, espere com `node "$PAPAYOTRON_AGENTES" aguardar <id>` (ou siga trabalhando e confira depois) e leia o relatório. Revisões e decisões de diretor/revisor/debate usam `--so-leitura`; execução usa `--escopo` com os arquivos do packet.', '',
    ...linhas, ...ex].join('\n') + '\n';
  return { doc, orq };
}
