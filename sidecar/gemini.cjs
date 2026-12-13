// Ponte Papayotron -> Google Antigravity CLI (agy), pela assinatura Google AI Ultra do usuário.
// A IA (Claude) delega tarefas ao Gemini para rodarem EM PARALELO, e o usuário gera imagens.
// O modelo de cada nível (difícil / claro) é escolhido pelo usuário nos Ajustes, da lista do próprio agy.
//
//   node gemini.cjs delegar --nivel dificil|claro --titulo "T" --tarefa ARQUIVO.md [--escopo "a/, b.gd"] [--pasta P]
//   node gemini.cjs aguardar ID [--max-espera SEG]     node gemini.cjs job ID
//   node gemini.cjs lista [--pasta P]                   node gemini.cjs cancelar ID
//   node gemini.cjs imagem --prompt "..." -o SAIDA [--proporcao 1:1] [--ref ARQ]...
//   node gemini.cjs ver --modelo ID --pergunta ARQUIVO.md [--pasta P]   (crítico visual, só leitura)
//   node gemini.cjs cota | estado | modelos [--atualizar]
//
// Desligado nos Ajustes (ou com a data da assinatura vencida) => tudo recusa, menos `estado`.
// A última linha do stdout é sempre um JSON.
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');

const DATA = process.env.PAPAYOTRON_DATA || path.join(process.env.APPDATA || '.', 'Papayotron');
const Q = path.join(DATA, 'gemini'), JOBS = path.join(Q, 'jobs');
fs.mkdirSync(JOBS, { recursive: true });
const BRAIN = path.join(os.homedir(), '.gemini', 'antigravity-cli', 'brain');
const NO_CREDITS = JSON.stringify({ useG1Credits: false }); // nunca gastar créditos pagos (G1)

