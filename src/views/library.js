import { call, fileUrl, join, isTauri } from '../api.js';
import { h, clear, icon, modal, toast, field, select, slug } from '../ui.js';
import { app, go, saveSettings } from '../main.js';
import { sendMessage, st, MODELS } from './chat.js';
import { deleteProjectDialog } from './move.js';

let mode = localStorage.getItem('lib-mode') || 'grade';
let sel = 0;
let padTimer = null;

const initials = (t) => t.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
function img(p, key) { const v = p.meta[key]; return v ? fileUrl(join(p.path, v)) : ''; }

export async function playOrBuild(p, kind) {
  const cmd = p.meta[kind === 'build' ? 'build' : 'jogar'];
  if (!cmd) return toast(`Ainda não há comando de ${kind === 'build' ? 'Build' : 'Jogar'} em projeto.json. Peça à IA para preencher.`, 'bad');
  try { await call('run_in_console', { cwd: p.path, command: cmd, title: `${p.meta.titulo || p.folder} · ${kind}` }); }
  catch (e) { toast(String(e), 'bad'); }
}
export const openProject = (p) => go('project', { project: p, tab: 'chat' });

export async function libraryView() {
  const s = app.settings;
  const projects = await loadAll();
  const wrap = h('div', { style: { display: 'flex', flexDirection: 'column', height: '100%' } });

  const rootSel = select([...s.roots, ['__add', '+ Adicionar local…']], s.current_root, async (v) => {
    if (v === '__add') {
      const inp = h('input', { placeholder: 'D:\\Jogos', style: { width: '100%' } });
      modal('Novo local de armazenamento', field('Caminho da pasta', inp), [{ label: 'Adicionar', primary: true, run: async () => {
        if (!inp.value.trim()) return false;
        s.roots.push(inp.value.trim()); s.current_root = inp.value.trim(); await saveSettings(); go('library');
      } }]);
      return;
    }
    s.current_root = v; await saveSettings(); go('library');
  });
  rootSel.style.minWidth = '380px';
  const modeBtns = h('div.seg', null,
    h('button' + (mode === 'grade' ? '.on' : ''), { title: 'Grade', onclick: () => { mode = 'grade'; localStorage.setItem('lib-mode', mode); go('library'); } }, icon('grid', 16)),
    h('button' + (mode === 'vitrine' ? '.on' : ''), { title: 'Vitrine', onclick: () => { mode = 'vitrine'; localStorage.setItem('lib-mode', mode); go('library'); } }, icon('shelf', 16)));
  wrap.append(h('div.toolbar', null,
    h('button.btn.primary', { onclick: newProjectWizard }, icon('plus'), 'Novo projeto'),
    h('button.btn', { onclick: importWizard }, icon('folder', 16), 'Importar'),
    h('span.row', null, icon('folder'), rootSel), h('div.grow'), h('span.muted', null, `${projects.length} projetos`), modeBtns));

  if (padTimer) { clearInterval(padTimer); padTimer = null; }
  if (mode === 'grade' || !projects.length) {
    const grid = h('div.grid');
    for (const p of projects) {
      const t = p.meta.titulo || p.folder, cov = img(p, 'capa');
      grid.append(h('div.card', null,
        h('div.cover', { style: cov ? { backgroundImage: `url("${cov}")` } : null, ondblclick: () => openProject(p) }, cov ? null : h('span.initials', null, initials(t))),
        h('div.info', null, h('div.row', null, h('h2', null, t), st(p.path).running ? h('span.pill.tag-ia', null, h('span.dot'), ' IA trabalhando') : null, p.linked ? h('span.pill', { title: p.path }, 'vinculado') : null, h('div.grow'), h('button.btn.ghost.small.danger', { title: 'Excluir projeto', onclick: () => deleteProjectDialog(p) }, icon('trash', 15))), h('p', null, p.meta.descricao || 'Sem descrição ainda. A IA preenche depois.')),
        h('div.acts', null,
          h('button.btn', { onclick: () => openProject(p) }, icon('edit', 16), 'Editar'),
          h('button.btn.primary', { onclick: () => playOrBuild(p, 'jogar') }, icon('play', 16), 'Jogar'),
          h('button.btn', { onclick: () => playOrBuild(p, 'build') }, icon('build', 16), 'Build'))));
    }
    grid.append(h('button.newcard', { onclick: newProjectWizard }, h('div', null, icon('plus', 34), h('div', null, 'Novo projeto'))));
    wrap.append(h('div.lib', null, grid));
    watch(wrap, projects);
    return wrap;
  }

  // ---- vitrine (estilo EmulationStation): teclado e controle
  sel = Math.min(sel, projects.length - 1);
  const sc = h('div.showcase'), bg = h('div.bg'), hero = h('div.hero'), strip = h('div.strip');
  const paint = () => {
    const p = projects[sel], t = p.meta.titulo || p.folder;
    const f = img(p, 'fundo') || img(p, 'capa');
    bg.style.backgroundImage = f ? `url("${f}")` : 'linear-gradient(135deg,#16313d,#3a1932)';
    const logo = img(p, 'logo');
    clear(hero).append(logo ? h('img', { src: logo, style: { maxWidth: '420px', maxHeight: '160px', marginBottom: '12px' } }) : h('h1', null, t),
      h('p', null, p.meta.descricao || ''),
      h('div.row', null,
        h('button.btn.primary', { onclick: () => playOrBuild(p, 'jogar') }, icon('play', 16), 'Jogar'),
        h('button.btn', { onclick: () => openProject(p) }, icon('edit', 16), 'Editar'),
        h('button.btn', { onclick: () => playOrBuild(p, 'build') }, icon('build', 16), 'Build'),
        h('button.btn.danger', { title: 'Excluir projeto', onclick: () => deleteProjectDialog(p) }, icon('trash', 16))));
    [...strip.children].forEach((c, i) => c.classList.toggle('sel', i === sel));
    strip.children[sel]?.scrollIntoView({ inline: 'center', behavior: 'smooth', block: 'nearest' });
  };
  projects.forEach((p, i) => {
    const c = img(p, 'capa');
    strip.append(h('div.tile', { style: c ? { backgroundImage: `url("${c}")` } : null, onclick: () => { sel = i; paint(); }, ondblclick: () => openProject(p) }, h('span', null, p.meta.titulo || p.folder)));
  });
  sc.append(bg, hero, strip, h('div.hint', null, h('span', null, '← → escolher'), h('span', null, 'Enter / A  jogar'), h('span', null, 'E / Y  editar'), h('span', null, `${projects.length} jogos`)));
  wrap.append(sc);
  const key = (e) => {
    if (!sc.isConnected) return document.removeEventListener('keydown', key);
    if (e.target.matches('input,textarea,select') || document.querySelector('.modal')) return;
    if (e.key === 'ArrowRight') { sel = (sel + 1) % projects.length; paint(); }
    if (e.key === 'ArrowLeft') { sel = (sel - 1 + projects.length) % projects.length; paint(); }
    if (e.key === 'Enter') playOrBuild(projects[sel], 'jogar');
    if (e.key.toLowerCase() === 'e') openProject(projects[sel]);
  };
  document.addEventListener('keydown', key);
  let last = {};
  padTimer = setInterval(() => {
    if (!sc.isConnected) { clearInterval(padTimer); return; }
    const gp = [...(navigator.getGamepads?.() || [])].find(Boolean); if (!gp) return;
    const now = { r: gp.buttons[15]?.pressed || gp.axes[0] > .6, l: gp.buttons[14]?.pressed || gp.axes[0] < -.6, a: gp.buttons[0]?.pressed, y: gp.buttons[3]?.pressed };
    if (now.r && !last.r) { sel = (sel + 1) % projects.length; paint(); }
    if (now.l && !last.l) { sel = (sel - 1 + projects.length) % projects.length; paint(); }
    if (now.a && !last.a) playOrBuild(projects[sel], 'jogar');
    if (now.y && !last.y) openProject(projects[sel]);
    last = now;
  }, 90);
  setTimeout(paint);
  return wrap;
}

