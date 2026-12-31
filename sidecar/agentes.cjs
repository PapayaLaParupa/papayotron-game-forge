// Ponte Papayotron -> agentes em outras CLIs (Claude, Antigravity, ChatGPT/Codex, OpenCode).
// A IA da rodada usa para os papéis que o usuário configurou na aba Ajustes › Modelos
// (diretor, revisor, executor, força extra, papéis próprios) quando o modelo não é um subagente Claude.
//
//   node agentes.cjs rodar --cli claude|agy|codex|opencode --modelo ID [--esforco E] [--provedor chatgpt] --titulo "T" --tarefa ARQ.md|--texto "…" --escopo "a/, b.gd" [--pasta P] [--esperar] [--so-leitura]
//   node agentes.cjs aguardar ID [--max-espera SEG]      node agentes.cjs job ID
//   node agentes.cjs lista [--pasta P]                    node agentes.cjs cancelar ID
//   node agentes.cjs clis                                 (o que está instalado)
// A última linha do stdout é sempre um JSON.
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');

const DATA = path.join(process.env.PAPAYOTRON_DATA || path.join(process.env.APPDATA || '.', 'Papayotron'), 'agentes');
const JOBS = path.join(DATA, 'jobs');
fs.mkdirSync(JOBS, { recursive: true });
const done = (v, code = 0) => { process.stdout.write('\n' + JSON.stringify(v) + '\n'); process.exit(code); };
const jobFile = (id) => path.join(JOBS, id + '.json');
const logFile = (id) => path.join(JOBS, id + '.log');
const readJ = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const writeJ = (f, v) => { const t = f + '.tmp'; fs.writeFileSync(t, JSON.stringify(v, null, 1)); fs.renameSync(t, f); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Trava do ChatGPT: agente que escreve só sai em etapa de construção e com pacote completo.
function travaBarra(pasta, tarefa) {
  if (!process.env.PAPAYOTRON_TRAVA) return '';
  try {
    const dados = process.env.PAPAYOTRON_DATA || path.join(process.env.APPDATA || '.', 'Papayotron');
    const idx = JSON.parse(fs.readFileSync(path.join(dados, 'travas', 'indice.json'), 'utf8'));
    const alvo = pasta.toLowerCase().replace(/\\/g, '/');
    const chave = Object.keys(idx).find((k) => alvo === k || alvo.startsWith(k + '/'));
    if (!chave) return 'Trava do Papayotron: este projeto ainda não tem etapa aberta; use --so-leitura.';
    const e = JSON.parse(fs.readFileSync(idx[chave], 'utf8'));
    if (e.status !== 'concluido' && (e.etapa === 'direcao' || e.etapa === 'planta')) return 'Trava do Papayotron: a etapa atual é de planejamento; agentes que escrevem só depois de aprovada (use --so-leitura).';
    const faltam = ['Skills:', 'Arquivos:', 'Critérios:'].filter((k) => !new RegExp('^\\W*' + k, 'mi').test(tarefa));
    return faltam.length ? 'Trava do Papayotron: o arquivo de tarefa precisa das linhas ' + faltam.join(', ') : '';
  } catch (e) { return 'Trava do Papayotron: não li o estado das etapas (' + e.message + ').'; }
}

function args(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) { const k = a.slice(2); const v = argv[i + 1]; if (v === undefined || v.startsWith('--')) o[k] = true; else { o[k] = v; i++; } }
    else if (a === '-o') { o.o = argv[++i]; } else o._.push(a);
  }
  return o;
}