const say = (m) => process.stderr.write(`[gemini] ${m}\n`);
const done = (v, code = 0) => { process.stdout.write('\n' + JSON.stringify(v) + '\n'); process.exit(code); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const readJ = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, '')); } catch { return null; } };
const writeJ = (f, v) => {
  const tmp = f + '.' + process.pid + '.tmp';
  for (let i = 0; i < 8; i++) {
    try { fs.writeFileSync(tmp, JSON.stringify(v, null, 1)); fs.renameSync(tmp, f); return; }
    catch { const t = Date.now() + 40; while (Date.now() < t) { } }
  }
  try { fs.writeFileSync(f, JSON.stringify(v, null, 1)); } catch { }
};
const alive = (pid) => { if (!pid) return false; try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const jobFile = (id) => path.join(JOBS, id + '.json'), logFile = (id) => path.join(JOBS, id + '.log');

// ------------------------------------------------------------------ ajustes e toggle

function settings() { return readJ(path.join(DATA, 'settings.json')) || {}; }
function today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function gate() {
  const s = settings();
  if (!s.gemini_enabled) return 'O Gemini está desligado nos Ajustes do Papayotron (Google Gemini › assinatura ativa).';
  if (s.gemini_until && today() > s.gemini_until) return `A assinatura do Gemini venceu em ${s.gemini_until} (Ajustes do Papayotron). Renove a data lá para religar.`;
  return null;
}
// Os modelos do Antigravity mudam com frequência (2026-11-19: saiu o Carbon, entrou o Neon; 2026-12-04: saíram
// Argon e Flash 3.8, voltou o Carbon, entrou o Hydrogen). Por isso o padrão é uma ordem de preferência,
// resolvida contra a lista atual do "agy models"; se nada da lista bater, vale o primeiro Gemini disponível.
const PREF = {
  dificil: ['gemini-4-neon-high', 'gemini-4-neon-xhigh', 'gemini-4-carbon-high', 'gemini-4-hydrogen-high'],
  claro: ['gemini-4-carbon-medium', 'gemini-4-hydrogen-medium', 'gemini-4-argon-medium', 'gemini-4-neon-medium'],
  imagem: ['gemini-4-hydrogen-low', 'gemini-3.8-flash-low', 'gemini-4-carbon-low', 'gemini-4-neon-low'],
};
function escolher(nivel, ids) {
  const p = PREF[nivel];
  if (!ids) return p[0];
  return p.find((m) => ids.has(m)) || [...ids].find((m) => /^gemini-/.test(m)) || p[0];
}
const idsAtuais = () => { const c = readJ(MODELS_FILE); return c && c.modelos?.length ? new Set(c.modelos.map((m) => m.id)) : null; };
const DEFAULTS = new Proxy({}, { get: (_, nivel) => escolher(nivel, idsAtuais()) });
// Os ajustes guardam o modelo do nível difícil em gemini_carbon e o do claro em gemini_argon (nomes antigos dos campos).
const NIVEL = { dificil: 'dificil', 'difícil': 'dificil', carbon: 'dificil', forte: 'dificil', claro: 'claro', argon: 'claro', simples: 'claro' };
const MODELS_FILE = path.join(Q, 'modelos.json');
// Lista de modelos do agy ("agy models"), guardada em cache. Muda quando o Google lança ou tira um modelo.
function listaModelos(atualizar) {
  const c = readJ(MODELS_FILE);
  if (!atualizar && c && c.modelos?.length && Date.now() - c.atualizado < 12 * 3600e3) return c;
  const out = runAgy(['models'], 60000);
  const modelos = String(out || '').split(/\r?\n/).map((l) => l.split('\t')).filter((x) => x.length >= 2 && /^[\w.-]+$/.test(x[0].trim()))
    .map(([id, nome]) => ({ id: id.trim(), nome: nome.trim() }));
  if (!modelos.length) return { ...(c || { atualizado: 0, modelos: [] }), erro: String(out || 'agy não encontrado').trim().slice(0, 300) };
  const v = { atualizado: Date.now(), modelos }; writeJ(MODELS_FILE, v); return v;
}
// Modelo escolhido, se ainda existir; senão o padrão. Só confere com a lista em cache (não chama o agy).
const MODELS = () => {
  const s = settings(), c = readJ(MODELS_FILE), ids = c && c.modelos?.length ? new Set(c.modelos.map((m) => m.id)) : null;
  const pick = (v, nivel) => (v && (!ids || ids.has(v)) ? v : DEFAULTS[nivel]);
  return { dificil: pick(s.gemini_carbon, 'dificil'), claro: pick(s.gemini_argon, 'claro'), imagem: pick(s.gemini_imagem, 'imagem') };
};
// Mesmo limite de "Antigravity" da aba Ajustes › Modelos (vazio = gemini_max ou 2; 0 = sem limite).
const MAX = () => { const v = settings().limites_agentes?.agy?.max; if (v !== undefined && v !== null && v !== '') return +v > 0 ? +v : 99; return Math.max(1, Math.min(4, +(settings().gemini_max || 2))); };
// Agentes do Antigravity pela ponte de agentes (agentes.cjs --cli agy) dividem a mesma cota.
const agyDaPonte = () => { const d = path.join(DATA, 'agentes', 'jobs'); let n = 0; try { for (const f of fs.readdirSync(d)) if (f.endsWith('.json')) { const j = readJ(path.join(d, f)); if (j && j.cli === 'agy' && j.estado === 'rodando' && alive(j.workerPid)) n++; } } catch { } return n; };

function agyPath() {
  const la = process.env.LOCALAPPDATA || '';
  const cands = [process.env.AGY_PATH, settings().agy_path,
    path.join(la, 'Microsoft', 'WinGet', 'Links', 'agy.exe'), path.join(la, 'agy', 'bin', 'agy.exe'), path.join(os.homedir(), '.local', 'bin', 'agy.exe')].filter(Boolean);
  try {
    const pk = path.join(la, 'Microsoft', 'WinGet', 'Packages');
    for (const d of fs.readdirSync(pk)) if (/^Google\.AntigravityCLI/i.test(d)) cands.push(path.join(pk, d, 'agy.exe'));
  } catch { }
  return cands.find((c) => fs.existsSync(c)) || null;
}

// ------------------------------------------------------------------ fila de delegações

function jobs() {
  return fs.readdirSync(JOBS).filter((f) => f.endsWith('.json')).map((f) => readJ(path.join(JOBS, f))).filter(Boolean).sort((a, b) => a.criado - b.criado);
}
function sweep() {
  for (const j of jobs()) if ((j.estado === 'fila' || j.estado === 'rodando') && j.workerPid && !alive(j.workerPid)) {
    j.estado = 'falhou'; j.erro = j.erro || 'O processo parou no meio (PC reiniciado ou processo encerrado).'; writeJ(jobFile(j.id), j);
  }
}
// Fotografia dos arquivos do projeto (caminho -> tamanho+data) para dizer o que o Gemini mudou.
const SKIP = new Set(['.git', '.godot', '.import', 'node_modules', '.papayotron', '__pycache__', '.venv', 'venv', 'dist', 'target', 'Library', 'Temp', '.vs']);
function snapshot(root) {
  const out = new Map(); let n = 0;
  const walk = (d) => {
    let ents; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      if (n > 80000) return;
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (!SKIP.has(e.name)) walk(p); }
      else if (e.isFile()) { try { const st = fs.statSync(p); out.set(path.relative(root, p).replace(/\\/g, '/'), st.size + ':' + Math.round(st.mtimeMs)); n++; } catch { } }
    }
  };
  walk(root); return out;
}
function diff(a, b) {
  const novos = [], alterados = [], apagados = [];
  for (const [k, v] of b) { if (!a.has(k)) novos.push(k); else if (a.get(k) !== v) alterados.push(k); }
  for (const k of a.keys()) if (!b.has(k)) apagados.push(k);
  return { novos, alterados, apagados };
}

