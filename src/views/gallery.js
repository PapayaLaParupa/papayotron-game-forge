// Galeria: prints por rodada (.papayotron/galeria/R07/…), separada da Intel e do Lorebook.
// Entram aqui os prints que a IA mostra no chat e os que ela salva direto na pasta da rodada.
// "Nos relatórios" só lista as imagens de lore/sessoes (não move nada).
import { call, join, fileUrl, basename } from '../api.js';
import { h, clear, icon, modal, toast } from '../ui.js';
import { app } from '../main.js';
import { viewImage, st } from './chat.js';
import { criticar } from '../critico.js';

const IMG = /\.(png|jpe?g|webp|gif)$/i;
export async function galleryView(p) {
  const root = h('div.gal'), bar = h('div.galbar'), grid = h('div.galgrid');
  root.append(bar, grid);
  const base = join(p.path, '.papayotron', 'galeria');
  let grupos = [], filtro = localStorage.getItem('gal:' + p.path) || 'todas', comparar = false, sel = [];
  // Escolher imagens para o crítico visual (modo próprio, separado do Comparar).
  const MAX_CRIT = 8;
  let marcar = false, crit = [];

  async function load() {
    const ents = await call('list_dir', { path: base, recursive: true }).catch(() => []) || [];
    const by = new Map();
    for (const e of ents) if (!e.is_dir && IMG.test(e.name)) {
      const g = e.path.slice(base.length + 1).split(/[\\/]/)[0];
      if (!by.has(g)) by.set(g, []); by.get(g).push(e);
    }
    const rel = await call('list_dir', { path: join(p.path, 'lore', 'sessoes'), recursive: true }).catch(() => []) || [];
    const rimgs = rel.filter(e => !e.is_dir && IMG.test(e.name));
    grupos = [...by.entries()].sort((a, b) => b[0].localeCompare(a[0], 'pt', { numeric: true })).map(([g, list]) => ({ id: g, nome: g === 'sem-rodada' ? 'Sem rodada' : g, list: list.sort((a, b) => (b.modified || 0) - (a.modified || 0)) }));
    if (rimgs.length) grupos.push({ id: 'relatorios', nome: 'Nos relatórios', list: rimgs });
    paint();
  }
  function paint() {
    const chip = (id, nome, n) => h('button.btn.small' + (filtro === id ? '.primary' : ''), { onclick: () => { filtro = id; localStorage.setItem('gal:' + p.path, id); paint(); } }, nome, n != null ? h('span.dim', null, ' ' + n) : null);
    clear(bar).append(chip('todas', 'Todas'), ...grupos.map(g => chip(g.id, g.nome, g.list.length)), h('div.grow'),
      h('button.btn.small' + (comparar ? '.primary' : ''), { title: 'Escolha 2 imagens para ver lado a lado', onclick: () => { comparar = !comparar; marcar = false; sel = []; paint(); } }, 'Comparar'),
      h('button.btn.small' + (marcar ? '.primary' : ''), { title: 'Escolha as imagens que o crítico visual vai olhar', onclick: () => { marcar = !marcar; comparar = false; crit = []; paint(); } }, icon('spark', 13), 'Criticar'),
      h('button.btn.small', { onclick: () => call('open_path', { path: base }).catch(() => toast('A galeria ainda está vazia.')) }, icon('folder', 13)));
    clear(grid);
    if (comparar) grid.append(h('p.dim.galhint', null, sel.length < 2 ? `Escolha ${2 - sel.length} imagem(ns) para comparar.` : ''));
    if (marcar) {
      const novas = grupos.filter(g => g.id !== 'relatorios').flatMap(g => g.list.map(e => e.path)).slice(0, 4);
      grid.append(h('div.galcritbar', null,
        h('span', null, crit.length ? `${crit.length} de até ${MAX_CRIT} marcada(s) para o crítico.` : `Clique nas imagens que o crítico visual deve olhar (até ${MAX_CRIT}).`),
        h('div.grow'),
        h('button.btn.small.primary', { disabled: !crit.length, onclick: () => criticarAgora(crit) }, icon('spark', 13), crit.length ? `Criticar ${crit.length}` : 'Criticar'),
        h('button.btn.small', { disabled: !novas.length, title: 'Sem escolher: as 4 mais novas da galeria', onclick: () => criticarAgora(novas) }, 'As 4 mais novas'),
        h('button.btn.small.ghost', { onclick: () => { marcar = false; crit = []; paint(); } }, 'Cancelar')));
    }
    const vis = grupos.filter(g => filtro === 'todas' || g.id === filtro);
    if (!vis.length) grid.append(h('div.empty', null, h('h3', null, 'Galeria'), h('p', null, 'Os prints que a IA mostrar no chat durante as rodadas aparecem aqui, separados por rodada. Ela também pode salvar prints direto em .papayotron/galeria/R<n>/.')));
    for (const g of vis) {
      grid.append(h('h4.galhead', null, g.nome, h('span.dim', null, ` · ${g.list.length}`)));
      grid.append(h('div.galrow', null, g.list.map(e => h('figure' + (sel.includes(e.path) || (marcar && crit.includes(e.path)) ? '.on' : ''), {
        title: e.path, onclick: () => {
          if (marcar) {
            if (crit.includes(e.path)) crit = crit.filter(x => x !== e.path);
            else if (crit.length >= MAX_CRIT) return toast(`No máximo ${MAX_CRIT} imagens por crítica.`);
            else crit = [...crit, e.path];
            return paint();
          }
          if (!comparar) return viewImage(e.path);
          sel = sel.includes(e.path) ? sel.filter(x => x !== e.path) : [...sel, e.path].slice(-2);
          if (sel.length === 2) return compare(sel[0], sel[1]);
          paint();
        },
      }, h('img', { src: fileUrl(e.path), loading: 'lazy' }), h('figcaption', null, e.name)))));
    }
    crits();
  }
  function compare(a, b) {
    const pos = h('input', { type: 'range', min: 0, max: 100, value: 50, style: { width: '100%' } });
    const top = h('img', { src: fileUrl(b) }), clip = h('div.cmpclip', null, top);
    pos.oninput = () => { clip.style.width = pos.value + '%'; };
    const lado = h('div.cmpside', null, h('figure', null, h('img', { src: fileUrl(a) }), h('figcaption', null, basename(a))), h('figure', null, h('img', { src: fileUrl(b) }), h('figcaption', null, basename(b))));
    const sobre = h('div.cmpover', null, h('img', { src: fileUrl(a) }), clip);
    clip.style.width = '50%';
    const box = h('div', null, lado);
    modal('Comparar', h('div', null,
      h('div.row', { style: { gap: '6px', marginBottom: '10px' } },
        h('button.btn.small', { onclick: () => clear(box).append(lado) }, 'Lado a lado'),
        h('button.btn.small', { onclick: () => clear(box).append(sobre, pos) }, 'Sobrepor com régua')),
      box));
    sel = []; paint();
  }
  async function criticarAgora(imgs) {
    if (!imgs?.length) return toast('Nenhum print na galeria.', 'bad');
    marcar = false; crit = []; paint();
    toast(`Crítico (${app.settings.critico_modelo || 'gemini-4-hydrogen-low'}) olhando ${imgs.length} imagem(ns)…`);
    try {
      const r = await criticar(p.path, imgs, { rodada: st(p.path).round?.n });
      toast(`Crítica pronta: ${r.cartoes} cartão(ões) novo(s) no kanban.`, 'ok'); load();
    } catch (e) { toast(String(e), 'bad'); }
  }
  // Últimas críticas (texto completo em .papayotron/critica/)
  async function crits() {
    const ents = (await call('list_dir', { path: join(p.path, '.papayotron', 'critica') }).catch(() => []) || []).filter(e => /^\d+\.md$/.test(e.name)).sort((a, b) => b.name.localeCompare(a.name)).slice(0, 6);
    if (!ents.length) return;
    grid.append(h('h4.galhead', null, 'Críticas recentes'), h('div', null, ents.map(e => h('div.galcrit', { onclick: async () => {
      const t = await call('read_text', { path: e.path });
      modal('Crítica', h('pre', { style: { whiteSpace: 'pre-wrap', fontSize: '13px' } }, t.replace(/!\[\]\([^)]*\)\n?/g, '')));
    } }, e.name.replace('.md', '').replace(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d).*/, '$3/$2 $4:$5'), ' · abrir'))));
  }
  await load();
  return root;
}