// ---------------------------------------------------------------- onde está cada CLI
function which(name) { try { return cp.execFileSync('where', [name], { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }).split(/\r?\n/).filter(Boolean)[0] || null; } catch { return null; } }
function agyPath() {
  const la = process.env.LOCALAPPDATA || '';
  try { for (const d of fs.readdirSync(path.join(la, 'Microsoft', 'WinGet', 'Packages'))) if (/^Google\.AntigravityCLI/i.test(d)) { const p = path.join(la, 'Microsoft', 'WinGet', 'Packages', d, 'agy.exe'); if (fs.existsSync(p)) return p; } } catch { }
  return which('agy');
}
// Codex do npm global: procura pelo APPDATA, pela pasta real do usuário e ao lado do `codex` do PATH
// (o APPDATA pode estar trocado, e o npm pode ter outro prefixo).
function codexJs() {
  const rel = ['node_modules', '@openai', 'codex', 'bin', 'codex.js'];
  const bases = [path.join(process.env.APPDATA || '', 'npm'), path.join(os.homedir(), 'AppData', 'Roaming', 'npm')];
  const w = which('codex'); if (w) bases.push(path.dirname(w));
  for (const b of bases) { const p = path.join(b, ...rel); if (b && fs.existsSync(p)) return p; }
  return null;
}
function opencodePath() {
  // Preferir o CLI que vem com o OpenCode Desktop (mais novo e com o mesmo banco do app).
  for (const raiz of [process.env.APPDATA || '', path.join(os.homedir(), 'AppData', 'Roaming')]) {
    const base = path.join(raiz, 'ai.opencode.desktop', 'cli');
    try { const vs = fs.readdirSync(base).sort(); for (let i = vs.length - 1; i >= 0; i--) { const p = path.join(base, vs[i], 'opencode-cli.exe'); if (fs.existsSync(p)) return p; } } catch { }
  }
  return which('opencode');
}
function clis() {
  return { claude: which('claude'), agy: agyPath(), codex: codexJs(), opencode: opencodePath() };
}