function delegationPrompt(job, tarefa) {
  const escopo = job.escopo ? `Só crie ou edite arquivos dentro de: ${job.escopo}. Fora disso, apenas leia.` : 'Só crie ou edite os arquivos que a tarefa exige; fora disso, apenas leia.';
  return [
    `Você é um agente auxiliar trabalhando EM PARALELO com outro agente (o orquestrador, Claude) no projeto de jogo em ${job.pasta}.`,
    `O orquestrador te delegou a tarefa abaixo e vai revisar e integrar o que você fizer. Ele está mexendo em outras partes do projeto ao mesmo tempo.`,
    '', `# Tarefa: ${job.titulo}`, '', tarefa.trim(), '',
    '# Regras',
    `- ${escopo}`,
    '- Não apague, mova ou renomeie arquivos que você não criou. Não mexa em kanban/, intel/, lore/, .papayotron/, CLAUDE.md, GEMINI.md nem AGENTS.md.',
    '- Não abra o jogo com janela, não rode Blender, GEM-X, builds/exportações nem nada pesado ou longo. Testes curtos e headless (ex.: godot --headless com um script de teste, node, python) são permitidos e recomendados.',
    '- Não use navegador, subagentes, swarm nem geração de imagem. Não instale programas.',
    '- Se faltar informação, decida pelo mais simples e coerente com o código existente e registre a decisão no relatório; não pare para perguntar.',
    '- Termine com um relatório curto em português, exatamente com estes títulos:',
    '  FEITO: o que você fez (2-5 linhas)', '  ARQUIVOS: um caminho por linha', '  TESTE: como testou e o resultado', '  PENDENTE: o que ficou faltando ou "nada"',
  ].join('\n');
}

async function delegar(o) {
  const nivel = NIVEL[String(o.nivel || '').toLowerCase()];
  if (!nivel) return done({ ok: false, error: '--nivel dificil ou claro' }, 1);
  if (!o.tarefa && !o.texto) return done({ ok: false, error: 'passe a descrição em --tarefa ARQUIVO.md (ou --texto curto)' }, 1);
  // O escopo é a única cerca (o sandbox do agy não impede escrever fora da pasta): obrigatório.
  if (!o.escopo || o.escopo === true || !String(o.escopo).trim()) return done({ ok: false, error: 'passe --escopo "<pastas ou arquivos que ele pode editar, separados por vírgula>" (obrigatório)' }, 1);
  const pasta = path.resolve(o.pasta || process.cwd());
  let tarefa = o.texto || '';
  if (o.tarefa) { try { tarefa = fs.readFileSync(path.resolve(pasta, o.tarefa), 'utf8'); } catch (e) { return done({ ok: false, error: 'não li a tarefa: ' + e.message }, 1); } }
  if (!agyPath()) return done({ ok: false, error: 'Antigravity CLI (agy) não encontrado. Instale com: winget install Google.AntigravityCLI' }, 1);
  const id = Date.now().toString(36) + '-' + process.pid;
  const job = {
    id, estado: 'fila', criado: Date.now(), nivel, modelo: MODELS()[nivel], titulo: String(o.titulo || 'tarefa').slice(0, 120),
    pasta, escopo: o.escopo || '', quem: process.env.PAPAYOTRON ? 'ia' : 'manual', tarefa,
  };
  writeJ(jobFile(id), job); fs.writeFileSync(logFile(id), '');
  const w = cp.spawn(process.execPath, [__filename, 'worker', id], { detached: true, stdio: 'ignore', windowsHide: true, env: process.env });
  job.workerPid = w.pid; writeJ(jobFile(id), job); w.unref();
  if (!o.esperar) return done({ ok: true, id, nivel, modelo: job.modelo, pendente: true, dica: `Siga trabalhando; veja depois com: node "$PAPAYOTRON_GEMINI" aguardar ${id}` });
  return aguardar(id, +o['max-espera'] || 540);
}

