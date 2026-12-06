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
function codexJs() { const p = path.join(process.env.APPDATA || '', 'npm', 'node_modules', '@openai', 'codex', 'bin', 'codex.js'); return fs.existsSync(p) ? p : null; }
function opencodePath() {
  // Preferir o CLI que vem com o OpenCode Desktop (mais novo e com o mesmo banco do app).
  const base = path.join(process.env.APPDATA || '', 'ai.opencode.desktop', 'cli');
  try { const vs = fs.readdirSync(base).sort(); for (let i = vs.length - 1; i >= 0; i--) { const p = path.join(base, vs[i], 'opencode-cli.exe'); if (fs.existsSync(p)) return p; } } catch { }
  return which('opencode');
}
function clis() {
  return { claude: which('claude'), agy: agyPath(), codex: codexJs(), opencode: opencodePath() };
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
  let job = upd({ estado: 'rodando', iniciado: Date.now(), workerPid: process.pid });
  const log = (m) => { try { fs.appendFileSync(logFile(id), m); } catch { } };
  let spec;
  try { spec = montar(job, promptDe(job)); } catch (e) { return upd({ estado: 'falhou', erro: String(e), fim: Date.now() }); }
  const t0 = Date.now() - 2000;
  const child = cp.spawn(spec.cmd, spec.args, { cwd: job.pasta, windowsHide: true, env: { ...process.env, PAPAYOTRON_AGENTE: '1' } });
  upd({ cliPid: child.pid });
  let so = '';
  child.stdout.on('data', (d) => { so += d; log(String(d)); });
  child.stderr.on('data', (d) => log(String(d)));
  // Sempre fechar a entrada: o OpenCode fica esperando o stdin se ele ficar aberto.
  if (spec.stdin != null) child.stdin.write(spec.stdin);
  child.stdin.end();
  const code = await new Promise((r) => child.on('close', r));
  job = readJ(jobFile(id));
  if (job.estado === 'cancelado') return;
  const resposta = String(spec.ler(so) || '').trim();
  const arquivos = job.soLeitura ? [] : scan(job.pasta, t0).map((p) => path.relative(job.pasta, p).replace(/\\/g, '/')).slice(0, 200);
  upd({ estado: code === 0 && resposta ? 'feito' : 'falhou', resposta: resposta.slice(0, 20000), arquivos, codigo: code, fim: Date.now(), erro: code === 0 && resposta ? undefined : (resposta || 'saiu com código ' + code).slice(0, 1500) });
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
  if (op === 'clis') return done({ ok: true, ...clis() });
  if (op === 'modelos') {
    // Modelos que cada CLI aceita (para as listas da aba Ajustes › Modelos).
    const c = clis(), cli = String(o.cli || '');
    if (cli === 'opencode' && c.opencode) {
      try { const out = cp.execFileSync(c.opencode, ['models'], { encoding: 'utf8', windowsHide: true, timeout: 60000, stdio: ['ignore', 'pipe', 'ignore'] });
        return done({ ok: true, modelos: out.split(/\r?\n/).map((l) => l.trim()).filter((l) => /^[\w.~-]+\/\S+$/.test(l)) }); } catch (e) { return done({ ok: false, modelos: [], error: String(e.message || e).slice(0, 200) }); }
    }
    if (cli === 'codex') {
      // Catálogo do provedor configurado no ~/.codex (se houver); com o login do ChatGPT, os nomes dependem do plano.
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
    const id = Date.now().toString(36) + '-' + process.pid;
    const job = { id, estado: 'fila', criado: Date.now(), cli, modelo: String(o.modelo), provedor: o.provedor && o.provedor !== true ? String(o.provedor) : '', esforco: o.esforco && o.esforco !== true ? String(o.esforco) : '', titulo: String(o.titulo || 'tarefa').slice(0, 120), pasta, escopo: soLeitura ? '' : String(o.escopo), soLeitura, tarefa };
    writeJ(jobFile(id), job); fs.writeFileSync(logFile(id), '');
    const w = cp.spawn(process.execPath, [__filename, 'worker', id], { detached: true, stdio: 'ignore', windowsHide: true, env: process.env });
    w.unref();
    if (!o.esperar) return done({ ok: true, id, cli, modelo: job.modelo, pendente: true, dica: `Siga trabalhando; veja depois com: node "$PAPAYOTRON_AGENTES" aguardar ${id}` });
    return aguardar(id, +o['max-espera'] || 1800);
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