// ---------------------------------------------------------------- limites (Ajustes › Modelos › Limites por IA)
const ROOT = path.dirname(DATA);
const settings = () => readJ(path.join(ROOT, 'settings.json')) || {};
const alive = (pid) => { if (!pid) return false; try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const PADRAO_MAX = { claude: 4, agy: 2, codex: 2, opencode: 2 };
// Agentes ao mesmo tempo por IA. Vazio = padrão; 0 = sem limite. Antigravity divide a cota com a ponte do Gemini.
function maxDe(cli) {
  const s = settings(), v = s.limites_agentes?.[cli]?.max;
  if (v === undefined || v === null || v === '') return cli === 'agy' && s.gemini_max ? +s.gemini_max : PADRAO_MAX[cli] || 2;
  return +v > 0 ? +v : 0;
}
function rodandoDe(cli) {
  let n = 0;
  for (const f of fs.readdirSync(JOBS)) if (f.endsWith('.json')) { const j = readJ(path.join(JOBS, f)); if (j && j.cli === cli && j.estado === 'rodando' && alive(j.workerPid)) n++; }
  if (cli === 'agy') { // delegações da ponte do Gemini ($PAPAYOTRON_GEMINI) usam a mesma conta
    const gj = path.join(ROOT, 'gemini', 'jobs');
    try { for (const f of fs.readdirSync(gj)) if (f.endsWith('.json')) { const j = readJ(path.join(gj, f)); if (j && j.estado === 'rodando' && alive(j.workerPid)) n++; } } catch { }
  }
  if (cli === 'claude') { // subagentes Claude das sessões (hook limite-agentes.cjs)
    const d = path.join(DATA, 'claude-ativos');
    try { for (const f of fs.readdirSync(d)) if (f.endsWith('.json')) { const st = readJ(path.join(d, f)); if (st) n += Object.values(st.ativos || {}).filter((t) => Date.now() - t < 3 * 3600e3).length; } } catch { }
  }
  return n;
}

// Uso de cada conta, em % usado (0–100). null = não dá para medir.
function codexUso() {
  // O Codex grava os limites da conta em cada sessão: ~/.codex/sessions/AAAA/MM/DD/rollout-*.jsonl
  const base = path.join(os.homedir(), '.codex', 'sessions');
  const ult = (d) => { try { return fs.readdirSync(d).sort().reverse(); } catch { return []; } };
  const arqs = [];
  for (const a of ult(base)) { for (const m of ult(path.join(base, a))) { for (const d of ult(path.join(base, a, m))) {
    for (const f of ult(path.join(base, a, m, d))) if (f.endsWith('.jsonl')) arqs.push(path.join(base, a, m, d, f));
    if (arqs.length >= 6) break; } if (arqs.length >= 6) break; } if (arqs.length >= 6) break; }
  let melhor = null;
  for (const f of arqs) {
    let t; try { t = fs.readFileSync(f, 'utf8'); } catch { continue; }
    const i = t.lastIndexOf('"rate_limits":'); if (i < 0) continue;
    const st = fs.statSync(f).mtimeMs; if (melhor && st <= melhor.em) continue;
    try {
      const fim = t.indexOf('\n', i); const linha = t.slice(t.lastIndexOf('\n', i) + 1, fim < 0 ? undefined : fim);
      const rl = JSON.parse(linha).payload?.rate_limits || JSON.parse(linha).rate_limits;
      const pct = (w) => (!w ? null : w.resets_at && w.resets_at * 1000 < Date.now() ? 0 : +w.used_percent);
      // Qual janela é qual vem de window_minutes (300 = 5 h, 10080 = 7 dias): em alguns planos só existe a
      // semanal, e ela chega como "primary". Sem window_minutes, vale a ordem antiga (primary = 5 h).
      let cinco = null, semana = null;
      for (const [w, pos] of [[rl.primary, 'p'], [rl.secondary, 's']]) {
        if (!w) continue;
        const min = +w.window_minutes || 0;
        if (min ? min <= 720 : pos === 'p') cinco ||= w; else semana ||= w;
      }
      melhor = { cinco: pct(cinco), semana: pct(semana), resetCinco: cinco?.resets_at ? cinco.resets_at * 1000 : null, resetSemana: semana?.resets_at ? semana.resets_at * 1000 : null, plano: rl.plan_type || null, em: st };
    } catch { }
  }
  return melhor;
}
function agyUso(forcar) {
  // `agy usage` demora uns segundos: guarda por 3 min.
  const cache = path.join(DATA, 'uso-agy.json'), c = readJ(cache);
  if (!forcar && c && Date.now() - c.em < 180e3) return c;
  const a = agyPath(); if (!a) return null;
  let out = '';
  try { out = cp.execFileSync(a, ['usage'], { encoding: 'utf8', windowsHide: true, timeout: 45000, stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { out = String(e.stdout || ''); }
  const r = { em: Date.now(), gemini: {}, outros: {} };
  for (const l of out.split(/\r?\n/)) {
    const m = /^(.+?)\t(Weekly|Five Hour) Limit Remaining\t(\d+(?:\.\d+)?)%\t?(.*)$/i.exec(l.trim()); if (!m) continue;
    const g = /gemini/i.test(m[1]) ? r.gemini : r.outros, k = /weekly/i.test(m[2]) ? 'semana' : 'cinco';
    g[k] = 100 - +m[3]; if (m[4]) g[k === 'semana' ? 'resetSemana' : 'resetCinco'] = Date.parse(m[4]) || null;
  }
  if (r.gemini.semana == null && r.outros.semana == null) return c || null;
  try { fs.writeFileSync(cache, JSON.stringify(r)); } catch { }
  return r;
}
function claudeUso() { const u = readJ(path.join(ROOT, 'uso-claude.json')); return u && Date.now() - (u.em || 0) < 30 * 60e3 ? u : null; }
/** Uso da conta que este modelo gasta. */
function usoDe(cli, modelo) {
  if (cli === 'codex') return codexUso();
  if (cli === 'claude') return claudeUso();
  if (cli === 'agy') { const u = agyUso(); if (!u) return null; return /^gemini/i.test(String(modelo || 'gemini')) ? u.gemini : u.outros; }
  return null;
}
/** Texto do motivo se a reserva do usuário já foi atingida; '' se pode rodar. */
function reservaAtingida(cli, modelo) {
  const lim = settings().limites_uso?.[cli] || {}; if (!(+lim.semana > 0) && !(+lim.cinco > 0)) return '';
  const u = usoDe(cli, modelo); if (!u) return '';
  const nome = { claude: 'Claude', agy: 'Antigravity', codex: 'ChatGPT (Codex)', opencode: 'OpenCode' }[cli] || cli;
  if (+lim.semana > 0 && u.semana != null && u.semana >= +lim.semana) return `Reserva de uso: o uso semanal do ${nome} está em ${Math.round(u.semana)}% e o limite que o usuário definiu é ${lim.semana}%.`;
  if (+lim.cinco > 0 && u.cinco != null && u.cinco >= +lim.cinco) return `Reserva de uso: o uso de 5 horas do ${nome} está em ${Math.round(u.cinco)}% e o limite que o usuário definiu é ${lim.cinco}%.`;
  return '';
}

// ---------------------------------------------------------------- arquivos alterados (antes × depois)
const SKIP = new Set(['.godot', '.git', 'node_modules', '.papayotron', '__pycache__', '.import']);
function scan(root, since, out = [], depth = 0) {
  if (out.length > 300 || depth > 12) return out;
  let ents; try { ents = fs.readdirSync(root, { withFileTypes: true }); } catch { return out; }
  for (const e of ents) {
    const p = path.join(root, e.name);
    if (e.isDirectory()) { if (!SKIP.has(e.name.toLowerCase())) scan(p, since, out, depth + 1); }
    else { try { if (fs.statSync(p).mtimeMs >= since) out.push(p); } catch { } }
  }
  return out;
}

// ---------------------------------------------------------------- comando de cada CLI
function montar(job, prompt) {
  const c = clis();
  if (job.cli === 'claude') {
    if (!c.claude) throw 'Claude CLI não encontrado.';
    const a = ['-p', '--output-format', 'json', '--model', job.modelo, '--permission-mode', job.soLeitura ? 'default' : 'bypassPermissions', '--no-session-persistence'];
    if (job.soLeitura) a.push('--allowedTools', 'Read', 'Glob', 'Grep');
    if (job.esforco) a.push('--effort', job.esforco);
    // Os subagentes desse Claude também respeitam o limite de agentes (mesmos hooks da sessão do app).
    const lim = path.join(path.dirname(DATA), 'limite-settings.json'); if (fs.existsSync(lim)) a.push('--settings', lim);
    return { cmd: c.claude, args: a, stdin: prompt, ler: (so) => { try { return JSON.parse(so).result || so; } catch { return so; } } };
  }
  if (job.cli === 'agy') {
    if (!c.agy) throw 'Antigravity CLI (agy) não encontrado. Instale com: winget install Google.AntigravityCLI';
    return { cmd: c.agy, args: ['-p', prompt, '--model', job.modelo, '--dangerously-skip-permissions', '--settings', JSON.stringify({ useG1Credits: false }), '--output-format', 'stream-json', '--print-timeout', '60m'],
      ler: (so) => { let r = ''; for (const l of so.split('\n')) { try { const v = JSON.parse(l); if (v.event === 'result') r = v.result?.response || v.result?.error || r; } catch { } } return r || so.slice(-4000); } };
  }
  if (job.cli === 'codex') {
    if (!c.codex) throw 'Codex CLI não encontrado. Instale com: npm i -g @openai/codex';
    const a = [c.codex, 'exec', '--skip-git-repo-check', '-m', job.modelo];
    // provedor "chatgpt" = login da conta ChatGPT; vazio = o provedor do ~/.codex/config.toml do usuário
    if (job.provedor === 'chatgpt') a.push('-c', 'model_provider=openai');
    if (!job.soLeitura) a.push('--dangerously-bypass-approvals-and-sandbox');
    if (job.esforco) a.push('-c', `model_reasoning_effort=${job.esforco}`);
    a.push('-');
    return { cmd: process.execPath, args: a, stdin: prompt, ler: (so) => so.trim().slice(-8000) };
  }
  if (job.cli === 'opencode') {
    if (!c.opencode) throw 'OpenCode não encontrado. Instale o OpenCode Desktop ou: npm i -g opencode-ai';
    const a = ['run', '-m', job.modelo, '--archived', '--format', 'json'];
    if (!job.soLeitura) a.push('--auto');
    a.push(prompt);
    // Saída em eventos JSON: junta os textos do agente.
    return { cmd: c.opencode, args: a, ler: (so) => { const t = []; for (const l of so.split(/\r?\n/)) { try { const v = JSON.parse(l); if (v.type === 'text' && v.part?.text) t.push(v.part.text); if (v.type === 'error') t.push('ERRO: ' + JSON.stringify(v.error || v).slice(0, 400)); } catch { } } return t.join(' ').trim(); } };
  }
  throw 'CLI desconhecida: ' + job.cli;
}

function promptDe(job) {
  return [
    `Tarefa do Papayotron: ${job.titulo}`,
    job.soLeitura ? 'SÓ LEITURA: não crie, edite, mova nem apague arquivos e não rode comandos que mudem algo. Leia, analise e responda.'
      : `Escopo: você só pode criar ou editar estes arquivos/pastas: ${job.escopo}. Não mexa em mais nada (outros agentes trabalham no mesmo projeto ao mesmo tempo). Não apague arquivos que não criou.`,
    'Pasta de trabalho: ' + job.pasta,
    '---',
    job.tarefa,
    '---',
    'Ao terminar, responda com um relatório curto: o que fez (ou a sua avaliação/decisão), os arquivos que alterou e o que ficou pendente.',
  ].join('\n\n');
}

async function worker(id) {
  const upd = (patch) => { const j = { ...readJ(jobFile(id)), ...patch }; writeJ(jobFile(id), j); return j; };
  let job = upd({ workerPid: process.pid });
  // Vez na fila: no máximo N agentes desta IA ao mesmo tempo (Ajustes › Modelos › Limites por IA).
  while (true) {
    job = readJ(jobFile(id)); if (!job || job.estado === 'cancelado') return;
    const max = maxDe(job.cli); if (!max) break;
    const ahead = fs.readdirSync(JOBS).filter((f) => f.endsWith('.json')).map((f) => readJ(path.join(JOBS, f)))
      .filter((x) => x && x.cli === job.cli && x.estado === 'fila' && x.criado < job.criado && alive(x.workerPid)).length;
    const rod = rodandoDe(job.cli);
    if (rod + ahead < max) break;
    upd({ etapa: `na fila (${rod} de ${max} rodando)` }); await sleep(4000);
  }
  const res = reservaAtingida(job.cli, job.modelo);
  if (res) return upd({ estado: 'falhou', fim: Date.now(), erro: res + ' Não rodei. Faça esta parte você mesmo, use outro papel ou deixe para depois.' });
  job = upd({ estado: 'rodando', iniciado: Date.now(), etapa: '' });
  const log = (m) => { try { fs.appendFileSync(logFile(id), m); } catch { } };
  let spec;
  try { spec = montar(job, promptDe(job)); } catch (e) { return upd({ estado: 'falhou', erro: String(e), fim: Date.now() }); }
  const t0 = Date.now() - 2000;
  const child = cp.spawn(spec.cmd, spec.args, { cwd: job.pasta, windowsHide: true, env: { ...process.env, PAPAYOTRON_AGENTE: '1' } });
  upd({ cliPid: child.pid });
  let so = '';
  child.stdout.on('data', (d) => { so += d; log(String(d)); });
  let se = '';
  child.stderr.on('data', (d) => { se += d; log(String(d)); });
  // Sempre fechar a entrada: o OpenCode fica esperando o stdin se ele ficar aberto.
  if (spec.stdin != null) child.stdin.write(spec.stdin);
  child.stdin.end();
  const code = await new Promise((r) => child.on('close', r));
  job = readJ(jobFile(id));
  if (job.estado === 'cancelado') return;
  const resposta = String(spec.ler(so) || '').trim();
  const arquivos = job.soLeitura ? [] : scan(job.pasta, t0).map((p) => path.relative(job.pasta, p).replace(/\\/g, '/')).slice(0, 200);
  // Causas conhecidas com o conserto, para a IA e para o usuário não ficarem só com "código 1".
  const tudo = so + '\n' + se;
  let dica = '';
  if (/not supported when using Codex with a ChatGPT account|Model metadata for .* not found/i.test(tudo)) dica = 'O Codex instalado é antigo para este modelo. Atualize com: npm i -g @openai/codex@latest (ou o botão Atualizar em Ajustes › Modelos).';
  else if (/Not logged in|Please log ?in|401 Unauthorized/i.test(tudo)) dica = 'A CLI não está logada. Entre pela aba Ajustes › Modelos (botão Entrar).';
  const falhou = !(code === 0 && resposta);
  upd({ estado: falhou ? 'falhou' : 'feito', resposta: resposta.slice(0, 20000), arquivos, codigo: code, fim: Date.now(), erro: falhou ? [dica, (resposta || (se.trim().split('\n').slice(-3).join(' ') || 'saiu com código ' + code))].filter(Boolean).join(' ').slice(0, 1500) : undefined });
}

function resumo(j) {
  return { ok: j.estado === 'feito', id: j.id, estado: j.estado, cli: j.cli, modelo: j.modelo, titulo: j.titulo,
    minutos: j.fim && j.iniciado ? +((j.fim - j.iniciado) / 60000).toFixed(1) : undefined, relatorio: j.resposta, arquivos: j.arquivos, error: j.erro };
}
async function aguardar(id, maxS) {
  const t0 = Date.now();
  while (true) {
    const j = readJ(jobFile(id));
    if (!j) return done({ ok: false, error: 'tarefa não encontrada: ' + id }, 1);
    if (['feito', 'falhou', 'cancelado'].includes(j.estado)) return done(resumo(j), j.estado === 'feito' ? 0 : 2);
    if (j.workerPid) { try { process.kill(j.workerPid, 0); } catch { writeJ(jobFile(id), { ...j, estado: 'falhou', erro: 'o processo do agente sumiu', fim: Date.now() }); continue; } }
    if ((Date.now() - t0) / 1000 > maxS) return done({ ok: false, id, pendente: true, estado: j.estado, error: `Ainda trabalhando. Siga com o seu trabalho e veja depois: node "$PAPAYOTRON_AGENTES" aguardar ${id}` }, 5);
    await sleep(3000);
  }
}

(async () => {
  const [op, ...rest] = process.argv.slice(2);
  const o = args(rest);
  if (op === 'worker') return worker(o._[0]);
  if (op === 'clis') {
    const c = clis(), login = {};
    // Codex: "Logged in using ChatGPT" / "Logged in using an API key" / "Not logged in"
    if (c.codex) {
      try { const r = cp.spawnSync(process.execPath, [c.codex, 'login', 'status'], { encoding: 'utf8', windowsHide: true, timeout: 20000 });
        const t = `${r.stdout || ''}\n${r.stderr || ''}`; const m = /Logged in using (?:an? )?([\w ]+)/i.exec(t);
        login.codex = m ? m[1].trim() : (/not logged in/i.test(t) ? '' : null);
      } catch { login.codex = null; }
    }
    return done({ ok: true, ...c, login });
  }
  if (op === 'modelos') {
    // Modelos que cada CLI aceita (para as listas da aba Ajustes › Modelos).
    const c = clis(), cli = String(o.cli || '');
    if (cli === 'opencode' && c.opencode) {
      try { const out = cp.execFileSync(c.opencode, ['models'], { encoding: 'utf8', windowsHide: true, timeout: 60000, stdio: ['ignore', 'pipe', 'ignore'] });
        return done({ ok: true, modelos: out.split(/\r?\n/).map((l) => l.trim()).filter((l) => /^[\w.~-]+\/\S+$/.test(l)) }); } catch (e) { return done({ ok: false, modelos: [], error: String(e.message || e).slice(0, 200) }); }
    }
    if (cli === 'codex') {
      // Login do ChatGPT: o próprio Codex guarda a lista da conta em ~/.codex/models_cache.json (os da lista primeiro).
      try {
        const j = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.codex', 'models_cache.json'), 'utf8'));
        const ms = (j.models || []).filter((m) => m && m.slug);
        if (ms.length) {
          ms.sort((a, b) => (a.visibility === 'list' ? 0 : 1) - (b.visibility === 'list' ? 0 : 1));
          const detalhes = ms.map((m) => ({ id: m.slug, nome: (m.display_name || m.slug) + (m.visibility === 'list' ? '' : ' (oculto)'),
            esforcos: (m.supported_reasoning_levels || []).map((x) => x.effort).filter(Boolean), padrao: m.default_reasoning_level || '' }));
          return done({ ok: true, modelos: detalhes.map((d) => d.id), detalhes, atualizado: j.fetched_at || '' });
        }
      } catch { }
      // Catálogo do provedor configurado no ~/.codex (se houver).
      try { const cfgT = fs.readFileSync(path.join(os.homedir(), '.codex', 'config.toml'), 'utf8'); const m = /model_catalog_json\s*=\s*"([^"]+)"/.exec(cfgT);
        if (m) { const j = JSON.parse(fs.readFileSync(m[1], 'utf8')); const arr = Array.isArray(j) ? j : (j.models || Object.values(j)); return done({ ok: true, modelos: arr.map((x) => x.id || x.slug || x.name).filter(Boolean) }); } } catch { }
      return done({ ok: true, modelos: [] });
    }
    return done({ ok: true, modelos: [] });
  }
  if (op === 'rodar') {
    const cli = String(o.cli || '').toLowerCase();
    if (!['claude', 'agy', 'codex', 'opencode'].includes(cli)) return done({ ok: false, error: '--cli claude|agy|codex|opencode' }, 1);
    if (!o.modelo || o.modelo === true) return done({ ok: false, error: 'passe --modelo' }, 1);
    const pasta = path.resolve(o.pasta || process.cwd());
    let tarefa = o.texto && o.texto !== true ? String(o.texto) : '';
    if (o.tarefa) { try { tarefa = fs.readFileSync(path.resolve(pasta, o.tarefa), 'utf8'); } catch (e) { return done({ ok: false, error: 'não li a tarefa: ' + e.message }, 1); } }
    if (!tarefa.trim()) return done({ ok: false, error: 'passe --tarefa ARQUIVO.md ou --texto' }, 1);
    const soLeitura = !!o['so-leitura'];
    if (!soLeitura && (!o.escopo || o.escopo === true)) return done({ ok: false, error: 'passe --escopo "<pastas ou arquivos que ele pode editar>" (ou --so-leitura para revisão/avaliação)' }, 1);
    const barrado = !soLeitura && travaBarra(pasta, tarefa);
    if (barrado) return done({ ok: false, error: barrado }, 1);
    const id = Date.now().toString(36) + '-' + process.pid;
    const job = { id, estado: 'fila', criado: Date.now(), cli, modelo: String(o.modelo), provedor: o.provedor && o.provedor !== true ? String(o.provedor) : '', esforco: o.esforco && o.esforco !== true ? String(o.esforco) : '', titulo: String(o.titulo || 'tarefa').slice(0, 120), pasta, escopo: soLeitura ? '' : String(o.escopo), soLeitura, tarefa };
    writeJ(jobFile(id), job); fs.writeFileSync(logFile(id), '');
    const w = cp.spawn(process.execPath, [__filename, 'worker', id], { detached: true, stdio: 'ignore', windowsHide: true, env: process.env });
    w.unref();
    if (!o.esperar) return done({ ok: true, id, cli, modelo: job.modelo, pendente: true, dica: `Siga trabalhando; veja depois com: node "$PAPAYOTRON_AGENTES" aguardar ${id}` });
    return aguardar(id, +o['max-espera'] || 1800);
  }
  if (op === 'reserva') return done({ ok: true, bloqueio: reservaAtingida(String(o.cli || ''), String(o.modelo || '')) });
  if (op === 'uso') {
    // Uso de cada conta + limites (para a aba Ajustes › Modelos e para a IA conferir antes de delegar).
    const forcar = !!o.forcar, u = { claude: claudeUso(), codex: codexUso(), agy: agyUso(forcar), opencode: null };
    const lim = {}; for (const c of ['claude', 'agy', 'codex', 'opencode']) lim[c] = { max: maxDe(c), rodando: rodandoDe(c), reserva: settings().limites_uso?.[c] || {}, bloqueio: reservaAtingida(c, c === 'agy' ? 'gemini' : '') };
    return done({ ok: true, uso: u, limites: lim });
  }
  if (op === 'aguardar') return aguardar(o._[0], +o['max-espera'] || 540);
  if (op === 'job') { const j = readJ(jobFile(o._[0])); return j ? done({ ok: true, job: resumo(j), log: (() => { try { return fs.readFileSync(logFile(j.id), 'utf8').slice(-3000); } catch { return ''; } })() }) : done({ ok: false, error: 'não achei' }, 1); }
  if (op === 'lista') {
    const pasta = o.pasta ? path.resolve(o.pasta) : null;
    const js = fs.readdirSync(JOBS).filter((f) => f.endsWith('.json')).map((f) => readJ(path.join(JOBS, f))).filter(Boolean)
      .filter((j) => !pasta || path.resolve(j.pasta) === pasta).sort((a, b) => b.criado - a.criado).slice(0, 30);
    return done({ ok: true, tarefas: js.map(resumo).map(({ relatorio, ...r }) => r) });
  }
  if (op === 'cancelar') {
    const j = readJ(jobFile(o._[0])); if (!j) return done({ ok: false, error: 'não achei' }, 1);
    for (const pid of [j.cliPid, j.workerPid].filter(Boolean)) { try { cp.execFileSync('taskkill', ['/T', '/F', '/PID', String(pid)], { windowsHide: true, stdio: 'ignore' }); } catch { } }
    writeJ(jobFile(j.id), { ...j, estado: 'cancelado', fim: Date.now() });
    return done({ ok: true, id: j.id, estado: 'cancelado' });
  }
  done({ ok: false, error: 'uso: rodar | aguardar | job | lista | cancelar | clis' }, 1);
})().catch((e) => done({ ok: false, error: String(e && e.message || e) }, 1));