function resumo(j) {
  return { ok: j.estado === 'feito', id: j.id, estado: j.estado, nivel: j.nivel, modelo: j.modelo, titulo: j.titulo, minutos: j.fim && j.iniciado ? +((j.fim - j.iniciado) / 60000).toFixed(1) : undefined,
    relatorio: j.resposta, arquivos: j.arquivos, pergunta: j.pergunta, error: j.erro, tokens: j.tokens };
}
async function aguardar(id, maxS) {
  const t0 = Date.now(); let last = '';
  while (true) {
    sweep();
    const j = readJ(jobFile(id));
    if (!j) return done({ ok: false, error: 'tarefa não encontrada: ' + id }, 1);
    if (['feito', 'falhou', 'cancelado'].includes(j.estado)) return done(resumo(j), j.estado === 'feito' ? 0 : 2);
    const st = `${j.estado}: ${j.etapa || ''}`; if (st !== last) { say(st); last = st; }
    if ((Date.now() - t0) / 1000 > maxS) return done({ ok: false, id, pendente: true, estado: j.estado, etapa: j.etapa, error: `Ainda trabalhando. Continue o seu trabalho e veja depois com: node "$PAPAYOTRON_GEMINI" aguardar ${id}` }, 5);
    await sleep(3000);
  }
}

