// Ajustes › Modelos: quem faz cada papel do game-protocol-papayotron em cada MODO e NÍVEL (Complexidade Alto,
// Polimento Master…), em qualquer CLI (Claude, Antigravity, ChatGPT/Codex, OpenCode), mais papéis próprios.
// No início da rodada vira .papayotron/modelos-rodada.md, que o app põe no prompt de sistema e a skill lê.
import { call } from './api.js';
import { h, clear, icon, toast, select } from './ui.js';
import { app, saveSettings } from './main.js';
import { estruturaCfg, SECOES_PADRAO, DIRETRIZ_PADRAO } from './estrutura.js';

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
// Um papel pode ter vários modelos (cada um com sua área ou caso e seu esforço). O formato antigo era um
// objeto só: vira lista de um item na leitura, sem perder nada.
const comoLista = (v) => (Array.isArray(v) ? v : v && (v.cli || v.modelo) ? [v] : []);
const definidos = (v) => comoLista(v).filter(definido);
const clone = (x) => JSON.parse(JSON.stringify(x));

/** settings.modelos = {
 *   niveis: { [modo]: { [nivel]: { [papel]: [{cli, modelo, esforco, provedor, quando}] } } },
 *   extras: [{nome, quando, modos, alvos, agentes:[…]}]   (papéis próprios gerais; alvos = níveis/perfis, vazio = todos)
 *   perfis: [{id, nome, base, modos, fluxo, gerais, papeis:[{chave, nome, desc, agentes:[…]}]}] } */
const cfg = () => {
  const m = app.settings.modelos || {};
  m.niveis = m.niveis || {}; m.extras = m.extras || []; m.perfis = m.perfis || []; delete m.modos;
  for (const md of MODOS) {
    m.niveis[md] = m.niveis[md] || {};
    for (const n of NIVEIS) { const pn = (m.niveis[md][n] = m.niveis[md][n] || {}); for (const k of Object.keys(pn)) pn[k] = comoLista(pn[k]); }
  }
  for (const x of m.extras) if (!x.agentes) { x.agentes = definido(x) ? [{ cli: x.cli, modelo: x.modelo, esforco: x.esforco || '', provedor: x.provedor || '' }] : []; delete x.cli; delete x.modelo; delete x.esforco; delete x.provedor; }
  app.settings.modelos = m; return m;
};
/** Perfis próprios disponíveis num modo (para o lançador de rodada). */
export const perfisDe = (modo) => cfg().perfis.filter((p) => p.nome && (!p.modos || p.modos.includes(modo)));
export const perfilPorId = (id) => cfg().perfis.find((p) => p.id === id) || null;
const NOME_ESF = { low: 'baixo', medium: 'médio', high: 'alto', xhigh: 'muito alto', max: 'máximo', ultra: 'ultra', persistent: 'persistente' };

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
    const esfCodex = cli === 'codex' && listas?.codexEsf?.[v.modelo]?.length ? [['', 'esforço padrão'], ...listas.codexEsf[v.modelo].map((e) => [e, NOME_ESF[e] || e])] : null;
    if (esfCodex || ESF[cli]) parts.push(select(esfCodex || ESF[cli], v.esforco || '', (x) => { v.esforco = x; salvar(); }));
    if (cli === 'codex') parts.push(select([['', 'conta do Codex'], ['chatgpt', 'forçar login ChatGPT']], v.provedor || '', (x) => { v.provedor = x; salvar(); }));
    if (cli === 'agy') parts.push(h('span.dim', { style: { fontSize: '12px' } }, 'esforço no nome do modelo (low, high…)'));
  } else if (padrao) parts.push(h('span.dim', { style: { fontSize: '12px' } }, 'protocolo: ' + padrao));
  return h('div.row', { style: { gap: '6px', flexWrap: 'wrap', alignItems: 'center' } }, ...parts);
}

/** Modelos de um papel: um ou vários, cada um com a área ou o caso em que entra. arr muda no lugar.
 *  Vazio = "Padrão do nível" (ou "o orquestrador escolhe", num papel próprio). unico = só um modelo (orquestrador). */
