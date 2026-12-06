import { call, join, fileUrl, fileToB64 } from '../api.js';
import { h, clear, icon, modal, toast } from '../ui.js';

const IMG = /\.(png|jpe?g|webp|gif|avif|bmp)$/i, AUD = /\.(mp3|wav|ogg|flac|m4a)$/i, VID = /\.(mp4|webm|mov|mkv)$/i;

export async function filesView(p) {
  const dir = join(p.path, 'arquivos');
  const root = h('div', { style: { flex: 1, overflow: 'auto' } });
  const drop = h('div.drop', null, h('div', null, icon('file', 26)), h('p', null, 'Solte arquivos aqui (músicas, referências, documentos…)'),
    h('label.btn.small', null, 'Escolher arquivos', h('input', { type: 'file', multiple: true, style: { display: 'none' }, onchange: e => upload(e.target.files) })),
    h('button.btn.small', { style: { marginLeft: '8px' }, onclick: () => call('open_path', { path: dir }) }, 'Abrir pasta'));
  const grid = h('div.fgrid');
  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); upload(e.dataTransfer.files); });
  root.addEventListener('dragover', e => e.preventDefault());
  root.addEventListener('drop', e => { if (!drop.contains(e.target)) { e.preventDefault(); upload(e.dataTransfer.files); } });

  async function upload(fl) {
    const arr = [...(fl || [])]; if (!arr.length) return;
    for (const f of arr) {
      if (f.size > 300 * 1048576) { toast(`${f.name} é grande demais para soltar aqui (>300 MB). Copie pela pasta.`, 'bad'); continue; }
      await call('write_b64', { path: join(dir, f.name), data: await fileToB64(f) });
    }
    toast(`${arr.length} arquivo(s) adicionados.`, 'ok'); refresh();
  }
  function preview(f) {
    const u = fileUrl(f.path);
    const body = IMG.test(f.name) ? h('img', { src: u, style: { maxWidth: '100%' } })
      : AUD.test(f.name) ? h('audio', { src: u, controls: true, autoplay: true, style: { width: '100%' } })
      : VID.test(f.name) ? h('video', { src: u, controls: true, autoplay: true, style: { width: '100%' } })
      : h('p', null, 'Sem prévia para este tipo.');
    modal(f.name, body, [{ label: 'Abrir no Windows', run: () => call('open_path', { path: f.path }) }]);
  }
  async function refresh() {
    await call('make_dir', { path: dir });
    const files = (await call('list_dir', { path: dir }) || []).filter(f => !f.is_dir).sort((a, b) => b.modified - a.modified);
    clear(grid);
    if (!files.length) grid.append(h('p.dim', null, 'Vazio. A IA também pode usar o que estiver aqui.'));
    for (const f of files) {
      const th = h('div.th', { style: IMG.test(f.name) ? { backgroundImage: `url("${fileUrl(f.path)}")` } : null },
        IMG.test(f.name) ? null : h('span', null, AUD.test(f.name) ? '♪' : VID.test(f.name) ? '▶' : (f.name.split('.').pop() || '').toUpperCase()));
      grid.append(h('div.fitem', { onclick: () => preview(f), title: `${f.name} · ${(f.size / 1048576).toFixed(2)} MB` }, th, h('div.nm', null, f.name)));
    }
  }
  root.append(drop, grid);
  await refresh();
  return root;
}