async function worker(id) {
  const log = (m) => { try { fs.appendFileSync(logFile(id), m.endsWith('\n') ? m : m + '\n'); } catch { } };
  const upd = (patch) => { try { const j = { ...readJ(jobFile(id)), ...patch }; writeJ(jobFile(id), j); return j; } catch { return patch; } };
  let job = readJ(jobFile(id));
  // Vez na fila: no máximo MAX delegações rodando ao mesmo tempo (a cota do Gemini é uma só).
  while (true) {
    job = readJ(jobFile(id)); if (!job || job.estado === 'cancelado') return;
    sweep();
    const running = jobs().filter((x) => x.estado === 'rodando' && alive(x.workerPid)).length + agyDaPonte();
    const ahead = jobs().filter((x) => x.estado === 'fila' && x.criado < job.criado && alive(x.workerPid)).length;
    if (running + ahead < MAX()) break;
    upd({ etapa: `na fila (${running} rodando)` }); await sleep(4000);
  }
  // Reserva de uso do Antigravity (Ajustes › Modelos › Limites por IA): a ponte de agentes mede e decide.
  try {
    const ag = path.join(DATA, 'agentes.cjs');
    if (fs.existsSync(ag)) {
      const out = cp.execFileSync(process.execPath, [ag, 'reserva', '--cli', 'agy', '--modelo', job.modelo || 'gemini'], { encoding: 'utf8', windowsHide: true, timeout: 60000, env: { ...process.env, PAPAYOTRON_DATA: DATA } });
      const l = out.split(/\r?\n/).filter((x) => x.startsWith('{')).pop(); const b = l ? JSON.parse(l).bloqueio : '';
      if (b) return upd({ estado: 'falhou', fim: Date.now(), erro: b + ' Não rodei. Faça você mesmo ou deixe para depois.' });
    }
  } catch { }
  const before = snapshot(job.pasta);
  upd({ estado: 'rodando', iniciado: Date.now(), etapa: 'começando' });
  log(`[gemini] ${job.nivel} (${job.modelo}) começou: ${job.titulo}`);
  // A linha de comando do Windows tem ~32 mil caracteres: tarefa grande vai num arquivo dentro do projeto.
  let prompt = delegationPrompt(job, job.tarefa);
  if (prompt.length > 20000) {
    const f = path.join(job.pasta, '.papayotron', 'gemini', `_tarefa-${id}.md`);
    fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, prompt);
    prompt = `Leia o arquivo ${f} inteiro (é a sua tarefa e as regras) e siga exatamente o que ele diz.`;
  }
  const args = ['-p', prompt, '--model', job.modelo, '--dangerously-skip-permissions',
    '--settings', NO_CREDITS, '--output-format', 'stream-json', '--print-timeout', '60m'];
  let child;
  try { child = cp.spawn(agyPath(), args, { cwd: job.pasta, windowsHide: true }); }
  catch (e) { upd({ estado: 'falhou', fim: Date.now(), erro: 'não consegui abrir o agy: ' + e.message }); return; }
  child.on('error', (e) => { upd({ estado: 'falhou', fim: Date.now(), erro: 'agy: ' + e.message }); });
  upd({ agyPid: child.pid });
  let buf = '', resposta = '', result = null, err = '', conv = '';
  const escritos = new Set();
  child.stdout.on('data', (d) => {
    buf += d; let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i); buf = buf.slice(i + 1);
      let v; try { v = JSON.parse(line); } catch { continue; }
      if (v.event === 'init') { conv = v.conversation_id; upd({ conversa: conv }); }
      const s = v.step_update;
      if (s) {
        if (s.text_delta && s.step_type === 'agent_response') resposta += s.text_delta;
        if (s.tool_name && s.state === 'ACTIVE') {
          const p = s.tool_info?.parameters || {};
          const alvo = p.Path || p.CommandLine || p.AbsolutePath || p.TargetFile || '';
          const fp = p.Path || p.AbsolutePath || p.TargetFile || p.FilePath || p.File;
          if (fp && /write|replace|edit|sed|notebook/i.test(s.tool_name)) escritos.add(path.relative(job.pasta, path.resolve(job.pasta, String(fp))).replace(/\\/g, '/'));
          const etapa = `${s.tool_name}${alvo ? ': ' + String(alvo).replace(job.pasta, '').slice(0, 90) : ''}`;
          upd({ etapa }); log('  ' + etapa);
        }
        if (s.step_type === 'agent_response' && s.state === 'DONE') resposta += '\n\u0000';
      }
      if (v.event === 'result') result = v.result;
    }
  });
  child.stderr.on('data', (d) => { err += d; });
  const code = await new Promise((r) => child.on('close', r));
  job = readJ(jobFile(id));
  if (job.estado === 'cancelado' || job.estado === 'falhou') return;
  const after = snapshot(job.pasta);
  // `escritos`: o que o próprio Gemini editou (pelas ferramentas). `pasta`: tudo que mudou na pasta durante a tarefa,
  // que pega também o que ele mudou por comando, mas inclui o que outros agentes mudaram em paralelo.
  const pastaMudou = diff(before, after);
  // Escritas fora do escopo declarado (pelas ferramentas dele): o orquestrador tem de conferir/desfazer.
  const escopo = String(job.escopo || '').split(/[,;\n]+/).map((x) => x.trim().replace(/\\/g, '/').replace(/^\.\//, '')).filter(Boolean);
  const dentro = (f) => escopo.some((e) => f === e || f.startsWith(e.endsWith('/') ? e : e + '/'));
  const foraDoEscopo = [...escritos].filter((f) => !dentro(f));
  const arquivos = { escritos: [...escritos].sort(), foraDoEscopo, ...pastaMudou, aviso: 'novos/alterados/apagados = tudo que mudou na pasta durante a tarefa (inclui mudanças de outros agentes em paralelo)' };
  const final = String(result?.response || resposta.split('\u0000').filter((x) => x.trim()).pop() || '').trim();
  const usage = result?.usage || {};
  const patch = { fim: Date.now(), arquivos, resposta: final.slice(0, 6000), tokens: (usage.total_tokens || 0) + (usage.thinking_tokens || 0), etapa: 'pronto' };
  const status = result?.status;
  if (status === 'SUCCESS') upd({ ...patch, estado: 'feito' });
  else if (status === 'WAITING') upd({ ...patch, estado: 'feito', pergunta: true, etapa: 'parou para perguntar algo (veja o relatório)' });
  else {
    const raw = String(result?.error || err || `agy saiu com código ${code}`);
    const quota = /quota|rate.?limit|RESOURCE_EXHAUSTED|429|limit reached|exhausted/i.test(raw);
    const semModelo = /invalid model selection|not recognized as a known model/i.test(raw);
    if (semModelo) listaModelos(true); // atualiza a lista: na próxima delegação o app volta para o padrão
    upd({ ...patch, estado: 'falhou', erro: semModelo ? `O modelo ${job.modelo} não existe mais no Antigravity. Delegue de novo (o app passa a usar o padrão) e avise o usuário para escolher outro em Ajustes › Google Gemini.` : quota ? `Cota do Gemini esgotada por agora (${raw.trim().slice(0, 200)}). Faça você mesmo a tarefa ou tente depois.` : raw.trim().slice(0, 600) });
  }
  log(`[gemini] terminou: ${status || 'erro'} · ${arquivos.novos.length} novos, ${arquivos.alterados.length} alterados, ${arquivos.apagados.length} apagados`);
}

function lista(o) {
  sweep();
  const pasta = o.pasta ? path.resolve(o.pasta).toLowerCase() : null;
  const all = jobs().filter((j) => !pasta || j.pasta.toLowerCase() === pasta);
  const slim = (j) => ({ id: j.id, estado: j.estado, nivel: j.nivel, modelo: j.modelo, titulo: j.titulo, etapa: j.etapa, quem: j.quem, criado: j.criado, iniciado: j.iniciado, fim: j.fim, erro: j.erro,
    resposta: j.resposta, arquivos: j.arquivos, pergunta: j.pergunta, pasta: j.pasta });
  done({ ok: true, ativos: all.filter((j) => j.estado === 'fila' || j.estado === 'rodando').map(slim), recentes: all.filter((j) => !(j.estado === 'fila' || j.estado === 'rodando')).slice(-8).reverse().map(slim) });
}
function jobInfo(id) {
  const j = readJ(jobFile(id)); if (!j) return done({ ok: false, error: 'tarefa não encontrada' }, 1);
  let tail = ''; try { tail = fs.readFileSync(logFile(id), 'utf8').split('\n').slice(-15).join('\n'); } catch { }
  done({ ...resumo(j), etapa: j.etapa, log: tail });
}
function cancelar(id) {
  const j = readJ(jobFile(id)); if (!j) return done({ ok: false, error: 'tarefa não encontrada' }, 1);
  if (j.estado !== 'fila' && j.estado !== 'rodando') return done({ ok: true, estado: j.estado });
  j.estado = 'cancelado'; j.erro = 'cancelada'; j.fim = Date.now(); writeJ(jobFile(id), j);
  // Só a árvore deste trabalho: o usuário pode ter o app do Antigravity ou outro agy aberto.
  for (const pid of [j.agyPid, j.workerPid]) if (pid && alive(pid)) { try { cp.execFileSync('taskkill', ['/T', '/F', '/PID', String(pid)], { stdio: 'ignore', windowsHide: true }); } catch { } }
  done({ ok: true, estado: 'cancelado' });
}

// ------------------------------------------------------------------ imagem (Nano Banana pela assinatura)

function findImages(dirs, since) {
  const out = [];
  for (const d of dirs) {
    let ents; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { continue; }
    for (const e of ents) if (e.isFile() && /\.(jpe?g|png|webp)$/i.test(e.name)) {
      const p = path.join(d, e.name); try { if (fs.statSync(p).mtimeMs >= since) out.push(p); } catch { }
    }
  }
  return out.sort((a, b) => fs.statSync(a).mtimeMs - fs.statSync(b).mtimeMs);
}
async function imagem(o) {
  const agy = agyPath(); if (!agy) return done({ ok: false, error: 'Antigravity CLI (agy) não encontrado.' }, 1);
  const prompt = String(o.prompt || '').trim(); if (!prompt) return done({ ok: false, error: '--prompt vazio' }, 1);
  if (!o.o) return done({ ok: false, error: 'passe -o SAIDA' }, 1);
  const refs = [].concat(o.ref || []).map((r) => path.resolve(r)).filter((r) => fs.existsSync(r));
  const ratio = o.proporcao || '1:1';
  const name = path.basename(o.o).replace(/\.[^.]+$/, '').replace(/[^\w-]+/g, '_').slice(0, 40) || 'imagem';
  const inner = `Generate exactly ONE image with the generate_image tool and then stop. Use this prompt verbatim, without rewriting, improving or translating it: ${JSON.stringify(prompt)}. AspectRatio ${JSON.stringify(ratio)}. ImageName ${JSON.stringify(name)}.`
    + (refs.length ? ` Pass ImagePaths ${JSON.stringify(refs)} as reference/input images.` : '')
    + ' Do not edit, regenerate or create variations, even if you dislike the result. Reply with only the saved path.';
  const p = `Invoke the image-generator subagent exactly once with this exact instruction, copied verbatim: <<${inner}>> Wait for it to finish (use the wait tool, not schedule), do not do anything else, do not copy or convert files, then reply with only the path it returned.`;
  const t0 = Date.now() - 1000;
  const cwd = path.join(Q, 'imagens'); fs.mkdirSync(cwd, { recursive: true });
  const child = cp.spawn(agy, ['-p', p, '--model', MODELS().imagem, '--dangerously-skip-permissions', '--settings', NO_CREDITS, '--output-format', 'stream-json', '--print-timeout', '6m'], { cwd, windowsHide: true });
  const convs = new Set(); let buf = '', result = null, err = '';
  child.stdout.on('data', (d) => {
    buf += d; let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i); buf = buf.slice(i + 1);
      let v; try { v = JSON.parse(line); } catch { continue; }
      if (v.conversation_id) convs.add(v.conversation_id);
      for (const s of v.step_update?.subagent_info?.subagents || []) if (s.conversation_id) convs.add(s.conversation_id);
      if (v.step_update?.conversation_id) convs.add(v.step_update.conversation_id);
      if (v.event === 'result') { result = v.result; if (result.conversation_id) convs.add(result.conversation_id); }
    }
  });
  child.stderr.on('data', (d) => { err += d; });
  await new Promise((r) => child.on('close', r));
  const imgs = findImages([...convs].map((c) => path.join(BRAIN, c)), t0);
  if (!imgs.length) {
    const raw = String(result?.error || result?.response || err || 'nenhuma imagem gerada').trim();
    return done({ ok: false, error: /quota|limit|429|exhausted/i.test(raw) ? 'Cota de imagens do Gemini esgotada por agora: ' + raw.slice(0, 200) : raw.slice(0, 500) }, 2);
  }
  const src = imgs[imgs.length - 1];
  const dest = path.resolve(o.o).replace(/\.[^.\\/]+$/, '') + path.extname(src).toLowerCase(); // mantém a extensão real (jpg)
  fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.copyFileSync(src, dest);
  done({ ok: true, arquivo: dest, segundos: Math.round((Date.now() - t0) / 1000) });
}

