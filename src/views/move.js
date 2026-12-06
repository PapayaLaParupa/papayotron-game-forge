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