function linhaAgentes(arr, salvar, repaint, padrao, unico) {
  const box = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px' } });
  if (!arr.length) {
    // Escolher uma CLI aqui cria o primeiro modelo do papel.
    const novo = {};
    box.append(linhaPapel(novo, () => { if (novo.cli) { arr.push(novo); salvar(); } }, repaint, padrao || 'o orquestrador escolhe'));
    return box;
  }
  arr.forEach((v, i) => box.append(h('div.modag', null,
    linhaPapel(v, salvar, repaint),
    unico ? null : h('div.row', { style: { gap: '6px', alignItems: 'center' } },
      h('input', { value: v.quando || '', placeholder: arr.length > 1 ? 'Área ou caso deste modelo (ex.: "sistemas e gameplay", "só UI e shaders", "quando travar 2 vezes")' : 'Área ou caso (opcional)', style: { flex: '1' },
        onchange: (e) => { v.quando = e.target.value.trim(); salvar(); } }),
      h('button.btn.small.ghost', { title: 'Tirar este modelo do papel', onclick: () => { arr.splice(i, 1); salvar(); repaint(); } }, '✕')))));
  if (!unico) box.append(h('button.btn.small.ghost', { style: { alignSelf: 'flex-start' }, title: 'Outro modelo no mesmo papel (ex.: Opus e Astra dividindo a execução por área)',
    onclick: () => { arr.push({ cli: 'claude', modelo: 'claude-opus-5-5', esforco: '', quando: '' }); salvar(); repaint(); } }, icon('plus', 12), 'Outro modelo neste papel'));
  return box;
}

