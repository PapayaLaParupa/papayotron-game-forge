import { marked } from 'marked';
import { modelosRodada, perfisDe, perfilPorId } from '../modelos.js';
import { call, on, join, fileUrl, resolve, basename, fileToB64 } from '../api.js';
import { h, clear, icon, modal, toast, field, select } from '../ui.js';
import { app, saveSettings } from '../main.js';
import { loadCards } from './kanban.js';
import { autoSnap } from './history.js';
import { criticoFila } from '../critico.js';
import * as trava from '../trava.js';
import { estruturaCfg, estruturaVale, montarRastreio, lerRastreio, secoesFaltando, docEstrutura, nomeRastreio, nomeBrief } from '../estrutura.js';
import { dentroDaPausa, fimDaPausa, rodadaTerminou, temRelatorio, podeComecar, ultimaRodada } from '../maratona-core.js';

export const MODELS = [['claude-opus-5-6', 'Opus 5.6'], ['claude-fable-5-2', 'Fable 5.2'], ['claude-sonnet-5-6', 'Sonnet 5.6'], ['claude-haiku-5-5', 'Haiku 5.5']];
// "gemini-4-neon-high" -> "Neon alto" (selo das delegações no painel).
const EFFORT_PT = { low: 'baixo', medium: 'médio', high: 'alto', xhigh: 'máximo' };
export const geminiShort = (id) => {
  if (!id) return '';
  const m = /^gemini-[\d.]+-(.+?)-(low|medium|high|xhigh)$/.exec(id);
  return m ? `${m[1][0].toUpperCase() + m[1].slice(1)} ${EFFORT_PT[m[2]]}` : id.replace(/^gemini-/, '');
};
export const EFFORTS = [['', 'Esforço padrão'], ['low', 'Baixo'], ['medium', 'Médio'], ['high', 'Alto'], ['xhigh', 'Muito alto'], ['max', 'Máximo']];
// IA principal do chat (quem conversa com você e chama os agentes). Codex e Antigravity rodam pela chat-ponte.
export const MOTORES = [['claude', 'Claude'], ['codex', 'ChatGPT (Codex)'], ['agy', 'Antigravity']];
const NOME_MOTOR = Object.fromEntries(MOTORES);
const MODELO_PADRAO = { codex: 'gpt-6.3-astra', agy: 'gemini-4-neon-high' };
export const motorDe = (path) => localStorage.getItem('engine:' + path) || app.settings.chat_engine || 'claude';
const kModelo = (path, m = motorDe(path)) => (m === 'claude' ? 'model:' : `model:${m}:`) + path;
const kEsforco = (path, m = motorDe(path)) => (m === 'claude' ? 'effort:' : `effort:${m}:`) + path;
const modeloDe = (path, m = motorDe(path)) => localStorage.getItem(kModelo(path, m)) || (m === 'claude' ? app.settings.default_model || 'claude-opus-5-6' : (listasMotor[m]?.[0]?.[0] || MODELO_PADRAO[m]));
// Modelos das contas (Codex: ~/.codex/models_cache.json; Antigravity: agy models).
const listasMotor = { claude: MODELS, codex: [], agy: [], codexEsf: {} };
let listasCarregadas = null;
function carregarListasMotor() {
  return listasCarregadas ||= (async () => {
    try { const r = await call('agentes', { args: ['modelos', '--cli', 'codex'] }); listasMotor.codex = (r.detalhes || []).filter((m) => !/oculto/.test(m.nome)).map((m) => [m.id, m.nome]); listasMotor.codexEsf = Object.fromEntries((r.detalhes || []).map((m) => [m.id, m.esforcos || []])); } catch { }
    try { const r = await call('gemini', { args: ['modelos'] }); listasMotor.agy = (r.modelos || []).map((m) => [m.id, m.nome || m.id]); } catch { }
  })();
}
const NOME_ESF = { none: 'Nenhum', low: 'Baixo', medium: 'Médio', high: 'Alto', xhigh: 'Muito alto', max: 'Máximo', ultra: 'Ultra', persistent: 'Persistente' };
function esforcosDe(m, modelo) {
  if (m === 'codex' && listasMotor.codexEsf[modelo]?.length) return [['', 'Esforço padrão'], ...listasMotor.codexEsf[modelo].map((e) => [e, NOME_ESF[e] || e])];
  if (m === 'agy') return [['', 'Esforço padrão'], ...['low', 'medium', 'high', 'xhigh', 'max'].map((e) => [e, NOME_ESF[e]])];
  return EFFORTS;
}
const NIVEIS = ['Normal', 'Médio', 'Alto', 'Máximo', 'Máximo+', 'Máximo++', 'Máximo+++', 'Legendary', 'Master', 'Master+', 'Studio'];

const states = new Map();
export function st(path) {
  if (!states.has(path)) states.set(path, {
    items: [], agents: new Map(), toolMap: new Map(), live: null, running: false, alive: false,
    sessionId: null, model: null, usage: { week: null, five: null, at: 0 }, round: null, cards: [], render: null, loaded: false,
  });
  return states.get(path);
}
export function forgetState(path) { states.delete(path); }
const P = (p, rel) => join(p, '.papayotron', rel);
async function readJson(path, dflt) { try { return JSON.parse(await call('read_text', { path })); } catch { return dflt; } }
const writeJson = (path, v) => call('write_text', { path, content: JSON.stringify(v, null, 2) });

// Tamanho do contexto da conversa (tokens que cada passo relê). Guardado por projeto.
const fmtK = (n) => n >= 1e6 ? (n / 1e6).toFixed(2) + ' M' : Math.round((n || 0) / 1000) + ' mil';
const saveCtx = (path) => { try { localStorage.setItem('ctx:' + path, String(st(path).ctx || 0)); } catch { } };
export function compactWindow() {
  const w = (app.settings.compact_window || '200k').toLowerCase();
  if (w === 'auto') return 1e6;
  const m = /^(\d+(?:\.\d+)?)\s*([km]?)$/.exec(w); if (!m) return 2e5;
  const v = +m[1]; return m[2] === 'm' ? v * 1e6 : m[2] === 'k' || v < 1000 ? v * 1e3 : v;
}

let dirty = new Set(), raf = 0, ouvinte = null;
export const aoMudar = (f) => { ouvinte = f; };
function touch(path) {
  ouvinte?.(path);
  dirty.add(path);
  if (!raf) raf = requestAnimationFrame(() => { raf = 0; for (const p of dirty) st(p).render?.(); dirty.clear(); });
}
function toolLabel(c) {
  const i = c.input || {};
  const arg = i.command || i.file_path || i.path || i.pattern || i.url || i.query || i.skill || i.description || '';
  return `${c.name}${arg ? ' · ' + String(arg).replace(/\s+/g, ' ').slice(0, 140) : ''}`;
}

// ---------------------------------------------------------------- painel no celular
/** Resumo de um projeto para o painel: só o que já está na memória (não abre nem mexe em nada). */
export function resumoDoPainel(path) {
  const s = states.get(path);
  if (!s?.loaded) return { aberto: false };
  const r = s.round, m = motorDe(path);
  const corta = (t, n) => (t.length > n ? t.slice(0, n) + '…' : t);
  const falas = s.items.filter((i) => ['ai', 'user', 'app', 'sys', 'feito'].includes(i.kind) && i.text);
  const prints = [];
  for (const it of s.items.slice(-60)) {
    if (it.kind === 'img') prints.push(...it.paths);
    if (it.kind === 'ai') for (const x of String(it.text).matchAll(MD_IMG)) {
      if (/^(https?:|data:)/.test(x[1])) continue;
      let src = x[1]; try { src = decodeURI(src); } catch { }
      prints.push(resolve(path, src.replace(/^file:\/+/, '')));
    }
  }
  const COL = { proxima: 'próxima rodada', andamento: 'em andamento', feito: 'feito' };
  const col = {}; for (const k of s.cards || []) { const n = COL[k.status || 'proxima']; if (n) col[n] = (col[n] || 0) + 1; }
  return {
    aberto: true,
    trabalhando: !!trabalhando(s),
    ia: NOME_MOTOR[m] || m,
    rodada: r ? `R${r.n} · ${r.modo} ${r.perfil ? '★ ' + r.perfil.nome : r.nivel}${r.completa ? ' · completa' : ''}` : '',
    pausa: s.pause?.pendente ? `${s.pause.motivo || 'pausado'}${s.pause.resetAt ? ' · volta ' + hhmm(s.pause.resetAt) : ''}` : '',
    uso: { cinco: s.usage.five, semana: s.usage.week, resetCinco: s.usage.fiveReset, resetSemana: s.usage.weekReset },
    cartoes: Object.entries(col).map(([k, v]) => `${k}: ${v}`).join(' · '),
    agentes: [...s.agents.values()].filter((a) => a.status === 'run').map((a) => corta(`${a.desc}${a.last ? ' — ' + a.last : ''}`, 220)),
    prints: [...new Set(prints.reverse())].slice(0, 8),
    mensagens: falas.slice(-12).map((i) => ({ tipo: i.kind === 'feito' ? 'app' : i.kind, texto: corta(String(i.text), 1500) })),
  };
}

// ---------------------------------------------------------------- trava do ChatGPT (etapas)
async function fimDaTrava(path, texto) {
  const s = st(path);
  try {
    const { avisos, enviar } = await trava.depoisDoTurno(path, texto);
    for (const t of avisos) s.items.push({ kind: 'app', text: t });
    s.trava = await trava.ler(path); touch(path);
    if (enviar) await sendMessage({ path }, enviar, { app: true });
  } catch (e) { s.items.push({ kind: 'app', text: 'Trava: falha ao conferir o turno: ' + e }); touch(path); }
}

// ---------------------------------------------------------------- imagens no chat
const IMG_RE = /\.(png|jpe?g|webp|gif|bmp)$/i;
function pushImg(project, paths, who) {
  const s = st(project), last = s.items.at(-1);
  if (last?.kind === 'img' && last.who === who && last.paths.length < 12) last.paths.push(...paths);
  else s.items.push({ kind: 'img', paths, who });
  touch(project);
}
// Imagem que a IA (ou um subagente) abriu: Read de arquivo de imagem usa o próprio arquivo;
// outras ferramentas que devolvem imagem (prints de navegador, MCPs) são salvas em .papayotron/chat-img.
async function imgFromResult(project, r, parent) {
  const s = st(project), info = s.toolInfo?.get(r.tool_use_id);
  if (r.is_error || !info) return;
  const a = parent ? s.agents.get(parent) : null;
  const who = a ? `agente: ${a.desc}` : '';
  const fp = info.input?.file_path;
  if (info.name === 'Read' && fp && IMG_RE.test(fp)) return pushImg(project, [resolve(project, fp)], who);
  const blocks = Array.isArray(r.content) ? r.content.filter(b => b.type === 'image' && b.source?.data) : [];
  if (!blocks.length) return;
  const paths = [];
  for (const [i, b] of blocks.entries()) {
    const ext = (b.source.media_type || 'image/png').split('/')[1].replace('jpeg', 'jpg');
    const path = P(project, `chat-img\\${r.tool_use_id}-${i}.${ext}`);
    try { await call('write_b64', { path, data: b.source.data }); paths.push(path); } catch { }
  }
  if (paths.length) pushImg(project, paths, who || info.name.replace(/^mcp__[^_]+__/, ''));
}
// Imagens que a IA mostra com ![](caminho) são os checkpoints: vão para a galeria da rodada (e para o crítico).
const MD_IMG = /!\[[^\]]*\]\(<?([^)>\s]+)>?\)/g;
async function galleryFromText(project, text) {
  const s = st(project);
  const rodada = s.round ? 'R' + String(s.round.n).padStart(2, '0') : '';
  for (const m of String(text || '').matchAll(MD_IMG)) {
    let src = m[1]; if (/^(https?:|data:)/.test(src)) continue;
    try { src = decodeURI(src); } catch { }
    src = resolve(project, src.replace(/^file:\/+/, ''));
    if (!IMG_RE.test(src)) continue;
    try {
      const r = await call('gallery_add', { project, round: rodada, src });
      if (r.novo) criticoFila(project, r.path, {
        rodada: s.round?.n,
        onCartoes: (n, resumo) => {
          s.items.push({ kind: 'app', text: `Crítico visual: ${n ? `${n} cartão(ões) novo(s) no kanban` : 'nada a corrigir'}${resumo ? ' · ' + resumo : ''}` }); touch(project);
          if (n && app.settings.critico_avisar !== false && s.running) sendMessage({ path: project }, `[Papayotron] O crítico visual olhou os prints recentes e abriu ${n} cartão(ões) "Visual:" no kanban (tipo critica). Considere-os ao continuar: corrija agora o que for rápido e do escopo desta rodada; o resto fica para a próxima.`, { app: true });
        },
        onErro: (msg) => { s.items.push({ kind: 'app', text: 'Crítico visual falhou: ' + msg.slice(0, 200) }); touch(project); },
      });
    } catch { }
  }
}
export function viewImage(path) {
  const src = /^(https?:|data:)/.test(path) ? path : fileUrl(path);
  modal(basename(path), h('div.imgview', null, h('img', { src })),
    /^(https?:|data:)/.test(path) ? [] : [{ label: 'Abrir no Windows', run: () => { call('open_path', { path }); return false; } }]);
}
function thumb(path) {
  return h('img.chatimg', { src: fileUrl(path), loading: 'lazy', title: path, onclick: () => viewImage(path), onerror: (e) => e.target.remove() });
}
// Prepara a imagem colada/anexada: até 2000 px no lado maior e menos de ~3,5 MB (limite da API é 5 MB).
async function prepImage(file) {
  const bmp = await createImageBitmap(file);
  const big = Math.max(bmp.width, bmp.height), okType = /^image\/(png|jpeg|webp|gif)$/.test(file.type);
  if (big <= 2000 && file.size <= 3.5e6 && okType) return { data: await fileToB64(file), ext: file.type.split('/')[1].replace('jpeg', 'jpg') };
  const k = Math.min(1, 2000 / big), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  let blob = await new Promise(r => c.toBlob(r, 'image/png')), ext = 'png';
  if (blob.size > 3.5e6) { blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9)); ext = 'jpg'; }
  return { data: await fileToB64(blob), ext };
}
async function saveAttachments(project, files) {
  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14), out = [];
  for (const [i, f] of files.entries()) {
    const { data, ext } = await prepImage(f);
    const path = P(project, `anexos\\${stamp}-${i + 1}.${ext}`);
    await call('write_b64', { path, data }); out.push(path);
  }
  return out;
}

