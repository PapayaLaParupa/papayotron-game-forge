// Painel no celular: de tempos em tempos manda uma foto dos projetos para o servidor do app (painel.rs).
import { call, join, basename } from './api.js';
import { app } from './main.js';
import { resumoDoPainel, aoMudar } from './views/chat.js';

let projetos = [], listadoEm = 0, ultimaFoto = 0, ocupado = false;

async function listar() {
  if (Date.now() - listadoEm < 60e3) return;
  listadoEm = Date.now();
  const achados = new Map();
  try { for (const p of await call('list_projects', { root: app.settings.current_root }) || []) achados.set(p.path, p.meta?.titulo || p.folder); } catch { }
  for (const path of app.settings.linked || []) {
    if (!achados.has(path)) { let p = null; try { p = await call('get_project', { path }); } catch { } achados.set(path, p?.meta?.titulo || basename(path)); }
  }
  projetos = [...achados];
}

export async function publicarPainel() {
  if (!app.settings?.painel_on || ocupado) return;
  ocupado = true; ultimaFoto = Date.now();
  try {
    await listar();
    const lista = projetos.map(([path, nome]) => ({ path: join(path), nome, ...resumoDoPainel(path) }));
    // Trabalhando primeiro, depois pausados, depois os abertos.
    const peso = (p) => (p.trabalhando ? 0 : p.pausa ? 1 : p.aberto ? 2 : 3);
    lista.sort((a, b) => peso(a) - peso(b));
    await call('painel_publicar', { dados: { em: Date.now(), projetos: lista } });
  } catch (e) { console.warn('painel', e); } finally { ocupado = false; }
}

export function initPainel() {
  setInterval(publicarPainel, 5000);
  // Com a janela minimizada o navegador atrasa os relógios: cada novidade da IA também atualiza a foto.
  aoMudar(() => { if (Date.now() - ultimaFoto > 4000) publicarPainel(); });
  publicarPainel();
}

export function novaChave() {
  return [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
}