export function modelosView() {
  const root = h('div.modv');
  let modo = localStorage.getItem('modelos-modo') || MODOS[0];
  let nivel = localStorage.getItem('modelos-nivel') || 'Master';
  if (!NIVEIS.includes(nivel) && !nivel.startsWith('perfil:')) nivel = 'Master';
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
  // Estrutura da rodada: o formato de brief/revisão que deu certo, editável e desligável.
  const estBox = h('div.estbox');
  function paintEstrutura() {
    const m = (app.settings.modelos ||= {}), e = (m.estrutura ||= {}), c = estruturaCfg();
    const chk = (k, txt, tit) => h('label.row', { style: { gap: '5px' }, title: tit || '' }, h('input', { type: 'checkbox', checked: !!c[k], onchange: (ev) => { e[k] = ev.target.checked; salvar(); paintEstrutura(); } }), txt);
    clear(estBox).append(
      h('div.row', { style: { gap: '14px', flexWrap: 'wrap', alignItems: 'center' } },
        chk('ligada', h('b', null, 'Ligada')),
        h('label.row', { style: { gap: '5px' } }, h('span.dim', null, 'a partir do nível'), select(NIVEIS.map((n) => [n, n]), c.aPartirDe, (v) => { e.aPartirDe = v; salvar(); })),
        chk('brief', 'brief com seções', 'A IA escreve design/R<nn>_BRIEF.md com as seções abaixo; o app confere os títulos e avisa uma vez do que faltar.'),
        chk('rastreio', 'rastreio dos pedidos', 'O app gera design/R<nn>_RASTREIO.md com uma linha por cartão aberto e feedback novo.'),
        chk('parada', 'regra de parada', 'Relatório pronto com linhas do rastreio em aberto e orçamento sobrando: o app pede para terminar em vez de dar a rodada por completa.'),
        h('label.row', { style: { gap: '5px' }, title: 'Quantas vezes o app pede para fechar as linhas abertas antes de dar a rodada por completa mesmo assim' }, h('span.dim', null, 'cobranças'),
          h('input', { type: 'number', min: 0, max: 9, value: c.cobrancas, style: { width: '55px' }, onchange: (ev) => { e.cobrancas = Math.max(0, +ev.target.value || 0); salvar(); } }))),
      h('div.optrow', { style: { marginTop: '8px' } },
        h('label.field', { style: { flex: '1' } }, h('span', null, 'Seções do brief (uma por linha)'),
          h('textarea', { rows: 8, value: c.secoesLista.join('\n'), style: { width: '100%' }, onchange: (ev) => { e.secoes = ev.target.value; salvar(); } })),
        h('label.field', { style: { flex: '2' } }, h('span', null, 'Diretriz (vai para a IA como está)'),
          h('textarea', { rows: 8, value: c.diretrizTexto, style: { width: '100%' }, onchange: (ev) => { e.diretriz = ev.target.value; salvar(); } }))),
      h('div.row', { style: { gap: '8px', alignItems: 'center', flexWrap: 'wrap' } },
        h('label.row', { style: { gap: '5px' } }, h('span.dim', null, 'Skill da estrutura (opcional)'),
          h('input', { value: c.skill || '', placeholder: 'nome da skill, se você tiver uma', style: { width: '260px' }, onchange: (ev) => { e.skill = ev.target.value.trim(); salvar(); } })),
        h('button.btn.small.ghost', { title: 'Volta seções e diretriz ao texto que vem com o app', onclick: () => { delete e.secoes; delete e.diretriz; salvar(); paintEstrutura(); } }, 'Voltar o texto ao padrão')));
  }
  paintEstrutura();
  const corpo = h('div');
  // nivel = nome de um nível do protocolo ou 'perfil:<id>' (perfil próprio do usuário).
  const perfilSel = () => (nivel.startsWith('perfil:') ? cfg().perfis.find((p) => 'perfil:' + p.id === nivel) || null : null);
  const novoPerfil = (base, origem) => {
    const m = cfg(), id = Math.random().toString(36).slice(2, 9);
    const pn = origem || {};
    const p = { id, nome: `Meu ${base}`, base, modos: null, fluxo: '', gerais: true,
      papeis: PAPEIS.map(([k, nome, desc]) => ({ chave: k, nome, desc, agentes: clone(comoLista(pn[k])) })) };
    m.perfis.push(p); nivel = 'perfil:' + id; localStorage.setItem('modelos-nivel', nivel); salvar(); paint();
  };
  // Papéis próprios gerais: em que níveis e perfis entram (vazio = em todos).
  function alvosExtra(x) {
    const m = cfg(), opts = [...NIVEIS.map((n) => [n, n]), ...m.perfis.filter((p) => p.nome).map((p) => ['perfil:' + p.id, '★ ' + p.nome])];
    const box = h('div.row', { style: { gap: '6px', fontSize: '12px', flexWrap: 'wrap' } });
    const pintar = () => clear(box).append(
      h('span.dim', null, 'Entra em:'),
      h('button.btn.small' + (!x.alvos?.length ? '' : '.ghost'), { onclick: () => { delete x.alvos; salvar(); pintar(); } }, 'todos'),
      ...opts.map(([v, nome]) => h('button.btn.small' + (x.alvos?.includes(v) ? '' : '.ghost'), {
        onclick: () => { const s = new Set(x.alvos || []); s.has(v) ? s.delete(v) : s.add(v); x.alvos = [...s]; if (!x.alvos.length) delete x.alvos; salvar(); pintar(); } }, nome)));
    pintar(); return box;
  }
  function papeisProprios(m) {
    return [h('h4', { style: { marginTop: '18px' } }, 'Papéis próprios gerais'),
      h('p.dim', { style: { fontSize: '12.5px' } }, 'Um modelo para algo específico (ex.: "revisor de shaders", "textos in-game", "props 3D"). Entra nas rodadas dos modos marcados e nos níveis e perfis escolhidos (vazio = todos). Para um papel só de um perfil, crie o papel dentro do perfil.'),
      ...m.extras.map((x, i) => h('div.modrow', null,
        h('div', null,
          h('input', { value: x.nome || '', placeholder: 'Nome do papel', style: { width: '100%', marginBottom: '4px' }, onchange: (e) => { x.nome = e.target.value; salvar(); } }),
          h('textarea', { rows: 2, value: x.quando || '', placeholder: 'Quando usar e o que ele faz', style: { width: '100%' }, onchange: (e) => { x.quando = e.target.value; salvar(); } }),
          h('div.row', { style: { gap: '8px', fontSize: '12px' } }, MODOS.map((md) => h('label.row', { style: { gap: '4px' } },
            h('input', { type: 'checkbox', checked: !x.modos || x.modos.includes(md), onchange: (e) => { const s = new Set(x.modos || MODOS); e.target.checked ? s.add(md) : s.delete(md); x.modos = [...s]; salvar(); } }), md))),
          alvosExtra(x)),
        h('div', null, linhaAgentes(x.agentes, salvar, paint), h('button.btn.small.ghost', { style: { marginTop: '6px' }, onclick: () => { m.extras.splice(i, 1); salvar(); paint(); } }, 'Tirar papel')))),
      h('button.btn.small', { onclick: () => { m.extras.push({ nome: '', quando: '', agentes: [{ cli: 'claude', modelo: 'claude-sonnet-5-5', esforco: '', quando: '' }] }); salvar(); paint(); } }, icon('plus', 12), 'Papel próprio geral')];
  }
  function paintPerfil(m, pf) {
    const pad = (k) => PAPEIS.find(([c]) => c === k)?.[3](pf.base);
    return [
      h('div.modperfil', null,
        h('div.row', { style: { gap: '10px', flexWrap: 'wrap', alignItems: 'flex-end' } },
          h('label.field', { style: { flex: '1', minWidth: '220px' } }, h('span', null, 'Nome do perfil'),
            h('input', { value: pf.nome, onchange: (e) => { pf.nome = e.target.value.trim() || pf.nome; salvar(); paint(); } })),
          h('label.field', null, h('span', null, 'Regras do nível (gates, nota mínima, parada)'),
            select(NIVEIS.map((n) => [n, n]), pf.base, (v) => { pf.base = v; salvar(); paint(); }))),
        h('div.row', { style: { gap: '10px', fontSize: '12.5px', margin: '4px 0 8px', flexWrap: 'wrap' } },
          h('span.dim', null, 'Aparece em:'),
          ...MODOS.map((md) => h('label.row', { style: { gap: '4px' } },
            h('input', { type: 'checkbox', checked: !pf.modos || pf.modos.includes(md), onchange: (e) => { const s = new Set(pf.modos || MODOS); e.target.checked ? s.add(md) : s.delete(md); pf.modos = s.size === MODOS.length ? null : [...s]; salvar(); } }), md)),
          h('label.row', { style: { gap: '4px', marginLeft: '12px' }, title: 'Os papéis próprios gerais (lá embaixo) que valem para este perfil' },
            h('input', { type: 'checkbox', checked: pf.gerais !== false, onchange: (e) => { pf.gerais = e.target.checked; salvar(); } }), 'incluir os papéis próprios gerais'),
          h('label.row', { style: { gap: '4px', marginLeft: '12px' }, title: 'Estrutura da rodada (brief, rastreio, parada): padrão = segue o nível mínimo definido lá em cima' },
            h('span.dim', null, 'Estrutura da rodada:'),
            select([['', 'padrão'], ['sim', 'sempre'], ['nao', 'nunca']], pf.estrutura === true ? 'sim' : pf.estrutura === false ? 'nao' : '', (v) => { if (v === 'sim') pf.estrutura = true; else if (v === 'nao') pf.estrutura = false; else delete pf.estrutura; salvar(); }))),
        h('label.field', null, h('span', null, 'Como a equipe trabalha (opcional; vai para a IA como está)'),
          h('textarea', { rows: 3, value: pf.fluxo || '', placeholder: 'Ex.: Fable planeja → Opus e Astra executam em áreas separadas → Neon gera os modelos 3D de props → Fable revisa → Sonnet junta tudo e roda os testes.',
            style: { width: '100%' }, onchange: (e) => { pf.fluxo = e.target.value; salvar(); } }))),
      h('p.dim', { style: { fontSize: '12.5px' } }, `Neste perfil a equipe é só a lista abaixo: papel tirado não existe na rodada. Papel sem modelo segue o padrão do nível ${pf.base}. Nome e descrição de cada papel podem ser mudados; a descrição é o que a IA lê.`),
      ...pf.papeis.map((r, i) => h('div.modrow', null,
        h('div', null,
          h('input', { value: r.nome || '', placeholder: 'Nome do papel', style: { width: '100%', fontWeight: '600', marginBottom: '4px' }, onchange: (e) => { r.nome = e.target.value; salvar(); } }),
          h('textarea', { rows: 2, value: r.desc || '', placeholder: 'O que este papel faz e quando entra', style: { width: '100%' }, onchange: (e) => { r.desc = e.target.value; salvar(); } }),
          h('div.row', { style: { gap: '6px' } },
            i > 0 ? h('button.btn.small.ghost', { title: 'Subir', onclick: () => { pf.papeis.splice(i - 1, 0, pf.papeis.splice(i, 1)[0]); salvar(); paint(); } }, '↑') : null,
            r.chave === 'orquestrador' ? h('span.dim', { style: { fontSize: '12px' } }, 'sessão principal: um modelo só') : h('button.btn.small.ghost', { onclick: () => { pf.papeis.splice(i, 1); salvar(); paint(); } }, 'Tirar papel'))),
        linhaAgentes(r.agentes || (r.agentes = []), salvar, paint, r.chave ? pad(r.chave) : null, r.chave === 'orquestrador'))),
      h('div.row', { style: { gap: '6px', margin: '8px 0 0', flexWrap: 'wrap' } },
        h('button.btn.small', { onclick: () => { pf.papeis.push({ chave: null, nome: '', desc: '', agentes: [] }); salvar(); paint(); } }, icon('plus', 12), 'Papel neste perfil'),
        ...PAPEIS.filter(([k]) => !pf.papeis.some((r) => r.chave === k)).map(([k, nome, desc]) => h('button.btn.small.ghost', { title: 'Devolver um papel padrão que foi tirado', onclick: () => { pf.papeis.push({ chave: k, nome, desc, agentes: [] }); salvar(); paint(); } }, '+ ' + nome)),
        h('button.btn.small.ghost', { onclick: () => { const c = clone(pf); c.id = Math.random().toString(36).slice(2, 9); c.nome = pf.nome + ' (cópia)'; m.perfis.push(c); nivel = 'perfil:' + c.id; localStorage.setItem('modelos-nivel', nivel); salvar(); paint(); } }, 'Duplicar perfil'),
        h('button.btn.small.ghost', { onclick: () => { if (!confirm(`Apagar o perfil "${pf.nome}"?`)) return; m.perfis.splice(m.perfis.indexOf(pf), 1); nivel = pf.base; localStorage.setItem('modelos-nivel', nivel); salvar(); paint(); } }, 'Apagar perfil')),
    ];
  }
  function paint() {
    const m = cfg(), pf = perfilSel();
    if (nivel.startsWith('perfil:') && !pf) nivel = 'Master';
    const conta = (md, n) => PAPEIS.filter(([k]) => definidos(m.niveis[md][n][k]).length).length;
    const barra = h('div.seg.modniv', { style: { margin: '0 0 10px' } },
      ...NIVEIS.map((n) => { const c = conta(modo, n); return h('button' + (n === nivel ? '.on' : ''), { title: c ? `${c} papel(is) trocado(s)` : 'tudo no padrão do protocolo', onclick: () => { nivel = n; localStorage.setItem('modelos-nivel', n); paint(); } }, n, c ? h('span.modcount', null, String(c)) : null); }),
      ...m.perfis.map((p) => h('button.modpf' + ('perfil:' + p.id === nivel ? '.on' : ''), { title: `Perfil próprio (regras do ${p.base})${p.modos ? ' · só em ' + p.modos.join(', ') : ''}`, onclick: () => { nivel = 'perfil:' + p.id; localStorage.setItem('modelos-nivel', nivel); paint(); } }, '★ ' + (p.nome || 'sem nome'))),
      h('button.modpf', { title: 'Perfil com nome, papéis e quantidade de modelos à sua escolha, baseado nas regras de um nível', onclick: () => novoPerfil(pf ? pf.base : nivel, pf ? null : m.niveis[modo][nivel]) }, '+ Perfil'));
    if (pf) {
      clear(corpo).append(barra, ...paintPerfil(m, pf), ...papeisProprios(m));
      return;
    }
    const pn = m.niveis[modo][nivel];
    clear(corpo).append(
      h('div.seg', { style: { margin: '10px 0 6px' } }, MODOS.map((md) => h('button' + (md === modo ? '.on' : ''), { onclick: () => { modo = md; localStorage.setItem('modelos-modo', md); paint(); } }, md))),
      barra,
      h('p.dim', { style: { fontSize: '12.5px' } }, `${modo} ${nivel}: papel em "Padrão do nível" segue o game-protocol (mostrado ao lado). Escolha um modelo só onde quiser trocar; vale para as rodadas de ${modo} no nível ${nivel}. Um papel pode ter mais de um modelo, cada um com a sua área.`),
      ...PAPEIS.map(([k, nome, desc, pad]) => { pn[k] = comoLista(pn[k]); return h('div.modrow', null, h('div', null, h('b', null, nome), h('span.dim', null, desc)), linhaAgentes(pn[k], salvar, paint, pad(nivel), k === 'orquestrador')); }),
      h('div.row', { style: { gap: '6px', margin: '8px 0 0', flexWrap: 'wrap' } },
        h('button.btn.small', { title: 'Cria um perfil próprio começando com estes papéis e modelos: aí dá para renomear, tirar e criar papéis', onclick: () => novoPerfil(nivel, pn) }, icon('plus', 12), `Criar perfil a partir de ${nivel}`),
        h('button.btn.small.ghost', { title: `Copia os papéis de ${modo} ${nivel} para o mesmo nível dos outros modos`, onclick: () => { for (const md of MODOS) if (md !== modo) m.niveis[md][nivel] = clone(pn); salvar(); toast(`Copiado para ${nivel} em todos os modos.`, 'ok'); paint(); } }, `Copiar ${nivel} para os outros modos`),
        h('button.btn.small.ghost', { onclick: () => { m.niveis[modo][nivel] = {}; salvar(); paint(); } }, `Voltar ${modo} ${nivel} ao padrão`)),
      ...papeisProprios(m));
  }
  root.append(h('h3', null, 'Modelos por papel (game-protocol-papayotron)'),
    h('p.dim', null, 'Quem orquestra, dirige, executa e revisa em cada modo e nível, em qualquer uma das CLIs abaixo. Quando sair um modelo novo, é só escolher aqui; a skill não precisa ser reescrita.'),
    clis,
    h('h4', { style: { marginTop: '14px' } }, 'IA principal do chat'),
    h('p.dim', { style: { fontSize: '12.5px' } }, 'Quem conversa com você no chat e chama os agentes, nos projetos que não escolheram outra no topo do chat. Codex e Antigravity recebem o mesmo prompt do app e chamam os outros papéis pela ponte. O papel Orquestrador de um nível, se definido, vale para as rodadas daquele nível.'),
    select([['claude', 'Claude'], ['codex', 'ChatGPT (Codex)'], ['agy', 'Antigravity']], app.settings.chat_engine || 'claude', async (v) => { app.settings.chat_engine = v; await saveSettings(); toast('Vale para as próximas sessões.', 'ok'); }),
    h('h4', { style: { marginTop: '14px' } }, 'Limites por IA'),
    h('p.dim', { style: { fontSize: '12.5px' } }, 'Máximo = agentes daquela IA rodando ao mesmo tempo (vazio = padrão; 0 = sem limite). Acima dele o app recusa o subagente Claude e a ponte põe a tarefa na fila. Mínimo é só uma orientação para a IA dividir o trabalho. A reserva para de usar aquela conta quando o uso passar do número (ex.: semanal 90 guarda 10% da semana).'),
    limBox,
    h('h4', { style: { marginTop: '14px' } }, 'Estrutura da rodada'),
    h('p.dim', { style: { fontSize: '12.5px' } }, 'Formato de brief e revisão que vale para qualquer modelo que dirigir a rodada. O app gera o rastreio dos seus pedidos, confere as seções do brief e só dá a rodada por completa com o rastreio fechado (ou o orçamento no fim). Nada força um modelo a um papel; tudo aqui pode ser editado ou desligado, e cada perfil pode usar ou não.'),
    estBox, corpo);
  paintClis(); paint(); paintLimites(false); carregarListas().then(paint);
  return root;
}

