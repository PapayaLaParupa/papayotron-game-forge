import { marked } from 'marked';
import { fileUrl, resolve } from './api.js';

// ---------------- frontmatter simples (chave: valor por linha)
export function parseFront(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text || '');
  if (!m) return { data: {}, body: text || '' };
  const data = {};
  for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(':'); if (i < 0) continue;
    let v = line.slice(i + 1).trim();
    if (v.startsWith('"')) {
      const q = /^"(?:[^"\\]|\\.)*"/.exec(v);
      try { v = JSON.parse(q ? q[0] : v); } catch { v = v.replace(/^"|"$/g, ''); }
    } else if (v.startsWith("'")) v = v.replace(/^'|'(\s+#.*)?$/g, '');
    else v = v.replace(/\s+#.*$/, '');
    data[line.slice(0, i).trim()] = v;
  }
  return { data, body: text.slice(m[0].length) };
}
export function writeFront(data, body) {
  const lines = Object.entries(data).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}: ${/[:#"]/.test(String(v)) || v === '' ? JSON.stringify(String(v)) : v}`);
  return `---\n${lines.join('\n')}\n---\n${body.replace(/^\n+/, '')}`;
}

// ---------------- blocos :::
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function attrs(s) { const o = {}; s.replace(/(\w+)=("([^"]*)"|\S+)/g, (_, k, __, q, ) => { o[k] = q ?? _.split('=')[1]; }); return o; }

/** Renderiza markdown com blocos do Papayotron. `dir` = pasta do arquivo (para caminhos relativos). */
export function renderDoc(text, dir) {
  const lines = (text || '').split(/\r?\n/);
  let out = '', buf = [];
  const flush = () => { if (buf.length) { out += marked.parse(buf.join('\n')); buf = []; } };
  for (let i = 0; i < lines.length; i++) {
    const m = /^:::(\w+)\s*(.*)$/.exec(lines[i]);
    if (!m) { buf.push(lines[i]); continue; }
    flush();
    const [, kind, rest] = m;
    const container = ['nota', 'galeria', 'historico', 'ia', 'user'].includes(kind);
    let inner = [];
    if (container) { i++; while (i < lines.length && lines[i].trim() !== ':::') inner.push(lines[i++]); }
    out += block(kind, rest.trim(), inner.join('\n'), dir);
  }
  flush();
  return fixPaths(out, dir);
}
function block(kind, rest, inner, dir) {
  if (kind === 'ia' || kind === 'user') return block('nota', `autor=${kind}`, inner, dir);
  if (kind === 'nota') {
    const a = attrs(rest); const au = a.autor === 'user' ? 'user' : 'ia';
    return `<div class="blk nota ${au}"><div class="who">${au === 'user' ? 'Você' : 'IA'}${a.data ? ' · ' + esc(a.data) : ''}</div>${marked.parse(inner)}</div>`;
  }
  if (kind === 'status') return `<div class="blk status"><span class="pill">status</span><b>${esc(rest)}</b></div>`;
  if (kind === 'galeria') {
    const a = attrs(rest);
    const figs = [...inner.matchAll(/!\[([^\]]*)\]\(([^)]+)\)/g)].map(([, alt, src]) =>
      `<figure class="${a.escolha && a.escolha === alt ? 'pick' : ''}"><img src="${esc(src)}"><figcaption>${esc(alt)}</figcaption></figure>`).join('');
    return `<div class="gal">${figs}</div>`;
  }
  if (kind === 'video') {
    const [file, ...r] = rest.split(/\s+/); const a = attrs(r.join(' '));
    const tags = (a.tags || '').split(',').map(t => t.trim()).filter(Boolean).map(t => `<span class="tagok">${esc(t)}</span>`).join('');
    return `<div class="blk vcard"><video src="${esc(file)}" controls loop muted></video><div style="margin-top:6px">${tags}</div></div>`;
  }
  if (kind === 'estudo') return `<div class="blk estudo"><iframe sandbox="allow-scripts" data-src="${esc(rest)}"></iframe></div>`;
  if (kind === 'historico') return `<details class="blk"><summary>${esc(rest || 'Histórico')}</summary>${marked.parse(inner)}</details>`;
  if (kind === 'tarefa') return `<div class="blk"><span class="pill">kanban</span> <a href="${esc(rest)}" data-kanban="1">${esc(rest.split('/').pop())}</a></div>`;
  return `<div class="blk"><code>:::${esc(kind)} ${esc(rest)}</code></div>`;
}
function fixPaths(html, dir) {
  const tpl = document.createElement('template'); tpl.innerHTML = html;
  const abs = (s) => /^(https?:|data:|asset:|blob:)/.test(s) ? s : fileUrl(resolve(dir, decodeURI(s)));
  tpl.content.querySelectorAll('img[src],video[src],source[src]').forEach(el => el.setAttribute('src', abs(el.getAttribute('src'))));
  tpl.content.querySelectorAll('iframe[data-src]').forEach(el => el.setAttribute('src', abs(el.dataset.src)));
  return tpl.innerHTML;
}
