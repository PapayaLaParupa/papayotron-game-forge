// Mover um projeto para outra pasta ou disco (ex.: o HD externo), sem perder o vínculo com o app.
import { call, on, dirname, basename, join } from '../api.js';
import { h, clear, modal, toast } from '../ui.js';
import { app, go, saveSettings } from '../main.js';
import { st, forgetState } from './chat.js';

const gb = (b) => (b >= 1e9 ? (b / 1e9).toFixed(1) + ' GB' : Math.max(1, Math.round(b / 1e6)) + ' MB');
const low = (s) => s.toLowerCase().replace(/\//g, '\\').replace(/\\+$/, '');

export function moveProjectDialog(p) {
  const s = st(p.path);
  if (s.running) return toast('A IA está trabalhando neste projeto. Espere ela terminar ou clique em Interromper antes de mover.', 'bad');
  const parent = dirname(p.path), folder = basename(p.path);
  const size = h('span.dim', null, 'calculando o tamanho…');
  let stats = null;
  call('dir_stats', { path: p.path }).then(r => { stats = r; size.textContent = `${gb(r.bytes)} · ${r.files.toLocaleString('pt-BR')} arquivos`; paintDrives(); });
  const dest = h('input', { value: localStorage.getItem('move-dest') || '', placeholder: 'Ex.: D:\\Jogos', style: { width: '100%' }, oninput: () => paintFinal() });
  const finalPath = h('div.dim', { style: { fontSize: '12.5px', marginTop: '4px' } });
  const drives = h('div.row', { style: { flexWrap: 'wrap', gap: '6px', marginTop: '6px' } });
  let driveList = [];
  const recycle = h('input', { type: 'checkbox', checked: true });
  const prog = h('div', { style: { display: 'none', marginTop: '12px' } });
  const bar = h('i', { style: { width: '0%' } }), progText = h('div.dim', { style: { fontSize: '12px', marginTop: '5px' } });
  prog.append(h('div.meter', null, bar), progText);

  function paintFinal() {
    const v = dest.value.trim();
    finalPath.textContent = v ? `O projeto vai ficar em: ${join(v, folder)}` : '';
  }
  function paintDrives() {
    clear(drives).append(...driveList.map(d => {
      const tight = stats && d.free < stats.bytes + 1e9;
      return h('button.btn.small', {
        title: tight ? 'Pouco espaço para este projeto' : '', style: tight ? { opacity: .55 } : null,
        onclick: () => { dest.value = `${d.letter}:\\Jogos`; paintFinal(); },
      }, `${d.letter}:${d.label ? ' ' + d.label : ''} · ${gb(d.free)} livres`);
    }));
  }
  call('list_drives').then(r => { driveList = r || []; paintDrives(); });
  paintFinal();

  let busy = false;
  const m = modal('Mover projeto', h('div', null,
    h('p', null, h('b', null, 'Local atual: '), p.path, h('br'), size),
    h('label.field', null, h('span', null, 'Mover para dentro da pasta'), dest, drives, finalPath),
    h('label.row', { style: { gap: '8px', alignItems: 'flex-start', margin: '10px 0' } }, recycle,
      h('span', null, 'Mandar a pasta antiga para a Lixeira depois de conferir a cópia',
        h('span.dim', { style: { display: 'block', fontSize: '12px' } }, 'Se ela for grande demais para a Lixeira, o próprio Windows pergunta antes de apagar de vez. Desmarcado, a pasta antiga fica onde está.'))),
    h('p.dim', { style: { fontSize: '12.5px' } }, 'Feche o Godot e o jogo deste projeto antes. O app copia tudo, confere se a cópia bateu (quantidade de arquivos e bytes), corrige os caminhos salvos (comando de Jogar, exportação, histórico do chat) e leva junto o histórico das conversas do Claude. Num HD externo o Godot abre e importa mais devagar.'),
    prog),
    [{ label: 'Mover', primary: true, run: async () => {
      if (busy) return false;
      const v = dest.value.trim();
      if (!/^[a-zA-Z]:[\\/]/.test(v)) { toast('Escreva o caminho completo da pasta de destino, como D:\\Jogos.', 'bad'); return false; }
      if (low(v) === low(parent)) { toast('O projeto já está nessa pasta.', 'bad'); return false; }
      if (st(p.path).running) { toast('A IA começou a trabalhar neste projeto. Espere ou interrompa antes.', 'bad'); return false; }
      busy = true; localStorage.setItem('move-dest', v);
      const btn = m.box.querySelector('.modal-foot button'); btn.disabled = true; btn.textContent = 'Movendo…';
      prog.style.display = ''; progText.textContent = 'Preparando…';
      // Fecha a conversa parada deste projeto (o processo segura a pasta).
      await call('claude_stop', { project: p.path }).catch(() => { });
      const off = await on('move-progress', (e) => {
        if (e.from !== p.path || !e.total) return;
        const pct = Math.min(100, Math.round(e.done / e.total * 100));
        bar.style.width = pct + '%'; progText.textContent = `${pct}% · ${gb(e.done)} de ${gb(e.total)} · ${e.file}`;
      });
      let r;
      try { r = await call('move_project', { from: p.path, destParent: v, recycle: recycle.checked }); }
      catch (e) { off?.(); busy = false; btn.disabled = false; btn.textContent = 'Mover'; progText.textContent = ''; prog.style.display = 'none'; toast(String(e), 'bad'); return false; }
      off?.();
      await relink(p.path, r.path);
      m.close();
      toast(`Projeto movido para ${r.path}${r.fixed ? ` · ${r.fixed} arquivo(s) com caminho corrigido` : ''}${r.removed ? '' : ' · a pasta antiga continua no lugar'}.`, 'ok');
      if (r.aviso) setTimeout(() => toast(r.aviso, 'bad'), 400);
      const np = await call('get_project', { path: r.path });
      if (np) { np.linked = !underRoot(r.path); go('project', { project: np }); } else go('library');
      return false;
    } }]);
}

const underRoot = (path) => app.settings.roots.some(r => low(path).startsWith(low(r) + '\\'));
// Atualiza os vínculos e tudo que o app guardou com o caminho antigo.
async function relink(old, neu) {
  const s = app.settings;
  s.linked = (s.linked || []).filter(x => low(x) !== low(old));
  if (!underRoot(neu)) s.linked.push(neu);
  await saveSettings();
  const keys = []; for (let i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i));
  const esc = (x) => JSON.stringify(x).slice(1, -1);
  for (const k of keys) {
    const v = localStorage.getItem(k) || '';
    const nk = k.split(old).join(neu);
    const nv = v.split(old).join(neu).split(esc(old)).join(esc(neu));
    if (nk !== k) localStorage.removeItem(k);
    if (nk !== k || nv !== v) localStorage.setItem(nk, nv);
  }
  forgetState(old);
}