// ------------------------------------------------------------------ ver (crítico visual: olha imagens e responde em texto)
//   node gemini.cjs ver --modelo ID --pergunta ARQUIVO.md [--pasta P]
// Só leitura: o agente abre as imagens citadas na pergunta e responde. Não edita nada.
async function ver(o) {
  const agy = agyPath(); if (!agy) return done({ ok: false, error: 'Antigravity CLI (agy) não encontrado.' }, 1);
  let pergunta = o.texto || '';
  if (o.pergunta) { try { pergunta = fs.readFileSync(path.resolve(o.pergunta), 'utf8'); } catch (e) { return done({ ok: false, error: 'não li a pergunta: ' + e.message }, 1); } }
  if (!pergunta.trim()) return done({ ok: false, error: 'pergunta vazia' }, 1);
  let modelo = o.modelo && o.modelo !== true ? String(o.modelo) : MODELS().claro;
  // Modelo que saiu do Antigravity: usa o das tarefas claras (sempre resolvido contra a lista atual).
  { const ids = idsAtuais(); if (ids && !ids.has(modelo)) modelo = MODELS().claro; }
  const cwd = path.resolve(o.pasta || process.cwd());
  const p = 'READ-ONLY TASK. Do not create, edit, move or delete any file, do not run commands that change anything, do not generate images. '
    + 'Open and look at every image file path mentioned below with your file viewing tool before answering.\n\n' + pergunta;
  const t0 = Date.now();
  const child = cp.spawn(agy, ['-p', p, '--model', modelo, '--dangerously-skip-permissions', '--settings', NO_CREDITS, '--output-format', 'stream-json', '--print-timeout', '8m'], { cwd, windowsHide: true });
  let buf = '', result = null, err = '';
  child.stdout.on('data', (d) => {
    buf += d; let i;
    while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 1); let v; try { v = JSON.parse(line); } catch { continue; } if (v.event === 'result') result = v.result; }
  });
  child.stderr.on('data', (d) => { err += d; });
  await new Promise((r) => child.on('close', r));
  const resposta = String(result?.response || '').trim();
  if (!resposta) { const raw = String(result?.error || err || 'sem resposta').trim(); return done({ ok: false, modelo, error: raw.slice(0, 500) }, 2); }
  done({ ok: true, modelo, resposta, segundos: Math.round((Date.now() - t0) / 1000) });
}