// ---------------------------------------------------------------- eventos do CLI
export function initClaudeEvents() {
  on('claude-line', ({ project, line, gen }) => {
    let e; try { e = JSON.parse(line); } catch { return; }
    const s = st(project);
    if (s.gen && gen !== s.gen) return;
    if (e.type === 'system' && e.subtype === 'init') {
      s.alive = true; s.sessionId = e.session_id; s.model = e.model;
      const eng = e.engine || 'claude'; s.sessEngine = eng; (s.porMotor ||= {})[eng] = { session_id: e.session_id, model: e.model };
      if (eng === 'claude') s.ctxInfo = null;
      writeJson(P(project, 'sessao.json'), { session_id: e.session_id, model: e.model, engine: eng, por_motor: s.porMotor });
    } else if (e.type === 'system' && e.subtype === 'papayotron_ctx') {
      // IA principal em outra CLI: janela e ponto de condensação dela (não os do Claude).
      s.ctxInfo = { engine: e.engine, janela: e.janela || null, condensaEm: e.condensa_em || null };
    } else if (e.type === 'system' && e.subtype === 'compact_boundary') {
      const m = e.compact_metadata || {};
      // O Antigravity não diz o tamanho depois de condensar: o medidor atualiza na próxima resposta.
      if (m.post_tokens != null) { s.ctx = m.post_tokens; saveCtx(project); }
      s.items.push({ kind: 'sys', text: `Contexto condensado${m.trigger === 'auto' ? ' automaticamente' : ''}${e.engine ? ' pelo ' + (NOME_MOTOR[e.engine] || e.engine) : ''}: ` + (m.post_tokens != null ? `${fmtK(m.pre_tokens)} → ${fmtK(m.post_tokens)} tokens` : `${m.pre_tokens ? fmtK(m.pre_tokens) + ' tokens resumidos' : 'conversa resumida'}`) });
    } else if (e.type === 'stream_event' && !e.parent_tool_use_id) {
      const ev = e.event;
      // Turno que a IA começou sozinha (agente em segundo plano terminou): ela está trabalhando.
      if (ev?.type === 'message_start') s.running = true;
      if (ev?.type === 'content_block_delta' && ev.delta?.type === 'text_delta') {
        if (!s.live) { s.live = { kind: 'ai', text: '' }; s.items.push(s.live); }
        s.live.text += ev.delta.text;
      }
    } else if (e.type === 'assistant') {
      const parent = e.parent_tool_use_id;
      if (parent) s.lastSub = Date.now(); else s.running = true;
      const u = e.message?.usage;
      if (!parent && u) { const c = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0); if (c) { s.ctx = c; saveCtx(project); } }
      for (const c of e.message?.content || []) {
        if (c.type === 'text' && !parent) {
          if (s.live) { s.live.text = c.text; s.live.final = true; s.live = null; } else s.items.push({ kind: 'ai', text: c.text, final: true });
          galleryFromText(project, c.text);
        } else if (c.type === 'text' && s.agents.has(parent)) s.agents.get(parent).last = c.text.slice(0, 160);
        else if (c.type === 'tool_use') {
          (s.toolInfo ||= new Map()).set(c.id, { name: c.name, input: c.input });
          if (c.name === 'Agent' || c.name === 'Task') {
            s.agents.set(c.id, { id: c.id, desc: c.input?.description || 'agente', type: c.input?.subagent_type || 'general-purpose', model: c.input?.model || '', status: 'run', last: '', steps: 0, start: Date.now(), parent });
            s.items.push({ kind: 'agent', id: c.id });
          } else if (parent && s.agents.has(parent)) { const a = s.agents.get(parent); a.last = toolLabel(c); a.steps++; }
          else if (!parent) { const it = { kind: 'tool', id: c.id, label: toolLabel(c) }; s.items.push(it); s.toolMap.set(c.id, it); }
        }
      }
    } else if (e.type === 'user') {
      const c = e.message?.content;
      const echo = typeof c === 'string' ? c : Array.isArray(c) && !c.some(r => r.type === 'tool_result') ? c.find(b => b.type === 'text')?.text : null;
      if (!e.parent_tool_use_id && echo != null) {
        const q = s.items.find(i => i.kind === 'user' && i.queued && (i.sent || i.text) === echo); if (q) q.queued = false;
      } else if (Array.isArray(c)) for (const r of c) if (r.type === 'tool_result') {
        const a = s.agents.get(r.tool_use_id); if (a) { a.status = r.is_error ? 'erro' : 'done'; a.end = Date.now(); }
        const t = s.toolMap.get(r.tool_use_id); if (t) t.done = true;
        imgFromResult(project, r, e.parent_tool_use_id);
        s.toolInfo?.delete(r.tool_use_id);
      }
    } else if (e.type === 'rate_limit_event') {
      const info = e.rate_limit_info || {}, w = info.unifiedWindows;
      if (w) { s.usage = usageFrom(w, s.usage); checkBudget(project); checkFiveHour(project); }
      // Travou de verdade (antes do aviso): agenda a retomada para o reset da janela que travou.
      if (info.status === 'rejected') limitHit(project, info.resetsAt, info.rateLimitType);
    } else if (e.type === 'result') {
      if (e.is_error && /usage limit|limit reached|hit your limit|rate.?limit/i.test(String(e.result || ''))) limitHit(project, s.usage.fiveReset, 'five_hour');
      s.running = false; s.live = null;
      for (const a of s.agents.values()) if (a.status === 'run') { a.status = e.subtype === 'success' ? 'done' : 'parado'; a.end = Date.now(); }
      const secs = Math.round((e.duration_ms || 0) / 1000);
      s.lastResult = Date.now();
      // Foto do histórico ao fim de cada resposta (só se o histórico estiver ativo e algo mudou).
      const lastUser = [...s.items].reverse().find(i => i.kind === 'user')?.text || '';
      autoSnap(project, `${s.round ? `R${s.round.n} · ` : ''}${lastUser.replace(/^\[Papayotron\]\s*/, '').replace(/\s+/g, ' ').slice(0, 90) || 'resposta da IA'}`);
      setTimeout(() => maratonaTick(project), 3000);
      verificarRodadaCompleta(project);
      checarBrief(project);
      if (s.sessEngine === 'codex' && trava.travaVale('codex')) fimDaTrava(project, e.result);
      s.items.push({ kind: 'sys', text: `${e.subtype === 'success' ? 'Pronto' : e.subtype === 'error_during_execution' ? 'Interrompido' : 'Parou (' + e.subtype + ')'} · ${secs >= 60 ? Math.round(secs / 60) + ' min' : secs + ' s'} · ${e.num_turns || 0} passos` });
      saveChat(project);
    }
    touch(project);
  });
  on('claude-exit', ({ project, gen }) => { const s = st(project); if (s.gen && gen !== s.gen) return; s.alive = false; s.running = false; s.items.push({ kind: 'sys', text: 'Sessão encerrada.' }); touch(project); saveChat(project); });
  on('claude-stderr', ({ project, line }) => { if (/error|erro/i.test(line)) { st(project).items.push({ kind: 'app', text: line.slice(0, 300) }); touch(project); } });

  // Medição enquanto trabalha, mesmo sem chegar mensagem nenhuma. O número que vem junto das respostas já conta;
  // o app só consulta (sem custo, usage_probe) se ele estiver velho: 2 min perto do aviso, 5 min longe dele,
  // 10 min depois que o aviso já saiu. Com a IA parada, não consulta nada. Codex/Antigravity: a cada 3 min.
  let medindo = false;
  setInterval(async () => {
    if (medindo) return;
    medindo = true;
    try {
      const g = fiveGuard(), ativos = [...states].filter(([, s]) => trabalhando(s));
      const claude = ativos.filter(([path]) => motorDe(path) === 'claude');
      const passo = (path, s) => g == null || jaAvisado(path) ? 10 * 60e3 : s.usage.five == null || s.usage.five >= g - 15 ? 115e3 : 295e3;
      // A leitura mais nova de qualquer projeto vale para todos: é a mesma conta.
      let u = [...states].filter(([path]) => motorDe(path) === 'claude').map(([, s]) => s.usage).sort((x, y) => y.at - x.at)[0];
      if (claude.some(([path, s]) => Date.now() - u.at >= passo(path, s))) u = await medirUso(claude[0][0]);
      for (const [path, s] of claude) {
        if (u.at > s.usage.at) { s.usage = { ...u }; checkBudget(path); checkReserva(path); touch(path); }
        checkFiveHour(path); // sem consulta: só compara o número que já tem
      }
      for (const [path, s] of ativos) if (motorDe(path) !== 'claude' && Date.now() - s.usage.at >= 170e3) {
        s.usage.at = Date.now();
        try { await medirUso(path); checkBudget(path); checkFiveHour(path); checkReserva(path); touch(path); } catch { }
      }
    } catch { } finally { medindo = false; }
  }, 60e3);
  // Retomada depois do reset: confere a cada 30 s os projetos pausados (inclusive os pausados antes de abrir o app).
  let awake = false;
  setInterval(() => {
    let waiting = false;
    for (const [path, s] of states) if (s.pause?.pendente) { waiting = true; tryResume(path); }
    // Enquanto alguma pausa espera o reset, o PC não suspende (senão a retomada não acontece).
    if (waiting !== awake && !app.settings.resume_off) { awake = waiting; call('keep_awake', { on: waiting }).catch(() => { }); }
  }, 30e3);
  setTimeout(scanPaused, 4000);
  setInterval(() => { for (const [path, s] of states) if (s.mar?.ativa) maratonaTick(path); }, 60e3);
}