// ---------------------------------------------------------------- novo projeto

export function specRowsEditor(rows) {
  const box = h('div');
  const paint = () => {
    clear(box);
    rows.forEach((r, i) => {
      if (r.kind === 'rea') {
        box.append(h('div.rearow', null,
          h('input', { placeholder: 'Mecânica (ex.: física do pulo)', value: r.mecanica || '', oninput: e => r.mecanica = e.target.value }),
          h('input', { placeholder: 'Jogo de referência', value: r.jogo || '', oninput: e => r.jogo = e.target.value }),
          h('input', { placeholder: 'URL / caminho do dump', value: r.url || '', oninput: e => r.url = e.target.value }),
          h('button.btn.ghost', { onclick: () => { rows.splice(i, 1); paint(); } }, '✕')));
      } else {
        box.append(h('div.specrow', null,
          r.fixed ? h('span.muted', null, r.label) : h('input', { placeholder: 'Especificação', value: r.label || '', oninput: e => r.label = e.target.value }),
          h('input', { placeholder: r.ph || 'digite…', value: r.value || '', oninput: e => r.value = e.target.value }),
          r.fixed ? h('span') : h('button.btn.ghost', { onclick: () => { rows.splice(i, 1); paint(); } }, '✕')));
      }
    });
    box.append(h('div.row', null,
      h('button.btn.small', { onclick: () => { rows.push({ label: '', value: '' }); paint(); } }, icon('plus', 14), 'Especificação')));
  };
  paint();
  return box;
}
export function specToMarkdown(title, desc, rows) {
  let md = `# ${title}\n\n${desc || ''}\n\n## Ferramentas e especificações\n\n`;
  for (const r of rows) {
    if (r.kind === 'rea') { if (r.mecanica || r.jogo) md += `- **REA** fará engenharia reversa da mecânica **${r.mecanica || '?'}** do jogo **${r.jogo || '?'}**${r.url ? ` (${r.url})` : ''}\n`; }
    else if (r.label && r.value) md += `- **${r.label}:** ${r.value}\n`;
  }
  return md + '\n_Editável pelo usuário. A IA segue estas escolhas._\n';
}
export const defaultSpecRows = () => [
  { label: 'Para a engine você vai usar', value: 'Godot 4', fixed: true, ph: 'Godot 4, Three.js, Unity…' },
  { label: 'Para geração de imagens', value: '', fixed: true, ph: 'NovelAI, GPT Image (OpenRouter), Sogni Krea…' },
  { label: 'Para modelos 3D', value: '', fixed: true, ph: 'Sogni Pixal3D, Meshy, Blender…' },
];