// ------------------------------------------------------------------ cota e estado

function runAgy(args, timeoutMs = 60000) {
  const agy = agyPath(); if (!agy) return null;
  try { return cp.execFileSync(agy, args, { encoding: 'utf8', windowsHide: true, timeout: timeoutMs, stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { return (e.stdout || '') + (e.stderr || ''); }
}
function cota() {
  const out = runAgy(['-p', '/usage']); if (out == null) return done({ ok: false, error: 'agy não encontrado' }, 1);
  const linhas = out.split('\n').map((l) => l.split('\t')).filter((c) => c.length >= 4 && /%/.test(c[2]))
    .map(([grupo, janela, restante, reset]) => ({ grupo: grupo.trim(), janela: /Five/i.test(janela) ? '5 h' : 'semana', restante: restante.trim(), reset: reset.trim() }));
  done({ ok: true, cota: linhas });
}
function estado() {
  const s = settings(), agy = agyPath();
  let versao = null; if (agy) { const v = runAgy(['--version'], 15000); versao = v && v.trim().split('\n')[0]; }
  done({ ok: true, ativo: !gate(), motivo: gate(), agy, versao, ate: s.gemini_until || '', modelos: MODELS(), max: MAX() });
}

function args(list) {
  const o = { _: [] };
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (a === '-o' || a === '--output') o.o = list[++i];
    else if (a.startsWith('--')) {
      const k = a.slice(2), n = list[i + 1];
      const val = n !== undefined && !n.startsWith('--') ? (i++, n) : true;
      if (k === 'ref') (o.ref = o.ref || []).push(val); else o[k] = val;
    } else o._.push(a);
  }
  return o;
}

(async () => {
  const [op, ...rest] = process.argv.slice(2);
  const o = args(rest);
  if (op === 'estado') return estado();
  if (op === 'modelos') { const c = listaModelos(!!o.atualizar); return done({ ok: c.modelos.length > 0, ...c, escolhidos: MODELS(), padroes: { dificil: DEFAULTS.dificil, claro: DEFAULTS.claro, imagem: DEFAULTS.imagem }, error: c.erro }); }
  if (op === 'worker') return worker(o._[0]);
  if (['job', 'lista', 'aguardar', 'cancelar'].includes(op)) {
    if (op === 'job') return jobInfo(o._[0]);
    if (op === 'lista') return lista(o);
    if (op === 'cancelar') return cancelar(o._[0]);
    return aguardar(o._[0], +o['max-espera'] || 540);
  }
  const off = gate(); if (off) return done({ ok: false, desligado: true, error: off }, 3);
  if (op === 'delegar') return delegar(o);
  if (op === 'imagem') return imagem(o);
  if (op === 'ver') return ver(o);
  if (op === 'cota') return cota();
  done({ ok: false, error: 'uso: delegar | aguardar | job | lista | cancelar | imagem | ver | cota | estado | modelos' }, 1);
})().catch((e) => done({ ok: false, error: String(e && e.message || e) }, 1));
