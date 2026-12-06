import { call, join, fileUrl } from '../api.js';
import { h, clear, icon, modal, toast, field, select, slug } from '../ui.js';
import { parseFront, writeFront } from '../md.js';
import { app, go } from '../main.js';

const COLS = [['proxima', 'Próxima rodada'], ['andamento', 'Em andamento'], ['feito', 'Feito'], ['recusado', 'Recusado']];
const PR = { P1: 1, P2: 2, P3: 3 };

export async function loadCards(p) {
  const dir = join(p.path, 'kanban');
  const files = (await call('list_dir', { path: dir }) || []).filter(f => !f.is_dir && f.name.endsWith('.md'));
  const cards = await Promise.all(files.map(async f => {
    const { data, body } = parseFront(await call('read_text', { path: f.path }).catch(() => ''));
    return { ...data, body: body.trim(), path: f.path, file: f.name, modified: f.modified };
  }));
  return cards;
}
async function saveCard(c) {
  const { body, path, file, modified, ...data } = c;
  await call('write_text', { path, content: writeFront(data, '\n' + (body || '') + '\n') });
}
function currentRound(p, cards) {
  return Math.max(0, ...cards.map(c => +c.rodada || 0));
}

function cardEditor(p, c, isNew, refresh) {
  const t = h('input', { value: c.titulo || '', style: { width: '100%' } });
  const pr = select(['P1', 'P2', 'P3'], c.prioridade || 'P2');
  const rd = h('input', { type: 'number', value: c.rodada || '', style: { width: '90px' } });
  const d = h('textarea', { rows: 6, value: c.body || '', style: { width: '100%' } });
  const intel = h('input', { value: c.intel || '', placeholder: 'intel/mecanicas/…md', style: { width: '100%' } });
  modal(isNew ? 'Nova tarefa (sua)' : (c.titulo || 'Tarefa'), h('div', null,
    h('div.row', null, h('span.pill.' + (c.autor === 'user' ? 'tag-user' : 'tag-ia'), null, c.autor === 'user' ? 'sua' : 'da IA'), c.status === 'recusado' && c.motivo ? h('span', { style: { color: 'var(--user)' } }, 'Recusada: ' + c.motivo) : null),
    h('div', { style: { height: '10px' } }),
    c.tipo === 'bugfix' ? h('div', { style: { marginBottom: '10px' } }, h('span.bug', null, 'Bug reportado no jogo (F2)'),
      c.print ? h('img', { src: fileUrl(join(p.path, c.print)), title: 'Abrir', onclick: () => call('open_path', { path: join(p.path, c.print) }), style: { width: '100%', marginTop: '8px', borderRadius: '8px', cursor: 'zoom-in' } }) : null,
      c.estado ? h('button.btn.small', { style: { marginTop: '6px' }, onclick: () => call('open_path', { path: join(p.path, c.estado) }) }, 'Ver estado do jogo (JSON)') : null) : null,
    field('Título', t), h('div.row', null, field('Prioridade', pr), field('Rodada', rd)), field('Descrição', d), field('Desenvolvimento na Intel', intel)),
    [
      c.intel ? { label: 'Abrir na Intel', run: () => go('project', { project: p, tab: 'intel', openDoc: join(p.path, c.intel) }) } : null,
      { label: 'Salvar', primary: true, run: async () => {
        if (!t.value.trim()) { toast('Dê um título.', 'bad'); return false; }
        Object.assign(c, { titulo: t.value.trim(), prioridade: pr.value, rodada: rd.value, intel: intel.value.trim(), body: d.value });
        if (isNew) c.path = join(p.path, 'kanban', `${slug(c.titulo)}-${Date.now().toString(36)}.md`);
        await saveCard(c); refresh();
      } },
    ].filter(Boolean));
  t.focus();
}
function askReason(c, done) {
  const r = h('textarea', { rows: 3, placeholder: 'Por que recusar? A IA lê isso e não propõe de novo.', style: { width: '100%' } });
  modal('Recusar tarefa', h('div', null, h('p', null, h('b', null, c.titulo)), r), [{ label: 'Recusar', primary: true, run: async () => {
    if (!r.value.trim()) { toast('Escreva o motivo.', 'bad'); return false; }
    c.status = 'recusado'; c.motivo = r.value.trim(); await saveCard(c); done();
  } }]);
  r.focus();
}