function newProjectWizard() {
  const rows = defaultSpecRows();
  const name = h('input', { placeholder: 'Nome do jogo', style: { width: '100%' } });
  const desc = h('textarea', { rows: 3, placeholder: 'A ideia em poucas linhas (pode ser vaga).', style: { width: '100%' } });
  const idea = h('input', { type: 'checkbox', checked: true });
  const body = h('div', null, field('Nome', name), field('Ideia', desc),
    h('h4', { style: { margin: '6px 0 10px' } }, 'Instruções para a IA (editáveis depois)'), specRowsEditor(rows),
    h('label.row', { style: { marginTop: '14px' } }, idea, 'Desenvolver a ideia primeiro em um chat com o desenvolvedor-de-ideias-de-jogo'));
  modal('Novo projeto', body, [{ label: 'Criar projeto', primary: true, run: async () => {
    const title = name.value.trim(); if (!title) { toast('Dê um nome ao projeto.', 'bad'); return false; }
    const meta = { titulo: title, descricao: desc.value.trim(), engine: rows[0].value, capa: '', fundo: '', jogar: '', build: '', criado: Date.now() / 1000 | 0, atualizado: Date.now() / 1000 | 0 };
    try {
      const path = await call('create_project', { root: app.settings.current_root, folder: slug(title), meta, spec: specToMarkdown(title, meta.descricao, rows) });
      const p = { path, folder: slug(title), meta };
      await go('project', { project: p, tab: 'chat' });
      sendMessage(p, idea.checked
        ? `Use a skill desenvolvedor-de-ideias-de-jogo para desenvolver comigo a ideia deste jogo. A especificação inicial está em .papayotron/spec.md. Faça perguntas uma de cada vez. Ao final, atualize spec.md, preencha titulo/descricao em .papayotron/projeto.json e crie os primeiros cartões do kanban.`
        : `Projeto novo. Leia .papayotron/spec.md, preencha .papayotron/projeto.json (titulo, descricao, engine, jogar, build) e crie os cartões P1/P2/P3 da primeira rodada no kanban. Não comece a implementar ainda.`);
    } catch (e) { toast(String(e), 'bad'); return false; }
  } }]);
  name.focus();
}

// ---------------------------------------------------------------- importar projetos existentes

