import { call } from './api.js';
import { h, clear, icon } from './ui.js';
import { libraryView } from './views/library.js';
import { projectView } from './views/project.js';
import { mediaView } from './views/media.js';
import { characterView } from './views/character.js';
import { settingsView } from './views/settings.js';
import { assistenteFerramentas, salvarFerramentasDoc } from './ferramentas.js';
import { initClaudeEvents } from './views/chat.js';
import { initPainel } from './painel.js';
import { conferirSkills } from './trava.js';
import './seguro.js';

export const app = { settings: null, route: 'library', project: null, tab: 'chat' };
/** Pasta da mídia geral (fora dos projetos): Ajustes › Geral, padrão Documentos\Papayotron\Midia. */
export const midia = (...p) => [app.settings?.media_dir || 'C:\\Papayotron\\Midia', ...p].join('\\');

const root = document.getElementById('app');
const nav = h('nav.side');
const main = h('main.main');
root.append(h('div.shell', null, nav, main));

function navBtn(id, ic, label) {
  return h('button.navbtn' + (app.route === id ? '.on' : ''), { title: label, onclick: () => go(id) }, icon(ic, 22), h('small', null, label));
}
function renderNav() {
  clear(nav).append(...[
    h('div.brand', { title: 'Papayotron' }, h('img', { src: '/papaya.svg', width: 30 })),
    navBtn('library', 'folder', 'Projetos'),
    app.project ? navBtn('project', 'chat', 'Projeto') : null,
    navBtn('media', 'spark', 'Mídia'),
    navBtn('character', 'person', 'Personagem'),
    h('div.grow'),
    navBtn('settings', 'gear', 'Ajustes'),
  ].filter(Boolean));
}
export async function go(route, extra = {}) {
  Object.assign(app, extra, { route });
  renderNav();
  clear(main);
  if (route === 'library') main.append(await libraryView());
  if (route === 'project') main.append(await projectView());
  if (route === 'media') main.append(await mediaView());
  if (route === 'character') main.append(await characterView());
  if (route === 'settings') main.append(await settingsView());
}
export async function saveSettings() { await call('save_settings', { settings: app.settings }); }

app.settings = await call('get_settings');
// Modelos trocados de versão: o que estava salvo com o id antigo passa para o novo (perfis, papéis, padrão, crítico e projetos).
{
  const TROCA = { 'claude-opus-5-5': 'claude-opus-5-6', 'claude-sonnet-5-5': 'claude-sonnet-5-6' };
  const re = new RegExp(Object.keys(TROCA).join('|'), 'g');
  const antes = JSON.stringify(app.settings), depois = antes.replace(re, (x) => TROCA[x]);
  if (depois !== antes) { app.settings = JSON.parse(depois); saveSettings().catch(() => { }); }
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i), v = localStorage.getItem(k); if (k.startsWith('model:') && TROCA[v]) localStorage.setItem(k, TROCA[v]); }
}
initClaudeEvents();
initPainel();
await conferirSkills();
go('library');
// Primeira abertura: pergunta quais ferramentas a pessoa tem. Depois, só regrava ferramentas.md (vale para todos os projetos).
if (!app.settings.onboarding_ok) assistenteFerramentas(); else salvarFerramentasDoc().catch(() => { });