// Excluir: a pasta do projeto vai para a Lixeira. Projeto vinculado (importado) pode só sair da biblioteca.
export function deleteProjectDialog(p) {
  if (st(p.path).running) return toast('A IA está trabalhando neste projeto. Espere ela terminar ou clique em Interromper antes de excluir.', 'bad');
  const titulo = p.meta?.titulo || basename(p.path);
  const vinculado = !underRoot(p.path) && (app.settings.linked || []).some(x => low(x) === low(p.path));
  const size = h('span.dim', null, 'calculando o tamanho…');
  call('dir_stats', { path: p.path }).then(r => { size.textContent = `${gb(r.bytes)} · ${r.files.toLocaleString('pt-BR')} arquivos`; });
  // Projeto importado mora na pasta original do usuário: apagar a pasta só se ele marcar.
  const apagar = h('input', { type: 'checkbox', checked: !vinculado, onchange: () => paint() });
  const texto = h('p', null);
  let busy = false;
  const m = modal(`Excluir "${titulo}"`, h('div', null,
    h('p', null, h('b', null, 'Pasta: '), p.path, h('br'), size),
    vinculado ? h('label.row', { style: { gap: '8px', alignItems: 'flex-start', margin: '10px 0' } }, apagar,
      h('span', null, 'Mandar também a pasta do projeto para a Lixeira')) : null,
    texto),
    [{ label: 'Excluir', primary: true, run: async () => {
      if (busy) return false;
      if (st(p.path).running) { toast('A IA começou a trabalhar neste projeto. Espere ou interrompa antes.', 'bad'); return false; }
      busy = true;
      const btn = m.box.querySelector('.modal-foot button'); btn.disabled = true; btn.textContent = 'Excluindo…';
      try {
        if (apagar.checked) await call('delete_project', { path: p.path });
        else await call('claude_stop', { project: p.path }).catch(() => { });
      } catch (e) { busy = false; btn.disabled = false; paint(); toast(String(e), 'bad'); return false; }
      await unlink(p.path);
      m.close();
      toast(apagar.checked ? `"${titulo}" foi para a Lixeira.` : `"${titulo}" saiu da biblioteca. A pasta continua no lugar.`, 'ok');
      go('library');
      return false;
    } }]);
  function paint() {
    texto.textContent = apagar.checked
      ? 'A pasta inteira (jogo, assets, kanban, Intel, Lorebook e histórico de versões) vai para a Lixeira do Windows. Se não couber nela, o Windows pergunta antes de apagar de vez. Feche o Godot e o jogo deste projeto antes.'
      : 'O projeto sai da biblioteca e a pasta fica onde está. Dá para importar de novo depois.';
    const btn = m?.box.querySelector('.modal-foot button'); if (btn) btn.textContent = apagar.checked ? 'Mandar para a Lixeira' : 'Tirar da biblioteca';
  }
  paint();
}
// Tira o vínculo e o que o app guardava só deste projeto (chaves "algo:<caminho>").
async function unlink(path) {
  const s = app.settings;
  s.linked = (s.linked || []).filter(x => low(x) !== low(path));
  await saveSettings();
  for (const k of Object.keys(localStorage)) if (k === path || k.endsWith(':' + path)) localStorage.removeItem(k);
  forgetState(path);
  if (app.project && low(app.project.path) === low(path)) app.project = null; // some o atalho "Projeto" da barra lateral
}

