// Camada fina de IPC. Fora do Tauri (navegador comum) usa um mock para testar a interface.
const T = window.__TAURI__ || null;
const inTauri = !!window.__TAURI_INTERNALS__;

let core, event;
if (inTauri) {
  core = await import('@tauri-apps/api/core');
  event = await import('@tauri-apps/api/event');
}

const mock = {
  get_settings: () => ({ roots: ['C:\\Jogos'], current_root: 'C:\\Jogos', sogni_sdk: '', default_model: 'opus' }),
  list_projects: () => [
    { path: 'C:\\Jogos\\Demo', folder: 'Demo', meta: { titulo: 'Echoes of Aelor', descricao: 'RPG de fantasia num mundo de ecos antigos.', engine: 'Godot' } },
    { path: 'C:\\Jogos\\Neon', folder: 'Neon', meta: { titulo: 'Neon Circuit', descricao: 'Ação cyberpunk numa cidade das corporações.' } },
  ],
  list_dir: () => [], read_text: () => '', exists: () => false, claude_running: () => false, contract_text: () => '(mock)',
};

export const isTauri = inTauri;
export async function call(cmd, args = {}) {
  if (inTauri) return core.invoke(cmd, args);
  const f = mock[cmd];
  return f ? f(args) : null;
}
export async function on(name, cb) {
  if (inTauri) return event.listen(name, (e) => cb(e.payload));
}
export function fileUrl(path) {
  if (!path) return '';
  return inTauri ? core.convertFileSrc(path) : path;
}

// utilidades de caminho (Windows)
export const join = (...p) => p.filter(Boolean).join('\\').replace(/[\\/]+/g, '\\');
export const dirname = (p) => p.replace(/[\\/][^\\/]*$/, '');
export const basename = (p) => p.split(/[\\/]/).pop();
export function resolve(baseDir, rel) {
  if (/^[a-zA-Z]:[\\/]/.test(rel)) return rel.replace(/\//g, '\\');
  const parts = baseDir.split(/[\\/]/);
  for (const seg of rel.split(/[\\/]/)) {
    if (seg === '..') parts.pop(); else if (seg && seg !== '.') parts.push(seg);
  }
  return parts.join('\\');
}
export const relTo = (base, full) => full.startsWith(base) ? full.slice(base.length).replace(/^[\\/]/, '').replace(/\\/g, '/') : full;

export async function fileToB64(file) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
}