/** Texto da rodada (vai para .papayotron/modelos-rodada.md). Devolve também o orquestrador (abre a sessão nessa IA) e o perfil.
 *  perfilId: perfil próprio do usuário (a equipe dele substitui a tabela de papéis do nível base). */
export function modelosRodada(modo, nivel, motorAtual = 'claude', perfilId = null) {
  const m = cfg(), pf = perfilId ? m.perfis.find((p) => p.id === perfilId) || null : null;
  const pn = m.niveis[modo]?.[nivel] || {};
  const base = pf ? pf.base : nivel, alvo = pf ? 'perfil:' + pf.id : nivel;
  // Papéis da rodada: [chave, nome, desc, modelos, padrão]
  const papeis = pf
    ? pf.papeis.filter((r) => r.nome || r.chave).map((r) => [r.chave, r.nome || PAPEIS.find(([k]) => k === r.chave)?.[1], r.desc || '', definidos(r.agentes), r.chave ? PAPEIS.find(([k]) => k === r.chave)?.[3](base) : null])
    : PAPEIS.map(([k, nome, desc, pad]) => [k, nome, desc, definidos(pn[k]), pad(nivel)]);
  const extras = (pf && pf.gerais === false ? [] : m.extras).filter((x) => x.nome && definidos(x.agentes).length && (!x.modos || x.modos.includes(modo)) && (!x.alvos?.length || x.alvos.includes(alvo)));
  const orqR = papeis.find(([k]) => k === 'orquestrador'), o0 = orqR?.[3][0];
  const orq = o0 && ['claude', 'codex', 'agy'].includes(o0.cli) ? o0 : null;
  // Sessão em Claude: papéis Claude são subagentes; em Codex/Antigravity, tudo vai pela ponte.
  const motor = orq ? orq.cli : motorAtual;
  if (!pf && !papeis.some(([, , , ms]) => ms.length) && !extras.length) return { doc: '', orq: null, perfil: null };
  const esf = (v) => (v.esforco ? `esforço ${NOME_ESF[v.esforco] || v.esforco}` : v.cli === 'agy' ? 'esforço do nome do modelo' : 'esforço padrão');
  const mod = (v) => `${nomeCli(v.cli)} \`${v.modelo}\` (${esf(v)})`;
  const como = (v) => v.cli === 'claude' && motor === 'claude'
    ? `subagente (Agent) com \`model: ${v.modelo}\`${v.esforco ? ` e \`effort: ${v.esforco}\`` : ''}`
    : `ponte: \`node "$PAPAYOTRON_AGENTES" rodar --cli ${v.cli} --modelo ${v.modelo}${v.esforco ? ` --esforco ${v.esforco}` : ''}${v.provedor ? ` --provedor ${v.provedor}` : ''} --titulo "…" --tarefa .papayotron/agentes/<papel>-<assunto>.md (--so-leitura | --escopo "…")\``;
  const papel = ([k, nome, desc, ms, pad]) => {
    if (k === 'orquestrador' && orq) return `- **${nome}:** ${mod(orq)}: é esta sessão (o app já a abriu nessa IA e nesse modelo). ${desc}`;
    if (!ms.length) return pf ? `- **${nome}:** ${pad ? `padrão do nível ${base} (${pad})` : 'você escolhe o modelo'}. ${desc}` : null;
    const troca = pad && !pf ? ` (no lugar de: ${pad})` : '';
    if (ms.length === 1) return `- **${nome}:** ${mod(ms[0])}${ms[0].quando ? `, para: ${ms[0].quando}` : ''}${troca}. ${desc}\n  Como chamar: ${como(ms[0])}.`;
    return [`- **${nome}** (${ms.length} modelos${troca}). ${desc}`,
      '  Divida o trabalho deste papel entre eles pela área ou caso de cada um; cada um trabalha só na parte dele, com o esforço indicado (não suba nem desça):',
      ...ms.map((v) => `  - ${mod(v)}: ${v.quando || 'parte a combinar no plano (diga qual)'}. Como chamar: ${como(v)}.`)].join('\n');
  };
  const linhas = papeis.map(papel).filter(Boolean);
  const ex = extras.map((x) => papel([null, `${x.nome}`, `(papel próprio) Quando usar: ${x.quando || '—'}`, definidos(x.agentes), null]));
  const cab = pf
    ? [`## Equipe desta rodada: perfil "${pf.nome}" (${modo}), definido pelo usuário`,
      `Este perfil substitui a tabela de papéis do nível: a equipe é só a lista abaixo. Papel que não está na lista não existe nesta rodada (não chame debate, força extra ou outro papel do protocolo que não aparece aqui). Objetivo, critérios de pronto, gates, nota mínima e regra de parada são os do nível ${base}; na linha de abertura, use ${base} como nível.`,
      ...(pf.fluxo?.trim() ? ['Como a equipe trabalha (palavras do usuário; siga esta ordem e esta divisão):', pf.fluxo.trim()] : [])]
    : [`## Modelos por papel nesta rodada (${modo} ${nivel}), configurados pelo usuário`,
      `Siga a seção "Versão Papayotron" do game-protocol-papayotron. Objetivo, critérios de pronto, regras de limite e escalonamento continuam os do nível ${nivel}; só muda quem faz os papéis listados aqui. Papel ausente segue a tabela do nível.`];
  const doc = [...cab,
    'O usuário escolheu estes modelos: quando o trabalho chegar num desses papéis, use o modelo indicado em vez de fazer você mesmo. Papel com vários modelos: cada um na área ou caso dele.',
    'Depois de rodar pela ponte, espere com `node "$PAPAYOTRON_AGENTES" aguardar <id>` (ou siga trabalhando e confira depois) e leia o relatório. Direção, revisão final e debate usam `--so-leitura` e respondem no formato da revisão (Problema, Por que importa, Como corrigir, Como verificar); execução usa `--escopo` com os arquivos da parte dele.', '',
    ...linhas, ...ex].join('\n') + '\n';
  return { doc, orq, perfil: pf ? { id: pf.id, nome: pf.nome, base } : null };
}