// Duplicar: uma ou mais cópias do projeto, cada uma com nome e IA principal próprios (ex.: a mesma base
// feita por Claude, ChatGPT e Antigravity). A cópia começa com chat novo e sem o histórico de versões.
const IAS = [['', 'a mesma do original'], ['claude', 'Claude'], ['codex', 'ChatGPT (Codex)'], ['agy', 'Antigravity']];
export function duplicateProjectDialog(p) {
  const parent = dirname(p.path), folder = basename(p.path), titulo = p.meta?.titulo || folder;
  const size = h('span.dim', null, 'calculando o tamanho…');
  let stats = null;
  call('dir_stats', { path: p.path }).then(r => { stats = r; size.textContent = `${gb(r.bytes)} · ${r.files.toLocaleString('pt-BR')} arquivos`; paintAviso(); });
  const dest = h('input', { value: parent, style: { width: '100%' } });
  const engOrig = localStorage.getItem('engine:' + p.path) || '';
  let rows = [];
  const lista = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '6px' } });
  const aviso = h('div.dim', { style: { fontSize: '12px', marginTop: '4px' } });
  const paintAviso = () => { aviso.textContent = stats ? `${rows.length} cópia(s) · cerca de ${gb(stats.bytes * rows.length)} no total.` : ''; };
  const nova = (i) => ({ title: `${titulo} · ${i}`, folder: `${folder}-${i}`, engine: '' });
  const qtd = h('input', { type: 'number', min: 1, max: 8, value: 1, style: { width: '70px' }, onchange: () => {
    const n = Math.max(1, Math.min(8, +qtd.value || 1)); qtd.value = n;
    while (rows.length < n) rows.push(nova(rows.length + 1)); rows.length = n; paint();
  } });
  function paint() {
    clear(lista).append(...rows.map((r) => h('div.row', { style: { gap: '6px', flexWrap: 'wrap', alignItems: 'center' } },
      h('input', { value: r.title, placeholder: 'Nome no app', style: { flex: '2', minWidth: '180px' }, oninput: (e) => { r.title = e.target.value; } }),
      h('input', { value: r.folder, placeholder: 'Pasta', style: { flex: '1', minWidth: '140px' }, oninput: (e) => { r.folder = e.target.value; } }),
      (() => { const s = h('select', { onchange: (e) => { r.engine = e.target.value; } }, ...IAS.map(([v, n]) => h('option', { value: v }, n))); s.value = r.engine; return s; })())));
    paintAviso();
  }
  rows = [nova(1)]; paint();
  const prog = h('div', { style: { display: 'none', marginTop: '12px' } });
  const bar = h('i', { style: { width: '0%' } }), progText = h('div.dim', { style: { fontSize: '12px', marginTop: '5px' } });
  prog.append(h('div.meter', null, bar), progText);
  let busy = false;
  const m = modal('Duplicar projeto', h('div', null,
    h('p', null, h('b', null, 'Original: '), p.path, h('br'), size),
    h('label.field', null, h('span', null, 'Quantas cópias'), qtd),
    h('div.field', null, h('span', null, 'Nome no app · pasta · IA principal de cada cópia'), lista, aviso),
    h('label.field', null, h('span', null, 'Criar as pastas dentro de'), dest),
    h('p.dim', { style: { fontSize: '12.5px' } }, `Cada cópia leva o projeto inteiro (código, assets, kanban, Intel, Lorebook, especificação e rodadas) e começa com uma conversa nova. Não vão: a conversa, a maratona, a pausa e o histórico de versões. No Godot, a cópia ganha o próprio nome, para os saves não se misturarem com os do original.${engOrig ? '' : ' "A mesma do original" usa a IA padrão de Ajustes.'}`),
    prog),
    [{ label: 'Duplicar', primary: true, run: async () => {
      if (busy) return false;
      const v = dest.value.trim();
      if (!/^[a-zA-Z]:[\\/]/.test(v)) { toast('Escreva o caminho completo da pasta de destino.', 'bad'); return false; }
      if (rows.some(r => !r.title.trim() || !r.folder.trim())) { toast('Dê nome e pasta para cada cópia.', 'bad'); return false; }
      if (new Set(rows.map(r => low(r.folder.trim()))).size !== rows.length) { toast('As pastas das cópias precisam ter nomes diferentes.', 'bad'); return false; }
      busy = true;
      const btn = m.box.querySelector('.modal-foot button'); btn.disabled = true; btn.textContent = 'Duplicando…';
      prog.style.display = '';
      const off = await on('move-progress', (e) => {
        if (e.from !== p.path || !e.total) return;
        const pct = Math.min(100, Math.round(e.done / e.total * 100));
        bar.style.width = pct + '%'; progText.textContent = `${feitas + 1} de ${rows.length} · ${pct}% · ${e.file}`;
      });
      let feitas = 0; const criadas = [];
      for (const r of rows) {
        progText.textContent = `${feitas + 1} de ${rows.length} · preparando…`; bar.style.width = '0%';
        try {
          const res = await call('duplicate_project', { from: p.path, destParent: v, folder: r.folder.trim(), title: r.title.trim() });
          const eng = r.engine || engOrig;
          if (eng) localStorage.setItem('engine:' + res.path, eng);
          criadas.push(res.path); feitas++;
        } catch (e) { toast(`${r.title}: ${e}`, 'bad'); }
      }
      off?.();
      // Cópia fora das pastas de projetos: vincula, como no Importar.
      const novos = criadas.filter(x => !underRoot(x));
      if (novos.length) { app.settings.linked = [...new Set([...(app.settings.linked || []), ...novos])]; await saveSettings(); }
      m.close();
      if (criadas.length) toast(`${criadas.length} cópia(s) criada(s): ${criadas.map(x => basename(x)).join(', ')}.`, 'ok');
      go('library');
      return false;
    } }]);
}