export async function kanbanView(p) {
  const root = h('div', { style: { flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 } });
  const board = h('div.board');
  let filter = 'todas';
  const refresh = async () => {
    const cards = await loadCards(p);
    const nr = currentRound(p, cards);
    clear(board);
    for (const [key, label] of COLS) {
      let list = cards.filter(c => (c.status || 'proxima') === key);
      if (filter === 'atual' && key !== 'proxima') list = list.filter(c => +c.rodada === nr);
      list.sort((a, b) => (PR[a.prioridade] || 9) - (PR[b.prioridade] || 9) || (a.autor === 'user' ? -1 : 1));
      const body = h('div.colbody');
      const col = h('div.col', {
        ondragover: e => { e.preventDefault(); col.classList.add('over'); },
        ondragleave: () => col.classList.remove('over'),
        ondrop: async e => {
          e.preventDefault(); col.classList.remove('over');
          const c = cards.find(x => x.path === e.dataTransfer.getData('text/plain')); if (!c || c.status === key) return;
          if (key === 'recusado') return askReason(c, refresh);
          c.status = key; if (key !== 'recusado') delete c.motivo; await saveCard(c); refresh();
        },
      }, h('div.colhead', null, h('b', null, label), h('span.pill', null, list.length)), body);
      for (const c of list) {
        body.append(h('div.kcard' + (c.autor === 'user' ? '.user' : ''), {
          draggable: true, ondragstart: e => e.dataTransfer.setData('text/plain', c.path), onclick: () => cardEditor(p, c, false, refresh),
        },
          h('div.row', null, h('span.prio.' + (c.prioridade || 'P2'), null, c.prioridade || 'P2'), c.rodada ? h('span.dim', { style: { fontSize: '11.5px' } }, 'R' + c.rodada) : null, h('div.grow'), c.intel ? h('span.dim', { title: 'Tem desenvolvimento na Intel' }, icon('brain', 14)) : null),
          h('div.kt', null, c.tipo === 'bugfix' ? h('span.bug', { style: { marginRight: '6px' } }, 'bug') : c.tipo === 'critica' ? h('span.crit', { style: { marginRight: '6px' }, title: c.critico ? 'Crítico visual: ' + c.critico : 'Crítico visual' }, 'visual') : null, c.titulo || c.file),
          c.print ? h('img.kprint', { src: fileUrl(join(p.path, c.print)), onerror: (e) => e.target.remove() }) : null,
          c.body ? h('div.kd', null, c.body) : null,
          c.status === 'recusado' && c.motivo ? h('div.why', null, 'Motivo: ' + c.motivo) : null));
      }
      board.append(col);
    }
  };
  root.append(h('div.toolbar', null,
    h('button.btn.primary', { onclick: async () => { const cards = await loadCards(p); cardEditor(p, { autor: 'user', status: 'proxima', prioridade: 'P1', rodada: currentRound(p, cards) + 1 }, true, refresh); } }, icon('plus'), 'Minha tarefa'),
    h('span.muted', null, 'Arraste entre colunas. Mandar para Recusado pede o motivo. Se você não mexer, vale o que a IA propôs.'),
    h('div.grow'), select([['todas', 'Todas as rodadas'], ['atual', 'Só a rodada atual']], filter, v => { filter = v; refresh(); }),
    h('button.btn', { onclick: refresh }, 'Atualizar')), board);
  await refresh();
  const t = setInterval(() => { if (!root.isConnected) return clearInterval(t); if (!document.querySelector('.modal')) refresh(); }, 8000);
  return root;
}