// ---------------------------------------------------------------- limite de 5 h: pausa segura e retomada
// O reset vem em segundos (rate_limit_event) ou em data ISO (get_usage). Janela que não veio mantém a leitura anterior.
const segundos = (x) => (typeof x === 'string' ? Math.round(Date.parse(x) / 1000) || null : x || null);
export const usageFrom = (w, antes = {}) => {
  const pct = (j, v) => (j?.utilization == null ? v ?? 0 : Math.round(j.utilization * 100));
  const u = { week: pct(w.seven_day, antes.week), five: pct(w.five_hour, antes.five),
    fiveReset: segundos(w.five_hour?.resetsAt) ?? antes.fiveReset ?? null, weekReset: segundos(w.seven_day?.resetsAt) ?? antes.weekReset ?? null, at: Date.now() };
  gravarUsoClaude(u);
  return u;
};
// Último uso do Claude visto pelo app: a ponte e o limite de agentes leem para respeitar a reserva do usuário.
let usoDir = null;
async function gravarUsoClaude(u) {
  try { usoDir ||= await call('app_data_dir'); await call('write_text', { path: usoDir + '\\uso-claude.json', content: JSON.stringify({ semana: u.week, cinco: u.five, resetSemana: u.weekReset ? u.weekReset * 1000 : null, resetCinco: u.fiveReset ? u.fiveReset * 1000 : null, em: Date.now() }) }); } catch { }
}
/** Mede o uso da conta da IA principal do projeto (Claude: usage_probe; Codex/Antigravity: ponte de agentes). */
async function medirUso(path) {
  const m = motorDe(path), s = st(path);
  if (m === 'claude') { const r = await call('usage_probe'); s.usage = usageFrom(r.unifiedWindows); return s.usage; }
  const r = await call('agentes', { args: ['uso'] });
  let u = r.uso?.[m]; if (m === 'agy') u = /^gemini/i.test(modeloDe(path, m)) ? u?.gemini : u?.outros;
  if (!u || (u.semana == null && u.cinco == null)) throw new Error('sem medida');
  // Uma janela que a conta não tem (ex.: plano do ChatGPT só com limite semanal) fica null, não 0%.
  s.usage = { week: u.semana == null ? null : Math.round(u.semana), five: u.cinco == null ? null : Math.round(u.cinco), fiveReset: u.resetCinco ? Math.floor(u.resetCinco / 1000) : null, weekReset: u.resetSemana ? Math.floor(u.resetSemana / 1000) : null, at: Date.now(), motor: m };
  return s.usage;
}
// Reserva de uso (Ajustes › Modelos › Limites por IA) da IA principal: pede o wrap-up uma vez quando passa.
async function checkReserva(path) {
  const s = st(path), m = motorDe(path), lim = app.settings.limites_uso?.[m] || {};
  if (!s.running || s.reservaPedida) return;
  const sem = +lim.semana > 0 && s.usage.week != null && s.usage.week >= +lim.semana, cin = +lim.cinco > 0 && s.usage.five != null && s.usage.five >= +lim.cinco;
  if (!sem && !cin) return;
  s.reservaPedida = Date.now();
  const nome = NOME_MOTOR[m] || m, qual = sem ? `semanal em ${s.usage.week}% (reserva ${lim.semana}%)` : `de 5 h em ${s.usage.five}% (reserva ${lim.cinco}%)`;
  s.items.push({ kind: 'app', text: `Reserva de uso do ${nome} atingida: ${qual}. Pedi o wrap-up.` });
  sendMessage({ path }, `[Papayotron] Reserva de uso do ${nome} atingida: uso ${qual}, definida pelo usuário. Termine só o passo atual, sem começar nada novo e sem lançar agentes nesta conta; atualize o kanban, a Intel e escreva o relatório em lore/sessoes/, e pare.`, { app: true });
}
export const fiveGuard = () => { const v = String(app.settings.five_guard || '90'); return v === 'off' ? null : +v; };
const hhmm = (secs) => secs ? new Date(secs * 1000).toLocaleString('pt-BR', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : '?';
async function savePause(path) { const s = st(path); await writeJson(P(path, 'pausa.json'), s.pause || { pendente: false }); }
// Textos mandados à IA; o usuário troca em Ajustes (aviso_texto e retomada_texto).
export const AVISO_PADRAO = 'O limite de uso de 5 h está em {uso}% e vai travar em breve (reseta {reset}). Faça uma PAUSA SEGURA agora: termine só o passo atual, sem começar nada novo; salve todo arquivo em edição; deixe o projeto num estado que abre e roda; atualize o kanban (o que está em andamento); escreva .papayotron/pausa.md com o que foi feito, onde exatamente parou, o próximo passo e o que já está pronto para testar. Delegações ao Gemini podem seguir. Depois disso pare e responda só "pausado". O Papayotron manda você continuar depois do reset.';
export const RETOMADA_PADRAO = 'O limite de uso resetou (5 h em {uso}%, semana em {semana}%). Continue de onde parou: leia .papayotron/pausa.md e o kanban, confira o estado das delegações ao Gemini se houver, retome o próximo passo e siga a rodada normalmente. Ao retomar, apague o pausa.md.';
const preencher = (texto, v) => '[Papayotron] ' + texto.replace(/\{(uso|semana|reset)\}/g, (_, k) => v[k] ?? '?');
// A IA está trabalhando: no turno principal, ou com agentes em segundo plano dando sinal depois da última resposta.
const trabalhando = (s) => s.running || (s.alive && (s.lastSub || 0) > (s.lastResult || 0) && Date.now() - s.lastSub < 10 * 60e3);
// O aviso sai uma vez por janela de 5 h em cada projeto (guardado, então vale mesmo depois de reabrir o app).
const chaveAviso = (path) => 'aviso5h:' + path;
function jaAvisado(path) {
  const [motor, ate] = (localStorage.getItem(chaveAviso(path)) || '').split('|');
  return motor === motorDe(path) && Date.now() / 1000 < +ate;
}
async function checkFiveHour(path) {
  const s = st(path), g = fiveGuard(), agora = Date.now() / 1000;
  if (g == null || !trabalhando(s) || s.usage.five == null || s.usage.five < g) return;
  if (s.usage.fiveReset && agora >= s.usage.fiveReset) return; // leitura velha, a janela já virou
  if (jaAvisado(path) || (s.pause?.pendente && (!s.pause.resetAt || agora < s.pause.resetAt))) return;
  localStorage.setItem(chaveAviso(path), `${motorDe(path)}|${s.usage.fiveReset || Math.round(agora) + 5 * 3600}`);
  s.pause = { pendente: true, resetAt: s.usage.fiveReset, motivo: `limite de 5 h em ${s.usage.five}%`, desde: Date.now() };
  await savePause(path);
  s.items.push({ kind: 'app', text: `Limite de 5 h em ${s.usage.five}% (aviso em ${g}%). Aviso mandado à IA; ${app.settings.resume_off ? 'retome manualmente' : 'retomo sozinho'} depois do reset (${hhmm(s.usage.fiveReset)}).` });
  touch(path);
  sendMessage({ path }, preencher(app.settings.aviso_texto || AVISO_PADRAO, { uso: s.usage.five, semana: s.usage.week, reset: hhmm(s.usage.fiveReset) }), { app: true });
}
async function limitHit(path, resetAt, kind) {
  const s = st(path);
  if (s.pause?.pendente && s.pause.travou) return;
  s.pause = { ...(s.pause || {}), pendente: true, travou: true, resetAt: resetAt || s.pause?.resetAt || null, motivo: kind === 'seven_day' ? 'limite semanal atingido' : 'limite de 5 h atingido', desde: Date.now() };
  await savePause(path);
  s.items.push({ kind: 'app', text: `O ${s.pause.motivo}. ${app.settings.resume_off ? 'Retome manualmente' : 'Retomo sozinho'} depois do reset (${hhmm(s.pause.resetAt)}). O app precisa ficar aberto para isso.` });
  touch(path);
}
async function tryResume(path, force = false) {
  const s = st(path), pz = s.pause;
  if (!pz?.pendente || s.resuming) return;
  if (!force && ((app.settings.resume_off && !pz.maratona) || (pz.resetAt && Date.now() < pz.resetAt * 1000 + 90e3))) return; // 1,5 min de folga
  if (s.running && !force) return; // ainda terminando a pausa
  s.resuming = true;
  try {
    let five = null, week = null;
    try { await medirUso(path); five = s.usage.five; week = s.usage.week; } catch { }
    const g = fiveGuard() ?? 100;
    if (!force && five != null && (five >= g - 5 || week >= 99)) { // ainda sem folga: tenta de novo daqui a 10 min
      pz.resetAt = Math.max(s.usage.fiveReset || 0, Math.floor(Date.now() / 1000) + 600); await savePause(path); return;
    }
    s.pause = null; await savePause(path);
    s.items.push({ kind: 'app', text: pz.maratona ? 'Fim do horário de pausa da maratona. Retomando o trabalho.' : `Limite resetado (5 h em ${five ?? '?'}%). Retomando o trabalho.` });
    touch(path);
    if (pz.maratona) return await sendMessage({ path }, `[Papayotron] Acabou o horário de pausa da maratona. Continue de onde parou: leia .papayotron/pausa.md e o kanban, retome o próximo passo e siga a rodada normalmente. Ao retomar, apague o pausa.md.`, { app: true });
    await sendMessage({ path }, preencher(app.settings.retomada_texto || RETOMADA_PADRAO, { uso: five, semana: week, reset: hhmm(s.usage.fiveReset) }), { app: true });
  } finally { s.resuming = false; }
}
// Ao abrir o app: projetos que ficaram pausados (o app estava fechado no reset) entram no vigia.
async function scanPaused() {
  const paths = new Set();
  try { for (const p of await call('list_projects', { root: app.settings.current_root }) || []) paths.add(p.path); } catch { }
  for (const p of app.settings.linked || []) paths.add(p);
  for (const path of paths) {
    const pz = await readJson(P(path, 'pausa.json'), null);
    if (pz?.pendente) { const s = await loadState({ path }); s.pause = pz; touch(path); }
  }
}

async function saveChat(path) {
  const s = st(path);
  const items = s.items.filter(i => i.kind !== 'agent').slice(-400).map(({ kind, text, label, paths, who, imgs }) => ({ kind, text, label, paths, who, imgs }));
  await writeJson(P(path, 'chat.json'), items);
}
async function loadState(p) {
  const s = st(p.path); if (s.loaded) return s; s.loaded = true;
  s.items = (await readJson(P(p.path, 'chat.json'), [])).map(i => ({ ...i, final: true, done: true }));
  const sess = await readJson(P(p.path, 'sessao.json'), null); if (sess) { s.sessionId = sess.session_id; s.model = sess.model; s.sessEngine = sess.engine || 'claude'; s.porMotor = sess.por_motor || { [s.sessEngine]: { session_id: sess.session_id, model: sess.model } }; }
  try { s.ctx = +localStorage.getItem('ctx:' + p.path) || 0; } catch { }
  const rd = await readJson(P(p.path, 'rodadas.json'), { atual: null, historico: [] }); s.round = rd.atual; s.rounds = rd;
  // Rodada que já tinha relatório quando o projeto abriu: marca como completa sem festa (ela acabou antes).
  if (s.round && !s.round.completa) verificarRodadaCompleta(p.path, 'abrir').catch(() => { });
  const pz = await readJson(P(p.path, 'pausa.json'), null); if (pz?.pendente) s.pause = pz;
  await loadMaratona(p.path);
  s.alive = await call('claude_running', { project: p.path });
  return s;
}

// ---------------------------------------------------------------- ações
export async function startSession(p, { fresh = false, restart = false } = {}) {
  const s = await loadState(p);
  while (s.starting) await s.starting;
  if (s.alive && !fresh && !restart) return;
  let done; s.starting = new Promise(r => done = r);
  try { await doStart(p, s, fresh); } finally { s.starting = null; done(); }
}
async function doStart(p, s, fresh) {
  const engine = motorDe(p.path);
  if (engine !== 'claude') await carregarListasMotor();
  const model = modeloDe(p.path, engine);
  const effort = localStorage.getItem(kEsforco(p.path, engine)) || '';
  // Trocou de IA: retoma a última conversa daquela IA neste projeto (ou abre uma nova).
  const trocou = (s.sessEngine || 'claude') !== engine;
  if (trocou) { s.sessionId = fresh ? null : s.porMotor?.[engine]?.session_id || null; if (!s.sessionId) fresh = true; }
  try {
    s.gen = await call('claude_start', { project: p.path, model, effort, resume: fresh ? null : s.sessionId, engine });
    s.sessEngine = engine;
    if (fresh || !s.sessionId) { s.ctx = 0; saveCtx(p.path); }
    const nomeModelo = (listasMotor[engine] || MODELS).find(m => m[0] === model)?.[1] || model;
    s.alive = true; s.items.push({ kind: 'sys', text: `${fresh || !s.sessionId ? 'Nova sessão' : 'Sessão retomada'} · ${engine === 'claude' ? '' : NOME_MOTOR[engine] + ' · '}${nomeModelo}${trocou ? (fresh ? ' (IA trocada: conversa nova; a memória do projeto continua em intel/ e no kanban)' : ' (IA trocada: voltei à última conversa dela neste projeto)') : ''}` });
    if (engine !== 'claude' && fresh) s.items.push({ kind: 'app', text: `${NOME_MOTOR[engine]} é a IA principal. O orçamento da rodada e a pausa de 5 h passam a medir o uso da conta dele; a reserva de uso fica em Ajustes › Modelos › Limites por IA.` });
    // O quadro de uso mostrava a conta da IA anterior: mede a da IA atual.
    if ((s.usage?.motor || 'claude') !== engine) medirUso(p.path).then(() => { checkBudget(p.path); touch(p.path); }).catch(() => { });
  } catch (e) { toast(String(e), 'bad'); }
  touch(p.path);
}
export async function sendMessage(p, text, opts = {}) {
  const imgs = opts.images || [];
  // O texto enviado diz onde a imagem ficou salva, para a IA poder reusar (relatório, Intel, kanban).
  const sent = imgs.length ? `${text}\n\n(Imagem anexada pelo usuário no chat, salva em ${imgs.map(x => x.replace(p.path + '\\', '').replace(/\\/g, '/')).join(', ')})` : text;
  const s = await loadState(p);
  // Mensagem sua depois do reset (ou numa pausa da maratona) = você assumiu: cancela a retomada automática.
  // Antes do reset do limite, a retomada continua marcada: dá para conversar enquanto espera.
  if (!opts.app && s.pause?.pendente && (s.pause.maratona || !s.pause.resetAt || Date.now() >= s.pause.resetAt * 1000)) { s.pause = null; savePause(p.path); s.items.push({ kind: 'app', text: 'Retomada automática cancelada (você mandou uma mensagem).' }); }
  if (!s.alive) await startSession(p);
  s.items.push({ kind: 'user', text, imgs: imgs.length ? imgs : undefined, sent: imgs.length ? sent : undefined, queued: s.running });
  const jaTrabalhava = s.items.at(-1)?.queued === true;
  s.running = true;
  let extra = '';
  if (trava.travaVale(motorDe(p.path))) {
    // Sem a foto e o arquivo da etapa a mensagem não vai: a trava não pode falhar aberta.
    try { extra = await trava.antesDeEnviar(p.path, s.round?.n, s.round?.skills, jaTrabalhava); s.trava = await trava.ler(p.path); }
    catch (e) { s.running = false; s.items.push({ kind: 'app', text: 'Trava: não mandei a mensagem, porque não consegui preparar a etapa (' + e + '). Desligue a trava em Ajustes se precisar seguir sem ela.' }); touch(p.path); return; }
  }
  try { await call('claude_send', { project: p.path, text: sent + extra, images: imgs.length ? imgs : null }); } catch (e) { toast(String(e), 'bad'); s.running = false; }
  touch(p.path);
}
/** A IA entregou o relatório da rodada (R<n> em lore/sessoes, escrito depois do início)? Então a rodada está
 *  completa: o orçamento dela para de vigiar (mensagens depois disso são tarefas avulsas, sem wrap-up automático)
 *  e o app espera a próxima rodada. */
// modo: 'resposta' (fim de uma resposta: pode cobrar o rastreio), 'orcamento' (o orçamento acabou: completa mesmo
// com linhas abertas) ou 'abrir' (projeto abrindo: marca em silêncio, sem cobrar).
async function verificarRodadaCompleta(path, modo = 'resposta') {
  const s = st(path);
  // Uma verificação por vez (fim de resposta e orçamento podem chegar juntos e cobrar duas vezes).
  if (s.verificando) return false;
  s.verificando = true;
  try { return await verificarRodadaCompletaAgora(path, modo); } finally { s.verificando = false; }
}
async function verificarRodadaCompletaAgora(path, modo) {
  const s = st(path), r = s.round;
  if (!r) return false;
  if (r.completa) return true;
  if (s.running && modo === 'resposta') return false;
  // Com a trava do ChatGPT ligada, relatório escrito não basta: o ciclo de etapas precisa ter fechado.
  if (modo !== 'orcamento' && trava.travaVale(motorDe(path))) { const t = await trava.ler(path).catch(() => null); if (t && t.ciclo === +r.n && t.status !== 'concluido') return false; }
  let ents = []; try { ents = await call('list_dir', { path: join(path, 'lore', 'sessoes') }) || []; } catch { return false; }
  if (!temRelatorio(ents, r.n, r.inicio ? Date.parse(r.inicio) : 0)) return false;
  const usado = r.base != null && s.usage.week != null && (r.motor || 'claude') === (s.usage.motor || 'claude') ? s.usage.week - r.base : null;
  // Regra de parada (Ajustes › Modelos › Estrutura da rodada): relatório pronto com linhas do rastreio em aberto.
  let abertas = [];
  if (r.estrutura?.parada) {
    const md = await call('read_text', { path: join(path, 'design', nomeRastreio(r.n)) }).catch(() => null);
    if (md != null) abertas = lerRastreio(md).filter((x) => x.aberta).map((x) => x.id);
  }
  if (abertas.length && modo !== 'orcamento') {
    const sobra = usado == null || usado < r.budget - 1, max = +(r.estrutura.cobrancas ?? 2);
    if (modo === 'abrir') return false;
    if (sobra && (r.cobrado || 0) < max) {
      r.cobrado = (r.cobrado || 0) + 1; await saveRound(path);
      s.items.push({ kind: 'app', text: `O relatório da R${r.n} saiu, mas o rastreio tem ${abertas.length} linha(s) em aberto (${abertas.slice(0, 12).join(', ')}). Pedi para terminar (${r.cobrado} de ${max}).` });
      sendMessage({ path }, `[Papayotron] O relatório da R${r.n} saiu, mas design/${nomeRastreio(r.n)} ainda tem ${abertas.length} linha(s) em aberto: ${abertas.join(', ')}.${usado != null ? ` Orçamento usado: ${usado} de ${r.budget} pontos.` : ''} A rodada só termina com toda linha feita, "NÃO AVALIADO: motivo" ou "fora: motivo". Continue as que cabem no orçamento, marque o estado de cada uma e atualize o relatório.`, { app: true });
      return false;
    }
  }
  r.completa = Date.now(); r.usado = usado; if (abertas.length) r.abertas = abertas; await saveRound(path);
  if (modo === 'abrir') { touch(path); return true; }
  s.items.push({ kind: 'feito', n: r.n, text: `${r.modo}${r.intensidade === 'Agressiva' ? ' Agressiva' : ''} · ${r.nivel}${r.perfil ? ' · ★ ' + r.perfil.nome : ''}${usado != null ? ` · usou ${usado} de ${r.budget} pontos` : ''}${abertas.length ? ` · ${abertas.length} linha(s) do rastreio em aberto` : ''}` });
  saveChat(path); touch(path);
  if (app.project?.path === path) confete();
  return true;
}
/** Confere o brief da rodada uma vez, quando ele aparece: avisa a IA (uma vez) das seções que faltam. */
async function checarBrief(path) {
  const s = st(path), r = s.round;
  if (!r?.estrutura?.brief || r.completa || r.briefOk || r.briefAvisado) return;
  const md = await call('read_text', { path: join(path, 'design', nomeBrief(r.n)) }).catch(() => null);
  if (md == null) return;
  const falta = secoesFaltando(md, r.estrutura.secoes || []);
  if (!falta.length) { r.briefOk = Date.now(); await saveRound(path); s.items.push({ kind: 'app', text: `Brief da R${r.n} com todas as ${r.estrutura.secoes.length} seções.` }); touch(path); return; }
  r.briefAvisado = Date.now(); await saveRound(path);
  s.items.push({ kind: 'app', text: `Brief da R${r.n} sem: ${falta.join('; ')}. Avisei a IA.` }); touch(path);
  sendMessage({ path }, `[Papayotron] O brief design/${nomeBrief(r.n)} está sem estas seções da estrutura da rodada: ${falta.join('; ')}. Complete antes de seguir executando (se uma não se aplica, escreva o título e "não se aplica: motivo").`, { app: true });
}
/** Chuva de confete por ~3 s (só visual, some sozinha). */
function confete() {
  const box = h('div.confete'), cores = ['#2dd4bf', '#f59e0b', '#f43f5e', '#a78bfa', '#38bdf8', '#facc15', '#4ade80'];
  for (let i = 0; i < 140; i++) {
    const d = h('i'), x = Math.random() * 100, dur = 2.2 + Math.random() * 1.6, atraso = Math.random() * 0.6;
    Object.assign(d.style, { left: x + 'vw', background: cores[i % cores.length], animationDuration: dur + 's', animationDelay: atraso + 's',
      width: (6 + Math.random() * 6) + 'px', height: (8 + Math.random() * 8) + 'px' });
    d.style.setProperty('--deriva', ((Math.random() - 0.5) * 30) + 'vw'); d.style.setProperty('--giro', (360 + Math.random() * 720) + 'deg');
    box.append(d);
  }
  document.body.append(box); setTimeout(() => box.remove(), 4500);
}
async function checkBudget(path) {
  const s = st(path), r = s.round;
  if (!r || r.wrapSent || r.completa || s.usage.week == null) return;
  if (r.base == null) { r.base = s.usage.week; r.motor = s.usage.motor || 'claude'; await saveRound(path); }
  // A IA principal mudou no meio da rodada: o início foi medido em outra conta, então o orçamento recomeça nesta.
  const um = s.usage.motor || 'claude';
  if ((r.motor || 'claude') !== um) {
    s.items.push({ kind: 'app', text: `Orçamento da rodada R${r.n} agora mede a conta do ${um === 'claude' ? 'Claude' : NOME_MOTOR[um] || um} (a IA principal mudou): começa em ${s.usage.week}%, com ${r.budget} pontos.` });
    r.base = s.usage.week; r.motor = um; r.wrapSent = false; await saveRound(path);
  }
  if (s.usage.week >= r.base + r.budget - 1) {
    // O relatório da rodada já existe (a IA fechou antes do limite): a rodada está completa, sem wrap-up.
    if (await verificarRodadaCompleta(path, 'orcamento')) return;
    if (r.wrapSent) return;
    r.wrapSent = true; await saveRound(path);
    s.items.push({ kind: 'app', text: `Orçamento da rodada atingido (${s.usage.week}% de ${r.base + r.budget}%). Wrap-up pedido.` });
    sendMessage({ path }, `[Papayotron] Orçamento da rodada R${r.n} atingido: uso semanal em ${s.usage.week}% (início ${r.base}%, orçamento ${r.budget}%). Faça o wrap-up agora: termine só o passo atual, sem começar nada novo; atualize o kanban (status e cartões P1/P2/P3 da próxima rodada), a Intel (índice e histórico) e escreva o relatório em lore/sessoes/.`, { app: true });
  }
}
async function saveRound(path) {
  const s = st(path); s.rounds = s.rounds || { historico: [] }; s.rounds.atual = s.round;
  await writeJson(P(path, 'rodadas.json'), s.rounds);
}

// ---------------------------------------------------------------- skills reforçadas na rodada
// Núcleo do Papayotron: aparecem primeiro. As quatro primeiras vêm marcadas na primeira rodada.
const SK_PADRAO = ['game-protocol-papayotron', 'criar-jogo', 'assets-e-cenas-3d', 'gerando-assets-papayotron', 'vfx-a-partir-de-video'];
// Skills que vêm com o app (kit em skills/, instaladas em ~/.claude/skills na primeira abertura).
const SK_NUCLEO = [...SK_PADRAO, 'brief-de-rodada', 'gerando-assets-de-jogo', 'criacao-de-modelos-detalhados', 'blender-para-jogos', 'sprites-2d-de-video', 'animacao-a-partir-de-video',
  'cartoony-rendering', 'devilmaycry-like', 'revisoes-de-estudio', 'desenvolvedor-de-ideias-de-jogo', 'openrouter', 'novelai'];
const SK_GRUPOS = [['nucleo', 'Núcleo do Papayotron'], ['sincronizada', 'Sincronizadas com o Claude'], ['local', 'Pasta de skills do Claude'], ['plugin', 'Plugins']];
let skillCache = null;
// Pacotes de skills (Ajustes › Pacotes de skills): um clique marca ou desmarca o grupo inteiro.
export const pacotes = () => (Array.isArray(app.settings.pacotes) ? app.settings.pacotes : (app.settings.pacotes = []));
export function skillPicker(chosen, { editor = false, mudou } = {}) {
  const box = h('div.skpick'), list = h('div.sklist'), picked = h('div.skchips'), barra = h('div.skchips');
  const nomeNovo = h('input', { placeholder: 'Nome do pacote novo…', style: { flex: '1', minWidth: '0' } });
  function pintarPacotes() {
    if (editor) return;
    clear(barra).append(...(pacotes().length ? [h('span.dim', null, 'Pacotes:'), ...pacotes().map((pk) => {
      const ligado = pk.skills.length && pk.skills.every((n) => chosen.has(n));
      return h('button.skchip', { title: pk.skills.join(', ') || 'Pacote vazio', style: ligado ? { outline: '2px solid currentColor' } : {}, onclick: () => { for (const n of pk.skills) ligado ? chosen.delete(n) : chosen.add(n); paint(); } }, `${ligado ? '✓ ' : '+ '}${pk.nome} (${pk.skills.length})`);
    }), h('button.btn.small.ghost', { onclick: () => { chosen.clear(); paint(); } }, 'Desmarcar todas')] : []));
  }
  const salvarPacote = async () => {
    const nome = nomeNovo.value.trim();
    if (!nome) return toast('Dê um nome ao pacote.', 'bad');
    if (!chosen.size) return toast('Marque as skills antes de salvar o pacote.', 'bad');
    const velho = pacotes().find((x) => x.nome.toLowerCase() === nome.toLowerCase());
    if (velho) velho.skills = [...chosen]; else pacotes().push({ nome, skills: [...chosen] });
    await saveSettings(); nomeNovo.value = ''; pintarPacotes();
    toast(velho ? `Pacote "${velho.nome}" atualizado.` : `Pacote "${nome}" criado.`, 'ok');
  };
  const q = h('input', { placeholder: 'Procurar skill (nome ou descrição)…', style: { width: '100%' }, oninput: () => paint() });
  let all = [];
  const groupOf = (sk) => SK_NUCLEO.includes(sk.name) ? 'nucleo' : sk.source;
  function chips() {
    mudou?.(); pintarPacotes();
    clear(picked).append(...(chosen.size ? [...chosen].map(n => h('button.skchip', { title: 'Desmarcar', onclick: () => { chosen.delete(n); paint(); } }, n, ' ×'))
      : [h('span.dim', null, 'Nenhuma marcada: a IA escolhe sozinha.')]));
  }
  function paint() {
    chips();
    // Cada palavra precisa aparecer no nome ou na descrição ("blender anime" acha blender-anime-style).
    const words = q.value.trim().toLowerCase().split(/[\s-]+/).filter(Boolean);
    const vis = all.filter(sk => { const hay = (sk.name + ' ' + sk.description).toLowerCase(); return words.every(w => hay.includes(w)); });
    clear(list);
    for (const [g, label] of SK_GRUPOS) {
      const items = vis.filter(sk => groupOf(sk) === g);
      if (g === 'nucleo') items.sort((a, b) => SK_NUCLEO.indexOf(a.name) - SK_NUCLEO.indexOf(b.name));
      if (!items.length) continue;
      list.append(h('div.skgroup', null, `${label} · ${items.length}`));
      for (const sk of items) {
        const cb = h('input', { type: 'checkbox', checked: chosen.has(sk.name), onchange: (e) => { e.target.checked ? chosen.add(sk.name) : chosen.delete(sk.name); chips(); } });
        list.append(h('label.skrow', { title: sk.description }, cb, h('b', null, sk.name), h('span.dim', null, sk.description)));
      }
    }
    if (!list.children.length) list.append(h('p.dim', { style: { padding: '8px 12px' } }, all.length ? 'Nada encontrado.' : 'Carregando skills…'));
  }
  box.append(...(editor ? [picked, q, list] : [barra, picked, q, list,
    h('div.row', { style: { gap: '8px', marginTop: '6px' } }, nomeNovo, h('button.btn.small.ghost', { onclick: salvarPacote }, 'Salvar marcadas como pacote'))]));
  paint();
  (skillCache ? Promise.resolve(skillCache) : call('list_skills').then(r => (skillCache = r || [])))
    // No editor de pacote a skill que sumiu do PC fica (dá para tirar no ×); na rodada ela sai.
    .then(r => { all = r; if (!editor) for (const n of [...chosen]) if (!r.some(sk => sk.name === n)) chosen.delete(n); paint(); })
    .catch(e => { clear(list).append(h('p.dim', null, 'Não consegui listar as skills: ' + e)); });
  return box;
}
// Bloco que vai para o prompt de sistema da rodada (e fica em .papayotron/skills-rodada.md).
function skillsBlock(names, n) {
  const all = skillCache || [];
  const rows = names.map(nm => { const sk = all.find(x => x.name === nm); return `- **${nm}**${sk?.description ? ': ' + sk.description.slice(0, 220) : ''}${sk ? `\n  Arquivo: \`${sk.path.replace(/\\/g, '/')}\`` : ''}`; });
  return `## Skills reforçadas pelo usuário (rodada R${n})\n`
    + `O usuário marcou estas skills ao iniciar a rodada. Antes de planejar, abra cada uma: pela ferramenta Skill, se o nome estiver na sua lista de skills (às vezes com prefixo, como \`plugin:nome\`); se não estiver, leia o SKILL.md no caminho indicado. Use as que se aplicam ao trabalho desta rodada e volte a elas quando chegar a etapa de cada uma (modelos, animação, cenário, cutscene etc.). No relatório da sessão, diga quais usou e, das marcadas, qual não se aplicou e por quê. Elas se somam ao game-protocol, não o substituem. Depois de uma compactação ou pausa, releia esta lista em \`.papayotron/skills-rodada.md\`.\n\n`
    + rows.join('\n') + '\n';
}

async function ultimaRodadaDe(p) {
  const s = st(p.path);
  let cartoes = [], relatorios = [];
  try { cartoes = (await loadCards(p)).map(c => c.rodada).filter(Boolean); } catch { }
  try { relatorios = await call('list_dir', { path: join(p.path, 'lore', 'sessoes') }) || []; } catch { }
  return ultimaRodada({ rodadas: [s.round?.n, ...(s.rounds?.historico || []).map(r => r.n)].filter(Boolean), cartoes, relatorios });
}
export async function roundLauncher(p) {
  const s = st(p.path);
  const last = await ultimaRodadaDe(p);
  const o = { modo: 'Polimento', intensidade: 'Normal', nivel: 'Master', budget: 5, obs: '', n: last + 1 };
  // O número é editável: se uma rodada parou no meio (limite de 5 h etc.), o usuário corrige aqui.
  const num = h('input', { type: 'number', min: 1, value: o.n, style: { width: '90px' }, oninput: e => o.n = Math.max(1, Math.round(+e.target.value) || 1) });
  const seg = (opts, key, depois) => { const box = h('div.seg'); const paint = () => clear(box).append(...opts.map(v => h('button' + (o[key] === v ? '.on' : ''), { onclick: () => { o[key] = v; paint(); depois?.(); } }, v))); paint(); return box; };
  // Níveis do protocolo e perfis próprios do modo (o perfil roda com as regras do nível base dele).
  const nivelBox = h('div.seg');
  const paintNivel = () => {
    const pfs = perfisDe(o.modo); if (o.perfil && !pfs.some(p => p.id === o.perfil)) o.perfil = null;
    clear(nivelBox).append(...NIVEIS.map(v => h('button' + (!o.perfil && o.nivel === v ? '.on' : ''), { onclick: () => { o.nivel = v; o.perfil = null; paintNivel(); } }, v)),
      ...pfs.map(p => h('button' + (o.perfil === p.id ? '.on' : ''), { title: `Regras do nível ${p.base}`, onclick: () => { o.perfil = p.id; o.nivel = p.base; paintNivel(); } }, '★ ' + p.nome)));
  };
  paintNivel();
  const budget = h('input', { type: 'number', min: 1, max: 100, value: o.budget, style: { width: '90px' }, oninput: e => o.budget = +e.target.value });
  const obs = h('textarea', { rows: 3, placeholder: 'Foco, pedidos, o que evitar… (opcional)', style: { width: '100%' }, oninput: e => o.obs = e.target.value });
  const now = h('span.muted', null, s.usage.week != null ? `Uso semanal agora: ${s.usage.week}%` : 'Uso semanal: medido ao iniciar');
  // Conversa nova por rodada: o estado do projeto mora nos arquivos (kanban, Intel, relatórios), não na conversa.
  o.limpo = !s.running;
  const limpo = h('input', { type: 'checkbox', checked: o.limpo, disabled: s.running, onchange: e => o.limpo = e.target.checked });
  // Skills: começa com as da última rodada deste projeto (ou o núcleo, na primeira vez).
  const prev = s.round?.skills || [...(s.rounds?.historico || [])].reverse().find(r => r.skills)?.skills;
  const chosen = new Set((prev || SK_PADRAO).map((x) => x === 'game-protocol' ? 'game-protocol-papayotron' : x === 'gerando-assets-de-jogo' ? 'gerando-assets-papayotron' : x));
  modal('Iniciar rodada', h('div', null,
    h('label.row', { style: { gap: '8px', marginBottom: '12px', alignItems: 'flex-start' } }, limpo, h('span', null, h('b', null, 'Começar com conversa limpa (recomendado)'),
      h('span.dim', { style: { display: 'block', fontSize: '12.5px' } }, s.running ? 'A IA está trabalhando agora, então a rodada entra na fila desta conversa.'
        : `A IA relê kanban, Intel e o último relatório em vez de carregar ${s.ctx ? fmtK(s.ctx) + ' tokens de' : 'toda a'} conversa anterior. É o que mantém o custo baixo rodada após rodada.`))),
    field('Número da rodada', h('div.row', null, num, h('span.muted', null, last ? `A última registrada foi R${last}. Se ela parou no meio, repita o número.` : 'Primeira rodada registrada no app. Se o projeto já teve rodadas antes, ponha o número certo.'))),
    field('Modo', seg(['Complexidade', 'Polimento', 'Expansão'], 'modo', () => paintNivel())),
    field('Intensidade', seg(['Normal', 'Agressiva'], 'intensidade')),
    field('Nível ou perfil próprio (★, de Ajustes › Modelos)', nivelBox),
    field('Orçamento (% do uso semanal para esta rodada)', h('div.row', null, budget, now)),
    field('Observações', obs),
    h('div.field', null, h('span', null, 'Skills para a IA reforçar nesta rodada (ela abre cada uma antes de planejar e considera usar)'), skillPicker(chosen)),
    h('p.dim', null, 'O Papayotron mede o uso semanal no início e pede o wrap-up 1 ponto antes de estourar o orçamento. Nada espera por você: o kanban e os seus comentários são lidos no início da rodada.')),
    [{ label: 'Pôr na fila da maratona', run: async () => {
      const m = await loadMaratona(p.path);
      m.fila.push({ modo: o.modo, intensidade: o.intensidade, nivel: o.nivel, perfil: o.perfil || null, perfilNome: o.perfil ? perfilPorId(o.perfil)?.nome : undefined, budget: o.budget, obs: o.obs, skills: [...chosen] });
      await saveMaratona(p.path, m); touch(p.path);
      toast(`Na fila da maratona (${m.fila.length}). Abra "Maratona" para configurar limites e horários e começar.`, 'ok');
    } }, { label: 'Iniciar rodada', primary: true, run: async () => {
      await beginRound(p, { ...o, skills: [...chosen] });
    } }]);
}

/** Começa uma rodada (do botão ou da maratona). cfg: { n?, modo, intensidade, nivel, budget, obs, skills, limpo? } */
export async function beginRound(p, cfg) {
  const s = await loadState(p);
  const n = cfg.n || (await ultimaRodadaDe(p)) + 1, limpo = cfg.limpo ?? !s.running;
  s.rounds = s.rounds || { historico: [] };
  if (s.round && +s.round.n !== n) s.rounds.historico.push(s.round);
  s.rounds.historico = s.rounds.historico.filter(r => +r.n < n); // refazer a R5 apaga a R5 incompleta e o que veio depois
  let base = null;
  s.reservaPedida = null;
  try { await medirUso(p.path); base = s.usage.week; } catch { }
  const skills = cfg.skills || [];
  const nome = cfg.intensidade === 'Agressiva' ? `${cfg.modo} Agressiva` : cfg.modo;
  // Perfil próprio: roda com as regras do nível base; se foi apagado (maratona antiga), cai no nível.
  let pf = cfg.perfil ? perfilPorId(cfg.perfil) : null;
  if (cfg.perfil && !pf) s.items.push({ kind: 'app', text: `O perfil "${cfg.perfilNome || cfg.perfil}" não existe mais em Ajustes › Modelos: esta rodada usa o nível ${cfg.nivel} normal.` });
  if (pf) cfg = { ...cfg, nivel: pf.base };
  const rotulo = pf ? `${cfg.nivel} · ★ ${pf.nome}` : cfg.nivel;
  // Foto do projeto antes de a rodada mexer em qualquer coisa (aba Histórico).
  await autoSnap(p.path, `Início da R${n} · ${nome} ${rotulo}`);
  s.round = { n, modo: cfg.modo, intensidade: cfg.intensidade, nivel: cfg.nivel, perfil: pf ? { id: pf.id, nome: pf.nome } : null, budget: cfg.budget, base, motor: s.usage.motor || 'claude', wrapSent: false, inicio: new Date().toISOString(), skills, maratona: !!cfg.maratona };
  // Grava antes de abrir a sessão: o claude_start põe este arquivo no prompt de sistema.
  if (!skillCache && skills.length) { try { skillCache = await call('list_skills'); } catch { } }
  await call('write_text', { path: P(p.path, 'skills-rodada.md'), content: skills.length ? skillsBlock(skills, n) : '' });
  // Ajustes › Modelos: quem faz cada papel neste modo (também vai para o prompt de sistema).
  const mr = modelosRodada(cfg.modo, cfg.nivel, motorDe(p.path), pf?.id || null);
  // Estrutura da rodada (brief, rastreio, parada): vai junto com os modelos no prompt de sistema.
  const est = estruturaVale(cfg.nivel, pf) ? estruturaCfg() : null;
  s.round.estrutura = est ? { brief: est.brief, rastreio: est.rastreio, parada: est.parada, cobrancas: est.cobrancas, secoes: est.secoesLista } : null;
  if (est?.rastreio) {
    const arq = join(p.path, 'design', nomeRastreio(n));
    if (await call('read_text', { path: arq }).catch(() => null) == null) {
      let cartoes = []; try { cartoes = await loadCards(p); } catch { }
      // Feedback novo: arquivos de intel/ com "feedback" no caminho, mudados desde o início da rodada anterior.
      const ant = [...(s.rounds?.historico || [])].reverse().find((x) => x.inicio)?.inicio;
      const desde = ant ? Date.parse(ant) : 0;
      let fb = []; try { fb = (await call('list_dir', { path: join(p.path, 'intel'), recursive: true }) || []).filter((e) => !e.is_dir && /\.md$/i.test(e.name) && /feedback/i.test(e.path)); } catch { }
      fb.sort((a, b) => (b.modified || 0) - (a.modified || 0));
      const novos = desde ? fb.filter((e) => (e.modified || 0) * 1000 >= desde - 60e3) : fb.slice(0, 1);
      await call('write_text', { path: arq, content: montarRastreio({ n, cartoes, feedbacks: novos.map((e) => e.path.slice(p.path.length + 1).replace(/\\/g, '/')), obs: cfg.obs }) });
    }
  }
  const docEst = est ? docEstrutura(n, pf) : '';
  await call('write_text', { path: P(p.path, 'estrutura-rodada.md'), content: docEst });
  await call('write_text', { path: P(p.path, 'modelos-rodada.md'), content: [mr.doc, docEst].filter(Boolean).join('\n') });
  // Orquestrador Claude: a sessão da rodada abre nesse modelo. A escolha do usuário fica guardada e volta
  // quando uma rodada seguinte não define orquestrador.
  const kEng = 'engine:' + p.path, foto = () => [motorDe(p.path), localStorage.getItem(kModelo(p.path)), localStorage.getItem(kEsforco(p.path))].join('|');
  const antes = foto();
  if (mr.orq) {
    if (localStorage.getItem('orq-guardado:' + p.path) == null) localStorage.setItem('orq-guardado:' + p.path, JSON.stringify([localStorage.getItem(kModelo(p.path)), localStorage.getItem(kEsforco(p.path)), localStorage.getItem(kEng)]));
    localStorage.setItem(kEng, mr.orq.cli);
    localStorage.setItem(kModelo(p.path, mr.orq.cli), mr.orq.modelo);
    if (mr.orq.esforco) localStorage.setItem(kEsforco(p.path, mr.orq.cli), mr.orq.esforco);
  } else if (localStorage.getItem('orq-guardado:' + p.path) != null) {
    const [m0, e0, g0] = JSON.parse(localStorage.getItem('orq-guardado:' + p.path));
    g0 == null ? localStorage.removeItem(kEng) : localStorage.setItem(kEng, g0);
    m0 == null ? localStorage.removeItem(kModelo(p.path)) : localStorage.setItem(kModelo(p.path), m0);
    e0 == null ? localStorage.removeItem(kEsforco(p.path)) : localStorage.setItem(kEsforco(p.path), e0);
    localStorage.removeItem('orq-guardado:' + p.path);
  }
  const mudouModelo = antes !== foto();
  await saveRound(p.path);
  if (limpo && !s.running) { s.sessionId = null; await startSession(p, { fresh: true }); }
  // Conversa mantida e parada: reabre (mesma conversa) para pegar o modelo e o prompt de sistema desta rodada.
  else if (!s.running && s.alive && (mudouModelo || mr.doc)) await startSession(p, { restart: true });
  sendMessage(p, `Nova rodada R${n}. ${nome}: ${cfg.nivel}${pf ? ` (perfil próprio "${pf.nome}": a equipe e a divisão do trabalho estão em .papayotron/modelos-rodada.md; as regras são as do ${cfg.nivel})` : ''}.\nO número R${n} foi definido pelo usuário: use exatamente ele no relatório, no histórico da Intel e nos cartões, mesmo que os arquivos indiquem outro (se a rodada anterior parou no meio, esta a substitui).\n${limpo && !s.running ? 'Conversa nova: leia a skill game-protocol-papayotron (o game-protocol com a versão do app) antes de planejar.' : 'Siga o game-protocol-papayotron (se ainda não leu nesta conversa, leia antes de planejar).'} Abra a resposta com a linha \`Rodada R${n} · níveis C/P/E · skills: …\`.${mr.doc ? ' Os modelos de cada papel nesta rodada estão em .papayotron/modelos-rodada.md: siga-os.' : ''}${est ? ` Estrutura desta rodada (brief, rastreio e parada) em .papayotron/estrutura-rodada.md: ${est.brief ? `escreva design/${nomeBrief(n)} antes de executar` : 'siga-a'}${est.rastreio ? ` e mantenha design/${nomeRastreio(n)} atualizado` : ''}.` : ''} Orçamento: ${cfg.budget}% do uso semanal${base != null ? ` (início ${base}%)` : ''}; planeje por ele e não pergunte o orçamento. O Papayotron avisa quando for hora do wrap-up.\nComece lendo intel/indice.md, o relatório mais recente em lore/sessoes/ e o kanban: cartões do usuário primeiro, recusados nunca. Marque os cartões desta rodada com rodada: ${n}. Prints de acompanhamento: mostre no chat com ![](caminho), com 1 a 3 linhas do que funciona e do que preocupa (o app guarda na galeria R${String(n).padStart(2, '0')}).${cfg.maratona ? '\nEsta rodada faz parte de uma maratona: ao terminar, escreva o relatório em lore/sessoes/ e pare; o Papayotron começa a próxima.' : ''}${skills.length ? `\nSkills que eu marquei para esta rodada: ${skills.join(', ')}. Abra cada uma antes de planejar e use as que se aplicam (lista com descrições e caminhos em .papayotron/skills-rodada.md).` : ''}${cfg.obs ? '\nObservações do usuário: ' + cfg.obs : ''}`, { app: !!cfg.maratona });
}

// ---------------------------------------------------------------- maratona: várias rodadas seguidas
// Estado em .papayotron/maratona.json: { ativa, fila:[cfg], feitas:[{n, fim}], pausas:[{de,ate}], limite, intervalo }
const MAR_PADRAO = { ativa: false, fila: [], feitas: [], pausas: [], limite: 90, intervalo: 2 };
async function loadMaratona(path) { const s = st(path); if (!s.mar) s.mar = { ...MAR_PADRAO, ...(await readJson(P(path, 'maratona.json'), {})) }; return s.mar; }
async function saveMaratona(path, m) { st(path).mar = m; await writeJson(P(path, 'maratona.json'), m); }
const mDate = (secs) => new Date(secs * 1000);
/** Verifica a maratona deste projeto: pausa por horário no meio da rodada e começa a próxima quando a atual termina. */
async function maratonaTick(path) {
  const s = st(path), m = s.mar;
  if (!m?.ativa || s.marBusy) return;
  s.marBusy = true;
  try {
    const agora = new Date();
    // Horário de pausa no meio de uma rodada: pausa segura, com retomada no fim da janela.
    if (s.running && dentroDaPausa(agora, m.pausas) && !s.pause?.pendente) {
      const fim = fimDaPausa(agora, m.pausas);
      s.pause = { pendente: true, resetAt: Math.floor(fim.getTime() / 1000), motivo: 'horário de pausa da maratona', desde: Date.now(), maratona: true };
      await savePause(path);
      s.items.push({ kind: 'app', text: `Maratona: horário de pausa até ${fim.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}. Pausa segura pedida; retomo sozinho depois.` });
      touch(path);
      sendMessage({ path }, `[Papayotron] Começou um horário de pausa da maratona (até ${fim.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}). Faça uma PAUSA SEGURA agora: termine só o passo atual, salve tudo, deixe o projeto abrindo e rodando, atualize o kanban e escreva .papayotron/pausa.md (feito, onde parou, próximo passo). Depois responda só "pausado".`, { app: true });
      return;
    }
    let ents = [];
    if (s.round) { try { ents = await call('list_dir', { path: join(path, 'lore', 'sessoes') }) || []; } catch { } }
    const inicioR = s.round?.inicio ? Date.parse(s.round.inicio) : 0;
    const terminou = rodadaTerminou({ temRodada: !!s.round, trabalhando: s.running, pausaPendente: !!s.pause?.pendente,
      relatorio: s.round ? (s.round.estrutura?.parada ? !!s.round.completa : temRelatorio(ents, s.round.n, inicioR)) : false, wrapPedido: !!s.round?.wrapSent,
      paradaMs: Date.now() - (s.lastResult || Date.now()), rodadaAntiga: !!s.round && !s.round.maratona && inicioR < (m.inicio || 0) });
    if (!terminou) { s.marEspera = s.running ? 'rodada em andamento' : s.pause?.pendente ? 'pausa' : `esperando o relatório da R${s.round?.n} em lore/sessoes`; return; }
    if (s.round && !m.feitas.some(f => f.n === s.round.n)) { m.feitas.push({ n: s.round.n, fim: Date.now() }); await saveMaratona(path, m); }
    // intervalo entre rodadas
    const ultima = m.feitas.at(-1)?.fim || 0;
    if (Date.now() - ultima < (+m.intervalo || 0) * 60e3) return;
    const antes = podeComecar({ ativa: m.ativa, fila: m.fila, uso: null, limite: null, agora, pausas: m.pausas });
    if (!antes.ok && !antes.fim) { s.marEspera = antes.motivo; return; }
    let uso = null; try { await medirUso(path); uso = s.usage.week; } catch { }
    const pode = podeComecar({ ativa: m.ativa, fila: m.fila, uso, limite: +m.limite || null, agora, pausas: m.pausas });
    if (!pode.ok) {
      if (pode.fim) { m.ativa = false; await saveMaratona(path, m); s.items.push({ kind: 'app', text: `Maratona encerrada: ${pode.motivo}. ${m.feitas.length} rodada(s) feitas.` }); touch(path); }
      return;
    }
    const cfg = m.fila.shift(); await saveMaratona(path, m);
    s.items.push({ kind: 'app', text: `Maratona: começando a próxima rodada (${cfg.modo} ${cfg.perfilNome ? '★ ' + cfg.perfilNome : cfg.nivel}, ${cfg.budget}%). Restam ${m.fila.length} na fila.` }); touch(path);
    await beginRound({ path }, { ...cfg, limpo: true, maratona: true });
  } finally { s.marBusy = false; }
}
export function maratonaDialog(p) {
  const s = st(p.path);
  loadMaratona(p.path).then((m0) => {
    const m = JSON.parse(JSON.stringify(m0));
    const fila = h('div'), pausas = h('div');
    const paintFila = () => clear(fila).append(...(m.fila.length ? m.fila.map((c, i) => h('div.row.marrow', null, h('b', null, `${i + 1}.`), `${c.modo}${c.intensidade === 'Agressiva' ? ' Agressiva' : ''} · ${c.perfilNome ? '★ ' + c.perfilNome : c.nivel} · ${c.budget}%`, c.skills?.length ? h('span.dim', null, ` · ${c.skills.length} skills`) : null, h('div.grow'),
      i > 0 ? h('button.btn.small.ghost', { title: 'Subir', onclick: () => { [m.fila[i - 1], m.fila[i]] = [m.fila[i], m.fila[i - 1]]; paintFila(); } }, '↑') : null,
      h('button.btn.small.ghost', { title: 'Duplicar', onclick: () => { m.fila.splice(i + 1, 0, JSON.parse(JSON.stringify(c))); paintFila(); } }, '+1'),
      h('button.btn.small.ghost', { title: 'Tirar da fila', onclick: () => { m.fila.splice(i, 1); paintFila(); } }, '✕'))) : [h('p.dim', null, 'Fila vazia. Use "Nova rodada" → "Pôr na fila da maratona" para montar as rodadas.')]));
    const paintPausas = () => clear(pausas).append(...m.pausas.map((pz, i) => h('div.row.marrow', null, 'Pausar das',
      h('input', { type: 'time', value: pz.de, onchange: (e) => { pz.de = e.target.value; } }), 'às', h('input', { type: 'time', value: pz.ate, onchange: (e) => { pz.ate = e.target.value; } }),
      h('button.btn.small.ghost', { onclick: () => { m.pausas.splice(i, 1); paintPausas(); } }, '✕'))),
      h('button.btn.small', { onclick: () => { m.pausas.push({ de: '08:00', ate: '18:00' }); paintPausas(); } }, icon('plus', 12), 'Horário de pausa'));
    paintFila(); paintPausas();
    const lim = h('input', { type: 'number', min: 1, max: 100, value: m.limite, style: { width: '80px' }, onchange: (e) => { m.limite = +e.target.value || 90; } });
    const inter = h('input', { type: 'number', min: 0, max: 600, value: m.intervalo, style: { width: '80px' }, onchange: (e) => { m.intervalo = Math.max(0, +e.target.value || 0); } });
    modal('Maratona', h('div', null,
      h('p', null, 'Roda as rodadas da fila uma depois da outra, cada uma numa conversa limpa. Entre elas espera o intervalo; nos horários de pausa a rodada em andamento faz a pausa segura e continua sozinha depois. O limite de 5 h e o orçamento de cada rodada continuam valendo.'),
      h('div.field', null, h('span', null, `Fila (${m.fila.length})`), fila),
      h('div.field', null, h('span', null, 'Horários de pausa (ex.: quando você usa o PC durante o dia)'), pausas),
      h('div.row', { style: { gap: '18px', flexWrap: 'wrap' } },
        h('label.field', null, h('span', null, 'Parar quando o uso semanal passar de (%)'), lim),
        h('label.field', null, h('span', null, 'Intervalo entre rodadas (min)'), inter)),
      h('p.dim', { style: { fontSize: '12.5px' } }, `Mensagens suas durante a maratona entram na rodada atual e não mexem na fila. ${m.feitas.length ? `Já feitas: ${m.feitas.map(f => 'R' + f.n).join(', ')}.` : ''} ${m.ativa ? 'A maratona está ATIVA.' : ''}`)),
      [m.ativa ? { label: 'Parar maratona', run: async () => { m.ativa = false; await saveMaratona(p.path, m); s.items.push({ kind: 'app', text: 'Maratona parada por você. A rodada em andamento continua até o fim.' }); touch(p.path); } } : null,
        { label: 'Salvar', run: async () => { await saveMaratona(p.path, m); touch(p.path); } },
        m.ativa ? null : { label: 'Salvar e começar', primary: true, run: async () => {
          if (!m.fila.length) { toast('A fila está vazia.', 'bad'); return false; }
          m.ativa = true; m.feitas = []; m.inicio = Date.now(); await saveMaratona(p.path, m);
          s.items.push({ kind: 'app', text: `Maratona começou: ${m.fila.length} rodada(s) na fila, limite semanal ${m.limite}%.` }); touch(p.path);
          maratonaTick(p.path);
        } }].filter(Boolean));
  });
}

// ---------------------------------------------------------------- tela
export async function chatView(p) {
  const s = await loadState(p);
  const root = h('div.chat');
  const log = h('div.log'), side = h('div.sidepanel');
  const ta = h('textarea', { placeholder: 'Mensagem… (Enter envia, Shift+Enter quebra linha). Pode mandar enquanto ela trabalha: entra na fila.' });
  // Imagens para mandar junto: Ctrl+V na caixa de texto, arrastar para o chat ou o botão Imagem.
  const pending = [], att = h('div.attach');
  const paintAtt = () => clear(att).append(...pending.map((f, i) => h('div.attthumb', null, h('img', { src: f.url }),
    h('button', { title: 'Remover', onclick: () => { URL.revokeObjectURL(f.url); pending.splice(i, 1); paintAtt(); } }, '×'))));
  const addFiles = (files) => { for (const f of files) if (f.type?.startsWith('image/')) pending.push({ file: f, url: URL.createObjectURL(f) }); paintAtt(); ta.focus(); };
  const picker = h('input', { type: 'file', accept: 'image/*', multiple: true, style: { display: 'none' }, onchange: (e) => { addFiles([...e.target.files]); e.target.value = ''; } });
  ta.addEventListener('paste', (e) => { const fs = [...(e.clipboardData?.files || [])].filter(f => f.type.startsWith('image/')); if (fs.length) { e.preventDefault(); addFiles(fs); } });
  const send = async () => {
    const t = ta.value.trim(); if (!t && !pending.length) return;
    const files = pending.splice(0); paintAtt(); ta.value = '';
    let imgs = [];
    if (files.length) { try { imgs = await saveAttachments(p.path, files.map(f => f.file)); } catch (e) { toast('Não consegui preparar a imagem: ' + e, 'bad'); return; } }
    files.forEach(f => URL.revokeObjectURL(f.url));
    sendMessage(p, t || 'Veja esta imagem.', { images: imgs });
  };
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });

  const eng = motorDe(p.path);
  const reabrir = () => { if (s.alive && !s.running) startSession(p, { restart: true }); else if (s.running) toast('Vale a partir da próxima sessão (a IA está trabalhando agora). Interrompa e mande uma mensagem para trocar já.'); };
  const motor = select(MOTORES, eng, v => { localStorage.setItem('engine:' + p.path, v); paintBar(); carregarListasMotor().then(paintBar); reabrir(); });
  motor.title = 'IA principal: quem conversa com você neste chat e chama os agentes';
  const modelSlot = h('span.row', { style: { gap: '6px' } });
  const paintBar = () => {
    const m = motorDe(p.path), lista = listasMotor[m]?.length ? listasMotor[m] : [[modeloDe(p.path, m), modeloDe(p.path, m)]];
    let atual = modeloDe(p.path, m); if (!lista.some(x => x[0] === atual)) lista.unshift([atual, atual]);
    const model = select(lista, atual, v => { localStorage.setItem(kModelo(p.path, m), v); if (m === 'codex') localStorage.removeItem(kEsforco(p.path, m)); paintBar(); reabrir(); });
    const effort = select(esforcosDe(m, atual), localStorage.getItem(kEsforco(p.path, m)) || '', v => { localStorage.setItem(kEsforco(p.path, m), v); reabrir(); });
    clear(modelSlot).append(model, effort);
  };
  paintBar();
  if (eng !== 'claude') carregarListasMotor().then(paintBar);
  const status = h('span.pill');
  const bar = h('div.chatbar', null, motor, modelSlot, status, h('div.grow'),
    h('button.btn.small', { title: 'Interrompe o passo atual (como Esc no Claude Code)', onclick: () => call('claude_interrupt', { project: p.path }).catch(e => toast(String(e), 'bad')) }, icon('stop', 14), 'Interromper'),
    h('button.btn.small', { onclick: () => { if (confirm('Começar uma conversa nova? A atual fica salva no histórico da IA.')) { s.sessionId = null; if (s.porMotor) delete s.porMotor[motorDe(p.path)]; startSession(p, { fresh: true }); } } }, 'Nova conversa'),
    h('button.btn.small' + (s.mar?.ativa ? '.on' : ''), { title: 'Várias rodadas seguidas, com limite de uso e horários de pausa', onclick: () => maratonaDialog(p) }, icon('repeat', 14), s.mar?.ativa ? `Maratona · ${s.mar.fila.length} na fila` : 'Maratona'),
    h('button.btn.small.primary', { onclick: () => roundLauncher(p) }, icon('round', 14), 'Nova rodada'));

  const mdCache = new WeakMap();
  const renderLog = () => {
    const atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 80;
    clear(log);
    if (!s.items.length) log.append(h('div.empty', null, h('h3', null, 'Converse com o projeto'), h('p', null, 'Peça o que quiser, ou clique em Nova rodada para escolher modo, nível e orçamento. As skills, MCPs e o login são os mesmos do seu Claude Code.')));
    for (const it of s.items) {
      if (it.kind === 'user') log.append(h('div.msg.user', null, it.text, it.imgs?.length ? h('div.userimgs', null, it.imgs.map(thumb)) : null, it.queued ? h('span.q', null, 'na fila: entra quando ela terminar o raciocínio atual') : null));
      else if (it.kind === 'ai') {
        let html = it.final ? mdCache.get(it) : null;
        if (!html) { html = marked.parse(it.text || ''); if (it.final) mdCache.set(it, html); }
        const div = h('div.msg.ai', { html });
        // ![legenda](caminho local): a janela não carrega caminho do disco direto, então converte.
        const seen = new Set();
        for (const img of div.querySelectorAll('img')) {
          const src = img.getAttribute('src') || '';
          if (!/^(https?:|data:)/.test(src)) {
            let path = src; try { path = decodeURI(src); } catch { }
            path = resolve(p.path, path.replace(/^file:\/+/, ''));
            img.src = fileUrl(path); img.dataset.path = path; seen.add(path.toLowerCase());
          }
          img.classList.add('chatimg'); img.onclick = () => viewImage(img.dataset.path || img.src);
        }
        // Caminhos de imagem citados no texto (`prints/x.png` ou link) viram miniaturas embaixo.
        if (it.final) {
          const cited = [...div.querySelectorAll('code, a[href]')].map(x => x.tagName === 'A' ? x.getAttribute('href') : x.textContent).map(x => (x || '').trim())
            .filter(x => IMG_RE.test(x) && !/^(https?:|data:)/.test(x) && !/[*?<>|]/.test(x)).map(x => resolve(p.path, x));
          const extra = [...new Set(cited)].filter(x => !seen.has(x.toLowerCase())).slice(0, 12);
          if (extra.length) div.append(h('div.imgstrip', null, extra.map(thumb)));
        }
        log.append(div);
      } else if (it.kind === 'img') log.append(h('div.imgstrip.tool', null, it.who ? h('span.dim', null, it.who) : null, it.paths.map(thumb))); else if (it.kind === 'tool') log.append(h('div.toolchip' + (it.done ? '.done' : ''), { title: it.label }, '› ' + it.label));
      else if (it.kind === 'agent') { const a = s.agents.get(it.id); if (a) log.append(h('div.toolchip', null, `◆ agente ${a.type}: ${a.desc}`)); }
      else if (it.kind === 'sys') log.append(h('div.msg.sys', null, it.text));
      else if (it.kind === 'feito') log.append(h('div.rodfeita', null, h('b', null, `🎉 RODADA R${it.n} COMPLETADA`), h('span', null, it.text), h('span.dim', null, 'O orçamento desta rodada parou de contar. Pode pedir tarefas avulsas à vontade; a próxima rodada começa em "Nova rodada".')));
      else if (it.kind === 'app') log.append(h('div.msg.app', null, it.text));
    }
    if (atBottom) log.scrollTop = log.scrollHeight;
  };
  const renderSide = () => {
    clear(side);
    if (s.trava && trava.travaVale(motorDe(p.path))) side.append(trava.painelTrava(s.trava, { project: p.path, repintar: () => touch(p.path), mandar: (t) => sendMessage(p, t, { app: true }), avisar: (t) => { s.items.push({ kind: 'app', text: t }); touch(p.path); } }));
    // progresso pela rodada do kanban
    const r = s.round;
    const cards = s.cards.filter(c => r && String(c.rodada) === String(r.n) && c.status !== 'recusado');
    const done = cards.filter(c => c.status === 'feito').length;
    const pct = cards.length ? Math.round(done / cards.length * 100) : 0;
    side.append(h('div', null, h('h4', null, r ? `Rodada R${r.n} · ${r.modo}${r.intensidade === 'Agressiva' ? ' Agressiva' : ''} · ${r.nivel}${r.perfil ? ' · ★ ' + r.perfil.nome : ''}` : 'Sem rodada ativa'),
      r?.completa ? h('div.rodok', null, '✓ Completa · aguardando a próxima rodada') : null,
      r ? h('div', null, h('div.big', null, `${pct}%`), h('div.meter', null, h('i', { style: { width: pct + '%' } })), h('div.dim', { style: { marginTop: '5px', fontSize: '12px' } }, `${done} de ${cards.length} cartões feitos · ${cards.filter(c => c.status === 'andamento').length} em andamento`))
        : h('p.dim', null, 'Clique em Nova rodada.')));
    // maratona
    const mar = s.mar;
    if (mar?.ativa || mar?.fila?.length) side.append(h('div', null, h('h4', null, mar.ativa ? 'Maratona ativa' : 'Maratona (parada)'),
      h('div.dim', { style: { fontSize: '12.5px', lineHeight: 1.5 } },
        `${mar.feitas?.length || 0} feita(s) · ${mar.fila.length} na fila · para em ${mar.limite}% do uso semanal`,
        mar.ativa && s.marEspera ? h('br') : null, mar.ativa && s.marEspera ? 'Agora: ' + s.marEspera : null,
        mar.pausas?.length ? h('br') : null, mar.pausas?.length ? 'Pausa: ' + mar.pausas.map(z => `${z.de}–${z.ate}`).join(', ') + (dentroDaPausa(new Date(), mar.pausas) ? ' (agora)' : '') : null),
      h('button.btn.small', { style: { marginTop: '6px' }, onclick: () => maratonaDialog(p) }, 'Abrir maratona')));
    // orçamento
    const u = s.usage.week;
    if (r || u != null) {
      const mesma = r && (r.motor || 'claude') === (s.usage.motor || 'claude'); // base medida na mesma conta
      const lim = mesma && r.base != null && !r.completa ? r.base + r.budget : null;
      const used = r?.completa ? (r.usado ?? null) : mesma && r.base != null && u != null ? u - r.base : null; // completa: congela no fim
      side.append(h('div', null, h('h4', null, 'Uso semanal' + (s.usage.motor && s.usage.motor !== 'claude' ? ' · ' + (NOME_MOTOR[s.usage.motor] || s.usage.motor) : '')),
        h('div.row', null, h('span.big', null, u != null ? u + '%' : '—'), lim ? h('span.muted', null, `limite da rodada ${lim}%`) : null),
        h('div.meter', null, h('i', { style: { width: (u || 0) + '%', background: lim && u >= lim - 1 ? 'var(--warn)' : '' } }), lim ? h('b', { style: { left: lim + '%' } }) : null),
        h('div.dim', { style: { marginTop: '5px', fontSize: '12px' } }, used != null ? `Rodada usou ${used} de ${r.budget} pontos${r.completa ? ' · completa (o uso depois não conta)' : r.wrapSent ? ' · wrap-up pedido' : ''}` : (s.usage.weekReset ? `reseta ${hhmm(s.usage.weekReset)}` : ''))));
    }
    // limite de 5 h: barra, horário do reset, ponto da pausa segura e estado da pausa
    const f5 = s.usage.five, g5 = fiveGuard();
    if (f5 != null || s.pause) {
      const box5 = h('div', null, h('h4', null, 'Limite de 5 h' + (s.usage.motor && s.usage.motor !== 'claude' ? ' · ' + (NOME_MOTOR[s.usage.motor] || s.usage.motor) : '')),
        h('div.row', null, h('span.big', null, f5 != null ? f5 + '%' : '—'), h('span.muted', null, s.usage.fiveReset ? `reseta ${hhmm(s.usage.fiveReset)}` : '')),
        h('div.meter', null, h('i', { style: { width: (f5 || 0) + '%', background: g5 && f5 >= g5 - 5 ? 'var(--warn)' : '' } }), g5 ? h('b', { style: { left: g5 + '%' } }) : null),
        h('div.dim', { style: { marginTop: '5px', fontSize: '12px' } }, g5 ? `Pausa segura em ${g5}%; ${app.settings.resume_off ? 'retomada manual' : 'retoma sozinho depois do reset'}.` : 'Vigia do limite de 5 h desligado (Ajustes).'));
      if (s.pause?.pendente) box5.append(
        h('div', { style: { marginTop: '8px', padding: '8px', borderRadius: '8px', background: 'var(--bg2)', fontSize: '12.5px' } },
          h('b', null, 'Pausado: '), `${s.pause.motivo}. `,
          app.settings.resume_off ? 'Retomada manual.' : `Retoma sozinho ${s.pause.resetAt ? 'depois de ' + hhmm(s.pause.resetAt) : 'quando o limite liberar'} (o app precisa estar aberto).`,
          h('div.row', { style: { marginTop: '6px' } },
            h('button.btn.small', { onclick: () => tryResume(p.path, true) }, 'Retomar agora'),
            h('button.btn.small.ghost', { onclick: async () => { s.pause = null; await savePause(p.path); renderSide(); } }, 'Cancelar retomada'))));
      side.append(box5);
    }
    // contexto: quanto cada passo da IA relê
    if (s.ctx) {
      // O CLI condensa ~33 mil antes da janela (reserva da resposta): 200 mil → 167 mil (medido).
      const auto = (app.settings.compact_window || '').toLowerCase() === 'auto';
      // Codex/Antigravity mandam a janela e o ponto de condensação deles (papayotron_ctx).
      const ci = s.ctxInfo && s.ctxInfo.engine === motorDe(p.path) ? s.ctxInfo : null;
      const nomeIA = ci ? (NOME_MOTOR[ci.engine] || ci.engine) : 'Claude';
      const win = ci ? (ci.condensaEm || ci.janela || compactWindow()) : auto ? compactWindow() : compactWindow() - 33e3, pc = Math.min(100, Math.round(s.ctx / win * 100));
      const onde = ci
        ? (ci.condensaEm ? `condensa sozinho em ~${fmtK(ci.condensaEm)}` : `condensa no ponto automático do ${nomeIA}${ci.janela ? ` (janela de ${fmtK(ci.janela)})` : ''}`)
        : auto ? 'condensa no ponto automático do Claude' : `condensa sozinho em ~${fmtK(win)}`;
      side.append(h('div', null, h('h4', null, 'Contexto da conversa'),
        h('div.row', null, h('span.big', null, fmtK(s.ctx)), h('span.muted', null, onde)),
        h('div.meter', null, h('i', { style: { width: pc + '%', background: pc >= 75 ? 'var(--warn)' : '' } })),
        h('div.row', { style: { marginTop: '6px' } },
          h('button.btn.small', { title: `Resume a conversa com o /compact do ${ci ? nomeIA : 'Claude Code'}. Se ela estiver trabalhando, entra na fila.`, onclick: () => sendMessage(p, '/compact', { app: true }) }, 'Condensar agora'),
          h('span.dim', { style: { fontSize: '12px' } }, 'Cada passo relê isso tudo.'))));
    }
    // agentes
    const ags =[...s.agents.values()].sort((a, b) => (a.status === 'run' ? 0 : 1) - (b.status === 'run' ? 0 : 1) || b.start - a.start);
    const box = h('div', null, h('h4', null, `Agentes (${ags.filter(a => a.status === 'run').length} trabalhando)`));
    if (!ags.length) box.append(h('p.dim', null, s.running ? 'Orquestrador trabalhando sozinho.' : 'Nenhum agente criado nesta sessão.'));
    for (const a of ags.slice(0, 30)) {
      const secs = Math.round(((a.end || Date.now()) - a.start) / 1000);
      box.append(h('div.agent' + (a.status !== 'run' ? '.done' : ''), null,
        h('div.t', null, h('span.dot'), a.desc),
        h('div.s', null, `${a.type}${a.model ? ' · ' + a.model : ''} · ${a.steps} passos · ${secs >= 60 ? Math.round(secs / 60) + ' min' : secs + ' s'}`),
        a.last ? h('div.s', { title: a.last }, a.last) : null));
    }
    side.append(box);
    // Gemini (Antigravity): tarefas delegadas em paralelo
    const g = s.gemini;
    if (g && (g.ativos.length || g.recentes.length || app.settings.gemini_enabled)) {
      const gb = h('div', null, h('h4', null, `Gemini (${g.ativos.length} trabalhando)`));
      if (!g.ativos.length && !g.recentes.length) gb.append(h('p.dim', null, 'Nada delegado ainda.'));
      const mins = (j) => { const t = ((j.fim || Date.now()) - (j.iniciado || j.criado)) / 60000; return t < 1 ? Math.round(t * 60) + ' s' : t.toFixed(1) + ' min'; };
      for (const j of [...g.ativos, ...g.recentes.slice(0, 5)]) {
        const run = j.estado === 'rodando' || j.estado === 'fila';
        const nArq = j.arquivos ? (j.arquivos.escritos?.length ?? 0) : 0;
        s.gOpen = s.gOpen || new Set();
        const det = h('details', { open: s.gOpen.has(j.id), ontoggle: (e) => { e.target.open ? s.gOpen.add(j.id) : s.gOpen.delete(j.id); }, style: { fontSize: '12px', marginTop: '3px' } }, h('summary', { style: { cursor: 'pointer', color: 'var(--muted)' } }, 'relatório'),
          h('pre', { style: { whiteSpace: 'pre-wrap', margin: '4px 0', fontSize: '11.5px', maxHeight: '220px', overflow: 'auto' } },
            (j.erro ? 'ERRO: ' + j.erro + '\n\n' : '') + (j.resposta || '') + (j.arquivos ? `\n\nEditados por ele: ${(j.arquivos.escritos || []).join(', ') || '—'}` : '')));
        gb.append(h('div.agent' + (run ? '' : '.done'), null,
          h('div.t', null, h('span.dot'), h('span.pill', { style: { marginRight: '5px' }, title: j.modelo || '' }, geminiShort(j.modelo) || (/carbon|dificil/.test(j.nivel) ? 'Difícil' : 'Claro')), j.titulo),
          h('div.s', null, `${j.estado}${j.pergunta ? ' (com pergunta)' : ''} · ${mins(j)}${nArq ? ` · ${nArq} arquivo(s)` : ''}`),
          j.arquivos?.foraDoEscopo?.length ? h('div.s', { style: { color: 'var(--warn)' }, title: j.arquivos.foraDoEscopo.join('\n') }, `⚠ ${j.arquivos.foraDoEscopo.length} arquivo(s) fora do escopo`) : null,
          run ? h('div.s', { title: j.etapa }, j.etapa || '') : null,
          run ? h('button.btn.ghost.small', { onclick: async () => { if (confirm('Cancelar esta tarefa do Gemini?')) { await call('gemini', { args: ['cancelar', j.id] }); await loadGemini(); renderSide(); } } }, 'Cancelar') : null,
          !run && (j.resposta || j.erro) ? det : null));
      }
      side.append(gb);
    }
  };
  const render = () => {
    if (!root.isConnected) { if (root.dataset.mounted && s.render === render) s.render = null; return; }
    root.dataset.mounted = 1;
    status.textContent = !s.alive ? 'desligada' : s.running ? 'trabalhando…' : 'pronta';
    status.className = 'pill' + (s.running ? ' tag-ia' : '');
    renderLog(); renderSide();
  };
  s.render = render;
  trava.ler(p.path).then((t) => { s.trava = t; touch(p.path); }).catch(() => { });
  // Delegações ao Gemini deste projeto (a IA manda pelo Bash; aqui só mostra e deixa cancelar).
  const loadGemini = async () => {
    if (!app.settings.gemini_enabled && !s.gemini?.ativos?.length) { s.gemini = null; return; }
    try { const r = await call('gemini', { args: ['lista', '--pasta', p.path] }); if (r.ok) s.gemini = r; } catch { }
  };
  const poll = setInterval(async () => {
    if (!root.isConnected) return clearInterval(poll);
    await loadGemini();
    if (s.round) { s.cards = await loadCards(p); renderSide(); } else if (s.agents.size || s.gemini) renderSide();
  }, 6000);
  loadGemini().then(() => s.gemini && renderSide());
  if (s.round) s.cards = await loadCards(p);

  root.addEventListener('dragover', (e) => { if ([...(e.dataTransfer?.items || [])].some(i => i.kind === 'file')) e.preventDefault(); });
  root.addEventListener('drop', (e) => { const fs = [...(e.dataTransfer?.files || [])].filter(f => f.type.startsWith('image/')); if (fs.length) { e.preventDefault(); addFiles(fs); } });
  root.append(h('div.chatcol', null, bar, log, h('div.composerwrap', null, att, h('div.composer', null, picker, h('button.btn', { title: 'Anexar imagem (ou cole com Ctrl+V / arraste para o chat)', onclick: () => picker.click() }, icon('image', 16)), ta, h('button.btn.primary', { onclick: send }, icon('send', 16), 'Enviar')))), side);
  if (!s.alive) startSession(p);
  setTimeout(render);
  return root;
}
