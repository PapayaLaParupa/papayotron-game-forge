import { call, join } from '../api.js';
import { h, clear, icon, modal, toast, field } from '../ui.js';
import { app, go } from '../main.js';
import { chatView, roundLauncher } from './chat.js';
import { kanbanView } from './kanban.js';
import { pagesView } from './pages.js';
import { viewerView } from './viewer3d.js';
import { filesView } from './files.js';
import { playOrBuild, startImport } from './library.js';
import { moveProjectDialog, duplicateProjectDialog, deleteProjectDialog } from './move.js';
import { assetsView } from './assets.js';
import { galleryView } from './gallery.js';
import { historyView } from './history.js';
import { projectSettingsView } from './projsettings.js';

const TABS = [['chat', 'chat', 'Chat'], ['kanban', 'kanban', 'Kanban'], ['intel', 'brain', 'Intel'], ['lore', 'book', 'Lorebook'], ['galeria', 'photos', 'Galeria'], ['assets', 'box', 'Assets'], ['historico', 'clock', 'Histórico'], ['arquivos', 'file', 'Arquivos'], ['ajustes', 'gear', 'Ajustes']];

async function refreshMeta(p) {
  try { p.meta = JSON.parse(await call('read_text', { path: join(p.path, '.papayotron', 'projeto.json') })); } catch { }
}
function editSpec(p) {
  const path = join(p.path, '.papayotron', 'spec.md');
  call('read_text', { path }).catch(() => '').then(text => {
    const t = h('textarea', { value: text, rows: 18, style: { width: '100%', fontFamily: 'Consolas, monospace' } });
    modal('Especificação (instruções para a IA)', h('div', null, h('p.dim', { style: { marginTop: 0 } }, 'Engine, geradores e outras escolhas. A IA lê no início de cada sessão.'), t),
      [{ label: 'Salvar', primary: true, run: async () => { await call('write_text', { path, content: t.value }); toast('Especificação salva.', 'ok'); } }]);
  });
}

export async function projectView() {
  const p = app.project;
  await refreshMeta(p);
  const wrap = h('div', { style: { display: 'flex', flexDirection: 'column', height: '100%' } });
  const body = h('div.pbody');
  const tabs = h('div.tabs');
  const paintTabs = () => clear(tabs).append(...TABS.map(([id, ic, label]) => h('button.tab' + (app.tab === id ? '.on' : ''), { onclick: () => show(id) }, icon(ic, 16), label)));
  async function show(id) {
    app.tab = id; paintTabs(); clear(body);
    const od = app.openDoc; app.openDoc = null;
    if (id === 'chat') body.append(await chatView(p));
    if (id === 'kanban') body.append(await kanbanView(p));
    if (id === 'intel') body.append(await pagesView(p, 'intel', od));
    if (id === 'lore') body.append(await pagesView(p, 'lore', od));
    if (id === 'modelos' || id === 'assets') body.append(await assetsView(p));
    if (id === 'galeria') body.append(await galleryView(p));
    if (id === 'historico') body.append(await historyView(p));
    if (id === 'arquivos') body.append(await filesView(p));
    if (id === 'ajustes') body.append(await projectSettingsView(p));
  }
  wrap.append(h('div.phead', null,
    h('button.btn.ghost', { onclick: () => go('library'), title: 'Voltar para os projetos' }, icon('back')),
    h('h2', null, p.meta.titulo || p.folder), p.meta.engine ? h('span.pill', null, p.meta.engine) : null,
    h('div.grow'),
    h('button.btn.small', { title: 'A IA relê o projeto e reorganiza kanban, intel, lore, capa e descrição (sem mexer no jogo)', onclick: () => modal('Organizar com IA',
      h('p', null, 'A IA vai reler o projeto e atualizar kanban, Intel, Lorebook, descrição e capa (até 3 imagens com a IA de imagem que você marcou), e ajustar o projeto ao formato atual do app: galeria de prints por rodada (cópias), moodboard para o crítico visual, origem dos assets e nomes dos relatórios. O jogo não é alterado e nada que ele usa é movido. Continuar?'),
      [{ label: 'Organizar', primary: true, run: async () => { await startImport(p.path); show('chat'); } }]) }, icon('spark', 14), 'Organizar com IA'),
    h('button.btn.small', { onclick: () => editSpec(p) }, icon('doc', 14), 'Especificação'),
    h('button.btn.small', { onclick: () => call('open_path', { path: p.path }) }, icon('folder', 14), 'Pasta'),
    h('button.btn.small', { title: 'Mover o projeto para outra pasta ou disco (ex.: HD externo)', onclick: () => moveProjectDialog(p) }, icon('folder', 14), 'Mover'),
    h('button.btn.small', { title: 'Fazer uma ou mais cópias deste projeto (ex.: a mesma base feita por IAs diferentes)', onclick: () => duplicateProjectDialog(p) }, icon('plus', 14), 'Duplicar'),
    h('button.btn.small.danger', { title: 'Excluir o projeto (a pasta vai para a Lixeira)', onclick: () => deleteProjectDialog(p) }, icon('trash', 14), 'Excluir'),
    h('button.btn.small', { onclick: () => playOrBuild(p, 'build') }, icon('build', 14), 'Build'),
    h('button.btn.small.primary', { onclick: () => playOrBuild(p, 'jogar') }, icon('play', 14), 'Jogar')),
    tabs, body);
  await show(app.tab || 'chat');
  return wrap;
}
