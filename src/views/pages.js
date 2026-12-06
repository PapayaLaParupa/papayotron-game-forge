import { call, join, dirname, basename, relTo, fileToB64, fileUrl } from '../api.js';
import { h, clear, icon, modal, toast, field } from '../ui.js';
import { parseFront, writeFront, renderDoc } from '../md.js';
import { app, go } from '../main.js';

const IMG = /\.(png|jpe?g|webp|gif|avif|bmp|svg)$/i, VID = /\.(mp4|webm|mov)$/i, MEDIA = /\.(png|jpe?g|webp|gif|avif|bmp|svg|mp4|webm|mov)$/i;
const CFG = {
  intel: { dir: 'intel', titulo: 'Intel', home: 'indice.md', dica: 'A biblioteca da IA: mapa do projeto, mecânicas, estudos e discussões. Você pode editar e comentar em qualquer página.' },
  lore: { dir: 'lore', titulo: 'Lorebook', home: 'trama/Visão geral.md', dica: 'Trama e níveis (você escreve), relatórios de sessão e moodboard (a IA escreve).' },
};

export async function pagesView(p, kind, openDoc) {
  const cfg = CFG[kind], base = join(p.path, cfg.dir);
  const root = h('div.pages'), tree = h('div.tree'), doc = h('div.doc');
  let current = openDoc || localStorage.getItem(`doc:${kind}:${p.path}`) || join(base, cfg.home);
  let editing = false;
  const authorOf = new Map();
  const collapsed = new Set(), seen = new Set(), mediaIn = new Map();

  async function paintTree() {
    // Páginas .md e também imagens/vídeos soltos (a IA às vezes deixa só imagens numa pasta).
    // As pastas img/ e assets/ (imagens coladas nas páginas) começam recolhidas.
    const raw = (await call('list_dir', { path: base, recursive: true }) || []).filter(e => e.is_dir || /\.md$/i.test(e.name) || MEDIA.test(e.name));
    for (const e of raw) if (e.is_dir && !seen.has(e.path)) { seen.add(e.path); if (/[\\/](img|assets)$/i.test(e.path)) collapsed.add(e.path); }
    mediaIn.clear();
    for (const e of raw) if (!e.is_dir && MEDIA.test(e.name)) { const d = dirname(e.path); mediaIn.set(d, [...(mediaIn.get(d) || []), e]); }
    const all = raw.filter(e => ![...collapsed].some(c => e.path.startsWith(c + '\\')));
    clear(tree).append(h('div.row', { style: { padding: '0 6px 8px' } },
      h('button.btn.small', { onclick: () => newItem(false) }, icon('plus', 13), 'Página'),
      h('button.btn.small', { onclick: () => newItem(true) }, icon('folder', 13), 'Pasta')));
    for (const e of all) {
      const depth = relTo(base, e.path).split('/').length - 1;
      if (e.is_dir) {
        const n = mediaIn.get(e.path)?.length || 0;
        tree.append(h('div.node.dir' + (e.path === current ? '.on' : ''), {
          style: { paddingLeft: 10 + depth * 14 + 'px' }, title: n ? `${e.name}: ${n} imagem(ns)/vídeo(s). Clique para ver.` : e.name,
          // Pasta com imagens: o 1º clique abre a galeria (e expande); clicar de novo recolhe.
          onclick: () => { if (n && current !== e.path) { collapsed.delete(e.path); open(e.path); } else { collapsed.has(e.path) ? collapsed.delete(e.path) : collapsed.add(e.path); paintTree(); } },
        }, h('span', { style: { width: '10px', display: 'inline-block', color: 'var(--dim)' } }, collapsed.has(e.path) ? '▸' : '▾'), icon('folder', 14), e.name, n ? h('span.dim', { style: { marginLeft: '6px', fontSize: '11px' } }, n) : null));
        continue;
      }
      if (MEDIA.test(e.name)) {
        tree.append(h('div.node' + (e.path === current ? '.on' : ''), { style: { paddingLeft: 10 + depth * 14 + 'px' }, title: e.name, onclick: () => open(e.path) },
          icon('image', 14), e.name));
        continue;
      }
      if (!authorOf.has(e.path)) {
        call('read_text', { path: e.path }).then(t => { authorOf.set(e.path, parseFront(t).data.autor || ''); paintTree(); }).catch(() => { });
        authorOf.set(e.path, '');
      }
      const au = authorOf.get(e.path);
      tree.append(h('div.node' + (e.is_dir ? '.dir' : '') + (e.path === current ? '.on' : ''), {
        style: { paddingLeft: 10 + depth * 14 + 'px' }, title: e.name,
        onclick: () => { if (!e.is_dir) open(e.path); },
      }, e.is_dir ? icon('folder', 14) : h('span.au', { style: { background: au === 'user' ? 'var(--user)' : au === 'ia' ? 'var(--ia)' : 'var(--line2)' } }), e.name.replace(/\.md$/i, '')));
    }
  }
  async function newItem(folder) {
    const inp = h('input', { placeholder: folder ? 'Níveis' : 'Nível 1', style: { width: '100%' } });
    const curDir = current && !current.endsWith('\\') ? dirname(current) : base;
    const where = h('input', { value: relTo(base, curDir.startsWith(base) ? curDir : base), style: { width: '100%' } });
    modal(folder ? 'Nova pasta' : 'Nova página', h('div', null, field('Nome', inp), field(`Dentro de ${cfg.dir}/`, where)), [{ label: 'Criar', primary: true, run: async () => {
      const name = inp.value.trim(); if (!name) return false;
      const dir = join(base, where.value.trim());
      if (folder) await call('make_dir', { path: join(dir, name) });
      else { const f = join(dir, name.endsWith('.md') ? name : name + '.md'); await call('write_text', { path: f, content: writeFront({ autor: 'user' }, `# ${name.replace(/\.md$/, '')}\n\n`) }); current = f; editing = true; }
      await paintTree(); paintDoc();
    } }]);
    inp.focus();
  }
  async function open(path) { current = path; editing = false; localStorage.setItem(`doc:${kind}:${p.path}`, path); paintTree(); paintDoc(); }

  // Imagem/vídeo solto ou pasta com imagens: mostra direto (sem editar/comentar).
  function paintMedia() {
    const isDir = mediaIn.has(current) && !MEDIA.test(current);
    const bar = h('div.docbar', null, h('b', null, relTo(base, current) || cfg.dir), h('div.grow'),
      h('button.btn.small', { title: 'Abrir pasta', onclick: () => call('open_path', { path: isDir ? current : dirname(current) }) }, icon('folder', 14)),
      isDir ? null : h('button.btn.small', { onclick: () => call('open_path', { path: current }) }, 'Abrir no Windows'));
    if (isDir) {
      const items = mediaIn.get(current) || [];
      doc.append(bar, h('div.docgal', null, items.map(f => h('figure', { title: f.name, onclick: () => open(f.path) },
        IMG.test(f.name) ? h('img', { src: fileUrl(f.path), loading: 'lazy' }) : h('video', { src: fileUrl(f.path), muted: true, style: { width: '100%', aspectRatio: 1, objectFit: 'cover', borderRadius: '8px' } }),
        h('figcaption', null, f.name)))));
      return;
    }
    const list = mediaIn.get(dirname(current)) || [], i = list.findIndex(f => f.path === current);
    const nav = list.length > 1 ? h('div.row', { style: { justifyContent: 'center', margin: '8px 0' } },
      h('button.btn.small', { disabled: i <= 0, onclick: () => open(list[i - 1].path) }, '‹ anterior'), h('span.dim', null, `${i + 1} de ${list.length}`),
      h('button.btn.small', { disabled: i >= list.length - 1, onclick: () => open(list[i + 1].path) }, 'próxima ›')) : null;
    doc.append(bar, h('div.docimg', null, nav, VID.test(current) ? h('video', { src: fileUrl(current), controls: true, autoplay: true, loop: true, style: { maxWidth: '100%' } }) : h('img', { src: fileUrl(current) })));
  }

  async function paintDoc() {
    clear(doc);
    if (MEDIA.test(current) || (mediaIn.has(current) && !/\.md$/i.test(current))) return paintMedia();
    let text = '';
    try { text = await call('read_text', { path: current }); } catch {
      doc.append(h('div.empty', { style: { marginTop: '80px' } }, h('h3', null, cfg.titulo), h('p', null, cfg.dica), h('p.dim', null, 'Escolha uma página à esquerda ou crie uma.')));
      return;
    }
    const { data, body } = parseFront(text);
    const au = data.autor === 'user' ? 'user' : data.autor === 'ia' ? 'ia' : '';
    const bar = h('div.docbar', null,
      h('b', null, relTo(base, current).replace(/\.md$/, '')),
      au ? h('span.pill.' + (au === 'user' ? 'tag-user' : 'tag-ia'), null, au === 'user' ? 'escrito por você' : 'escrito pela IA') : null,
      h('div.grow'));
    if (editing) {
      const ed = h('textarea.editor', { value: text, spellcheck: false });
      ed.addEventListener('paste', async (e) => {
        const files = [...(e.clipboardData?.files || [])]; if (!files.length) return;
        e.preventDefault();
        for (const f of files) {
          const ext = (f.name.split('.').pop() || 'png').toLowerCase();
          const name = `${Date.now().toString(36)}.${f.type.startsWith('image/') && !f.name.includes('.') ? 'png' : ext}`;
          await call('write_b64', { path: join(dirname(current), 'img', name), data: await fileToB64(f) });
          const md = /^(mp4|webm|mov)$/.test(ext) ? `\n:::video img/${name}\n` : f.type.startsWith('image/') ? `![](img/${name})` : `[${f.name}](img/${name})`;
          ed.setRangeText(md, ed.selectionStart, ed.selectionEnd, 'end');
        }
      });
      ed.addEventListener('keydown', e => { if (e.ctrlKey && e.key === 's') { e.preventDefault(); save(); } });
      const save = async () => { await call('write_text', { path: current, content: ed.value }); authorOf.delete(current); editing = false; paintTree(); paintDoc(); toast('Salvo.', 'ok'); };
      bar.append(h('span.dim', null, 'Ctrl+V cola imagens · Ctrl+S salva'), h('button.btn.small', { onclick: () => { editing = false; paintDoc(); } }, 'Cancelar'), h('button.btn.small.primary', { onclick: save }, 'Salvar'));
      doc.append(bar, ed); ed.focus();
      return;
    }
    bar.append(
      h('button.btn.small', { onclick: () => comment(text) }, icon('chat', 14), 'Comentar'),
      h('button.btn.small', { onclick: () => { editing = true; paintDoc(); } }, icon('edit', 14), 'Editar'),
      h('button.btn.small', { title: 'Abrir pasta', onclick: () => call('open_path', { path: dirname(current) }) }, icon('folder', 14)));
    const prose = h('div.prose' + (au ? '.au-' + au : ''), { html: renderDoc(body, dirname(current)) });
    prose.addEventListener('click', (e) => {
      const a = e.target.closest('a'); if (!a) return;
      const href = a.getAttribute('href') || '';
      if (/^https?:/.test(href)) return;
      e.preventDefault();
      if (a.dataset.kanban) return go('project', { project: p, tab: 'kanban' });
      if (/\.md$/i.test(href)) open(href.startsWith('intel/') || href.startsWith('lore/') ? join(p.path, href) : join(dirname(current), href));
    });
    doc.append(bar, prose);
  }
  function comment(text) {
    const t = h('textarea', { rows: 5, placeholder: 'Seu parecer, sugestão ou pedido. A IA lê na próxima vez que abrir esta página.', style: { width: '100%' } });
    modal('Comentar nesta página', t, [{ label: 'Adicionar', primary: true, run: async () => {
      if (!t.value.trim()) return false;
      const d = new Date().toLocaleDateString('pt-BR');
      await call('write_text', { path: current, content: text.replace(/\s*$/, '') + `\n\n:::nota autor=user data="${d}"\n${t.value.trim()}\n:::\n` });
      paintDoc();
    } }]);
    t.focus();
  }

  root.append(tree, doc);
  await call('make_dir', { path: base });
  await paintTree(); await paintDoc();
  return root;
}