/** Projetos da pasta atual + projetos vinculados (importados no lugar). */
async function loadAll() {
  const s = app.settings;
  const list = await call('list_projects', { root: s.current_root }) || [];
  const seen = new Set(list.map(p => p.path.toLowerCase()));
  for (const path of s.linked || []) {
    if (seen.has(path.toLowerCase())) continue;
    const p = await call('get_project', { path }); if (p) { p.linked = true; list.push(p); seen.add(path.toLowerCase()); }
  }
  list.sort((a, b) => (b.meta.atualizado || 0) - (a.meta.atualizado || 0));
  return list;
}
/** Enquanto alguma IA trabalha, atualiza a biblioteca quando capa/descrição/estado mudam. */
function watch(wrap, projects) {
  const sig = (ps) => JSON.stringify(ps.map(p => [p.path, p.meta.titulo, p.meta.descricao, p.meta.capa, st(p.path).running]));
  let last = sig(projects);
  const t = setInterval(async () => {
    if (!wrap.isConnected) return clearInterval(t);
    if (document.querySelector('.modal')) return;
    const now = await loadAll(); const s2 = sig(now);
    if (s2 !== last) { clearInterval(t); go('library'); }
  }, 5000);
}
export async function startImport(path, model) {
  await call('prepare_import', { path });
  const s = app.settings;
  const underRoot = s.roots.some(r => path.toLowerCase().startsWith(r.toLowerCase().replace(/[\\/]$/, '') + '\\'));
  if (!underRoot && !(s.linked || []).some(x => x.toLowerCase() === path.toLowerCase())) { s.linked = [...(s.linked || []), path]; await saveSettings(); }
  if (model) localStorage.setItem('model:' + path, model);
  const prompt = await call('import_prompt');
  await sendMessage({ path }, prompt);
}
async function importWizard() {
  const dflt = localStorage.getItem('scan-dir') || '';
  const dir = h('input', { value: dflt, placeholder: 'Pasta que contém seus jogos (ex.: D:\\Jogos)', style: { flex: 1 } });
  const single = h('input', { placeholder: 'ou o caminho de um projeto específico', style: { width: '100%' } });
  const list = h('div', { style: { maxHeight: '300px', overflow: 'auto', margin: '8px 0 14px' } });
  const model = select(MODELS, app.settings.default_model || 'claude-opus-5-6');
  const picks = new Set();
  const scan = async () => {
    localStorage.setItem('scan-dir', dir.value.trim());
    clear(list).append(h('span.loader'));
    const c = await call('scan_candidates', { dir: dir.value.trim() }) || [];
    clear(list);
    if (!c.length) list.append(h('p.dim', null, 'Nenhuma subpasta encontrada.'));
    for (const x of c) {
      const cb = h('input', { type: 'checkbox', onchange: e => e.target.checked ? picks.add(x.path) : picks.delete(x.path) });
      list.append(h('label.row', { style: { padding: '6px 4px', borderBottom: '1px solid var(--line)' } }, cb,
        h('b', null, x.name), ...x.markers.map(m => h('span.pill', null, m)), x.imported ? h('span.pill.tag-ia', null, 'já importado') : null));
    }
  };
  const body = h('div', null,
    h('p.muted', { style: { marginTop: 0 } }, 'O projeto continua onde está (fica vinculado). A IA lê tudo e só acrescenta as pastas do Papayotron: kanban, intel, lore e capa. Ela não altera o jogo.'),
    field('Procurar projetos em', h('div.row', null, dir, h('button.btn', { onclick: scan }, 'Procurar'))), list,
    field('Pasta específica', single),
    field('Modelo da análise', model),
    h('p.dim', null, 'Cada importação abre uma sessão do Claude que lê o projeto (usa o seu limite semanal) e gera até 3 imagens de capa com a IA de imagem que você marcou em Ajustes › Ferramentas (sem nenhuma, usa um print do jogo). Rode poucas por vez. Dá para acompanhar no chat de cada projeto.'));
  modal('Importar projetos existentes', body, [{ label: 'Importar e analisar', primary: true, run: async () => {
    const paths = [...picks]; if (single.value.trim()) paths.push(single.value.trim());
    if (!paths.length) { toast('Escolha ao menos um projeto.', 'bad'); return false; }
    for (const p of paths) {
      if (!(await call('exists', { path: p }))) { toast('Pasta não encontrada: ' + p, 'bad'); continue; }
      try { await startImport(p, model.value); } catch (e) { toast(String(e), 'bad'); }
    }
    toast(`${paths.length} projeto(s) em análise. A capa e a descrição aparecem aqui quando a IA terminar.`, 'ok');
    go('library');
  } }]);
  if (dflt) scan();
}
