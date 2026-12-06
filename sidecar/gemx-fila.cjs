// Fila única do GEM-X (mocap por vídeo) para o Papayotron: a IA (pelo Bash) e o usuário (aba Mídia)
// passam por aqui. Garante UM vídeo por vez no PC inteiro, prioridade baixa, VRAM livre antes de começar,
// trecho de no máximo 120 quadros por chamada e o servidor desligado no fim (libera a VRAM).
//
//   node gemx-fila.cjs enviar VIDEO -o SAIDA.glb [--start S] [--duration D] [--fps N] [--quem ia|manual]
//                      [--projeto PASTA] [--nao-esperar] [--max-espera SEG] [--manter-servidor]
//   node gemx-fila.cjs aguardar ID [--max-espera SEG]
//   node gemx-fila.cjs job ID            (estado + últimas linhas do log)
//   node gemx-fila.cjs status            (instalação, fila, servidor, VRAM)
//   node gemx-fila.cjs cancelar ID | parar
//
// A última linha do stdout é sempre um JSON. Progresso vai para o stderr.
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), http = require('http');

const DATA = process.env.PAPAYOTRON_DATA || path.join(process.env.APPDATA || '.', 'Papayotron');
const Q = path.join(DATA, 'gemx-fila'), JOBS = path.join(Q, 'jobs'), LOCK = path.join(Q, 'rodando.lock');
fs.mkdirSync(JOBS, { recursive: true });
const MAX_FRAMES = 120, MIN_FPS = 15;
// Medido na RTX 3050 (2026-11-16): pico de ~3,9 GB do GEM-X acima do uso de base. Margem de ~400 MB.
const MIN_VRAM = +(process.env.GEMX_MIN_VRAM_MB || 4300);
const THREADS = Math.max(1, Math.min(8, +(process.env.GEMX_THREADS || 6)));
const EXES = ['gemx-demo.exe', 'gemx-pipeline.exe', 'sam3d-body-infer.exe'];

const say = (m) => process.stderr.write(`[fila] ${m}\n`);
const done = (v, code = 0) => { process.stdout.write('\n' + JSON.stringify(v) + '\n'); process.exit(code); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const readJ = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
// No Windows o rename falha às vezes (EPERM/EBUSY) se outro processo está lendo: tenta de novo; nunca derruba o worker.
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

function gemxDir() {
  const home = process.env.USERPROFILE || '';
  const cands = [process.env.GEMX_DIR, 'D:\\ferramentas\\gem-x', path.join(home, 'ferramentas', 'gem-x')].filter(Boolean);
  return cands.find((d) => fs.existsSync(path.join(d, 'gemx.json'))) || null;
}
function pythonOf(dir) {
  try {
    const m = /"([^"]+python\.exe)"/i.exec(fs.readFileSync(path.join(dir, 'gemx-mocap.cmd'), 'utf8'));
    if (m && fs.existsSync(m[1])) return m[1];
  } catch { }
  const own = path.join(dir, 'msys64', 'ucrt64', 'bin', 'python.exe');
  return fs.existsSync(own) ? own : 'python';
}
// Cópia do gemx.json com menos threads de CPU (o padrão do instalador é 8 de 12).
function runConfig(dir) {
  const cfg = readJ(path.join(dir, 'gemx.json'));
  const cmd = cfg.server_command || [];
  const i = cmd.indexOf('--threads'); if (i >= 0) cmd[i + 1] = String(THREADS);
  if (cfg.benchmark && cfg.benchmark.length > 4) cfg.benchmark[4] = String(THREADS);
  const f = path.join(Q, 'gemx-run.json'); writeJ(f, cfg); return { file: f, cfg };
}
function serverUp(url) {
  return new Promise((res) => {
    const r = http.get((url || 'http://127.0.0.1:8098') + '/', { timeout: 2500 }, (x) => { x.resume(); res(x.statusCode === 200); });
    r.on('error', () => res(false)); r.on('timeout', () => { r.destroy(); res(false); });
  });
}
function vramFree() {
  try {
    const out = cp.execFileSync('nvidia-smi', ['--query-gpu=memory.free,memory.total', '--format=csv,noheader,nounits'], { encoding: 'utf8', windowsHide: true, timeout: 10000 });
    const [free, total] = out.trim().split('\n')[0].split(',').map((s) => +s.trim());
    return { free, total };
  } catch { return null; }
}
function stopServer() {
  for (const exe of EXES) { try { cp.execFileSync('taskkill', ['/IM', exe, '/F'], { stdio: 'ignore', windowsHide: true }); } catch { } }
}
// O servidor guarda os quadros de cada trabalho (~150 MB por 120 quadros). Com ele parado,
// mantém só os 8 mais recentes (o inference.log de cada um serve para depurar) e o histórico da fila.
function pruneServerJobs(dir) {
  try {
    const cmd = (readJ(path.join(dir, 'gemx.json')) || {}).server_command || [];
    const at = cmd.indexOf('--data');
    if (at < 0) return;
    const data = cmd[at + 1];
    if (!data || !fs.existsSync(data) || path.resolve(data).length < 8) return;
    const subs = fs.readdirSync(data, { withFileTypes: true }).filter((d) => d.isDirectory())
      .map((d) => ({ p: path.join(data, d.name), t: fs.statSync(path.join(data, d.name)).mtimeMs })).sort((a, b) => b.t - a.t);
    for (const s of subs.slice(8)) fs.rmSync(s.p, { recursive: true, force: true });
  } catch { }
  try {
    const old = fs.readdirSync(JOBS).filter((f) => f.endsWith('.json')).map((f) => path.join(JOBS, f))
      .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs).slice(60);
    for (const f of old) { const j = readJ(f); if (j && j.estado !== 'fila' && j.estado !== 'rodando') { fs.rmSync(f, { force: true }); fs.rmSync(f.replace(/\.json$/, '.log'), { force: true }); } }
  } catch { }
}
function jobs() {
  return fs.readdirSync(JOBS).filter((f) => f.endsWith('.json')).map((f) => readJ(path.join(JOBS, f))).filter(Boolean)
    .sort((a, b) => a.criado - b.criado);
}
// Trabalho que ficou "na fila"/"rodando" com o worker morto (PC reiniciou, processo morto) vira falha.
function sweep() {
  for (const j of jobs()) if ((j.estado === 'fila' || j.estado === 'rodando') && j.workerPid && !alive(j.workerPid)) {
    j.estado = 'falhou'; j.erro = j.erro || 'O processo da fila parou no meio (PC reiniciado ou processo encerrado).'; writeJ(jobFile(j.id), j);
  }
}
function ffprobe(cfg, video) {
  const out = cp.execFileSync(cfg.ffprobe || 'ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=avg_frame_rate,r_frame_rate:format=duration', '-of', 'json', video], { encoding: 'utf8', windowsHide: true });
  const j = JSON.parse(out), s = j.streams[0] || {};
  const rate = (t) => { const [n, d] = String(t || '0/0').split('/').map(Number); return d ? n / d : 0; };
  return { fps: rate(s.avg_frame_rate) || rate(s.r_frame_rate) || 30, dur: +(j.format && j.format.duration) || 0 };
}
function args(list) {
  const o = { _: [] };
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (a === '-o' || a === '--output') o.o = list[++i];
    else if (a.startsWith('--')) { const k = a.slice(2); const n = list[i + 1]; if (n !== undefined && !n.startsWith('--')) { o[k] = n; i++; } else o[k] = true; }
    else o._.push(a);
  }
  return o;
}

// ------------------------------------------------------------------ comandos

async function enviar(o) {
  const dir = gemxDir();
  if (!dir) return done({ ok: false, error: 'GEM-X não instalado. Instale em Papayotron > Ajustes > Mocap por vídeo.' }, 1);
  const video = path.resolve(o._[0] || '');
  if (!o._[0] || !fs.existsSync(video)) return done({ ok: false, error: 'vídeo não encontrado: ' + video }, 1);
  const out = path.resolve(o.o || video.replace(/\.[^.\\/]+$/, '') + '.glb');
  const { cfg } = runConfig(dir);
  let info; try { info = ffprobe(cfg, video); } catch (e) { return done({ ok: false, error: 'ffprobe falhou: ' + String(e.message || e).slice(0, 300) }, 1); }
  const start = +o.start || 0;
  const dur = +o.duration || Math.max(0, info.dur - start);
  let fps = +o.fps || Math.min(info.fps, 30);
  // Uma chamada = uma parte de até 120 quadros. Se passar, baixa o fps até 15; abaixo disso, recusa.
  if (dur * fps > MAX_FRAMES - 1) {
    const fit = Math.floor(((MAX_FRAMES - 1) / dur) * 100) / 100;
    if (fit < MIN_FPS) return done({ ok: false, error: `Trecho de ${dur.toFixed(1)} s passa de ${MAX_FRAMES} quadros mesmo a ${MIN_FPS} fps (máximo ~${(MAX_FRAMES / MIN_FPS).toFixed(0)} s por chamada). Recorte com --start e --duration (ex.: --duration 4) e mande cada trecho numa chamada.` }, 1);
    say(`trecho de ${dur.toFixed(1)} s: fps reduzido de ${fps} para ${fit} para caber em ${MAX_FRAMES} quadros`);
    fps = fit;
  }
  const id = Date.now().toString(36) + '-' + process.pid;
  const job = {
    id, estado: 'fila', criado: Date.now(), video, saida: out, start, duration: +o.duration || 0, fps,
    quem: o.quem || (process.env.PAPAYOTRON ? 'ia' : 'manual'), projeto: o.projeto || process.cwd(),
    manterServidor: !!o['manter-servidor'], dir,
  };
  writeJ(jobFile(id), job);
  fs.writeFileSync(logFile(id), '');
  // O trabalho roda num processo separado: sobrevive ao fim desta chamada (timeout do Bash, app fechado).
  const w = cp.spawn(process.execPath, [__filename, 'worker', id], { detached: true, stdio: 'ignore', windowsHide: true, env: process.env });
  try { os.setPriority(w.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { }
  job.workerPid = w.pid; writeJ(jobFile(id), job); w.unref();
  if (o['nao-esperar']) return done({ ok: true, id, pendente: true });
  return aguardar(id, +o['max-espera'] || 540);
}

async function aguardar(id, maxS) {
  const t0 = Date.now(); let shown = 0, last = '';
  while (true) {
    const j = readJ(jobFile(id));
    if (!j) return done({ ok: false, error: 'trabalho não encontrado: ' + id }, 1);
    try { const txt = fs.readFileSync(logFile(id), 'utf8'); if (txt.length > shown) { process.stderr.write(txt.slice(shown)); shown = txt.length; } } catch { }
    if (j.estado === 'feito') return done({ ok: true, id, ...j.resultado });
    if (j.estado === 'falhou' || j.estado === 'cancelado') return done({ ok: false, id, error: j.erro || j.estado }, 2);
    if (j.estado === 'fila' && j.workerPid && !alive(j.workerPid)) { sweep(); continue; }
    if (j.estado !== last) { last = j.estado; if (j.estado === 'fila') say(`na fila (${jobs().filter((x) => x.estado === 'fila' && x.criado < j.criado).length} na frente, ${jobs().some((x) => x.estado === 'rodando') ? 'um rodando' : 'nenhum rodando'})`); }
    if ((Date.now() - t0) / 1000 > maxS) return done({ ok: false, id, pendente: true, estado: j.estado, error: `Ainda processando. Rode de novo para continuar esperando: node "${__filename.replace(/\\/g, '/')}" aguardar ${id}` }, 5);
    await sleep(2000);
  }
}

async function worker(id) {
  try { os.setPriority(0, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { }
  const log = (m) => { try { fs.appendFileSync(logFile(id), m.endsWith('\n') ? m : m + '\n'); } catch { } };
  const upd = (patch) => { try { const j = { ...readJ(jobFile(id)), ...patch }; writeJ(jobFile(id), j); return j; } catch { return patch; } };
  let job = readJ(jobFile(id));
  // 1) Vez na fila: o mais antigo esperando e a trava livre.
  while (true) {
    job = readJ(jobFile(id));
    if (!job || job.estado === 'cancelado') return;
    sweep();
    const ahead = jobs().filter((x) => x.estado === 'fila' && x.criado < job.criado && alive(x.workerPid));
    if (!ahead.length) {
      try { const fd = fs.openSync(LOCK, 'wx'); fs.writeSync(fd, JSON.stringify({ id, pid: process.pid })); fs.closeSync(fd); break; }
      catch { const l = readJ(LOCK); if (!l || !alive(l.pid)) { try { fs.unlinkSync(LOCK); } catch { } continue; } }
    }
    await sleep(3000);
  }
  const release = () => { try { const l = readJ(LOCK); if (l && l.id === id) fs.unlinkSync(LOCK); } catch { } };
  process.on('exit', release);
  try {
    const dir = job.dir || gemxDir();
    const { file, cfg } = runConfig(dir);
    // 2) VRAM: o GEM-X (SAM3D Body em F32) usa ~3,9 GB. Se o servidor já está no ar, ele já tem a memória dele.
    if (cfg.backend === 'Vulkan' && !(await serverUp(cfg.server))) {
      const t0 = Date.now();
      while (true) {
        const v = vramFree();
        if (!v || v.free >= MIN_VRAM) break;
        if (readJ(jobFile(id)).estado === 'cancelado') return;
        upd({ etapa: `esperando VRAM livre (${v.free} de ${MIN_VRAM} MB)` });
        if ((Date.now() - t0) > 15 * 60e3) throw new Error(`Pouca VRAM livre (${v.free} MB; precisa de ~${MIN_VRAM} MB) por 15 min. Feche o jogo, o Godot, o Blender ou abas pesadas do navegador e tente de novo.`);
        log(`[fila] VRAM livre ${v.free} MB, preciso de ~${MIN_VRAM} MB: aguardando (feche jogos, Godot, Blender)`);
        await sleep(20000);
      }
    }
    upd({ estado: 'rodando', iniciado: Date.now(), etapa: 'iniciando', workerPid: process.pid });
    log(`[fila] começando: ${path.basename(job.video)} (${THREADS} threads, prioridade baixa)`);
    const py = pythonOf(dir);
    const a = [path.join(dir, 'gemx_mocap.py'), job.video, '-o', job.saida, '--config', file, '--max-parts', '1', '--fps', String(job.fps)];
    if (job.start) a.push('--start', String(job.start));
    if (job.duration) a.push('--duration', String(job.duration));
    fs.mkdirSync(path.dirname(job.saida), { recursive: true });
    const child = cp.spawn(py, a, { windowsHide: true, cwd: dir });
    upd({ pyPid: child.pid });
    let stdout = '';
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => {
      const s = String(d); log(s.trimEnd());
      const m = s.trim().split('\n').pop().replace(/^\[gemx\]\s*/, '').trim(); if (m) upd({ etapa: m.slice(0, 120) });
    });
    const code = await new Promise((r) => child.on('close', r));
    if (readJ(jobFile(id)).estado === 'cancelado') return;
    const line = stdout.trim().split('\n').filter((l) => l.startsWith('{')).pop();
    const res = line ? JSON.parse(line) : { ok: false, error: `gemx_mocap saiu com código ${code} sem resultado` };
    if (res.ok) upd({ estado: 'feito', fim: Date.now(), etapa: 'pronto', resultado: { saida: job.saida, ...res } });
    else upd({ estado: 'falhou', fim: Date.now(), erro: res.error || 'falhou', resultado: res });
    log(res.ok ? `[fila] pronto: ${job.saida}` : `[fila] falhou: ${res.error}`);
  } catch (e) {
    upd({ estado: 'falhou', fim: Date.now(), erro: String(e.message || e) });
    log('[fila] falhou: ' + String(e.message || e));
  } finally {
    // 3) Ninguém esperando: desliga o servidor e os workers (devolve a VRAM e a RAM ao PC).
    const j = readJ(jobFile(id)) || {};
    const waiting = jobs().some((x) => x.estado === 'fila' && x.id !== id && alive(x.workerPid));
    if (!waiting && !j.manterServidor) { stopServer(); log('[fila] servidor do GEM-X desligado (VRAM liberada)'); pruneServerJobs(j.dir || gemxDir()); }
    release();
  }
}

async function status() {
  sweep();
  const dir = gemxDir(), cfg = dir ? readJ(path.join(dir, 'gemx.json')) : null;
  const all = jobs();
  done({
    ok: true, instalado: !!dir, dir, backend: cfg && cfg.backend, threads: THREADS, minVram: MIN_VRAM,
    servidor: cfg ? await serverUp(cfg.server) : false, vram: vramFree(),
    ativos: all.filter((j) => j.estado === 'fila' || j.estado === 'rodando'),
    recentes: all.filter((j) => !(j.estado === 'fila' || j.estado === 'rodando')).slice(-15).reverse(),
  });
}

function jobInfo(id) {
  const j = readJ(jobFile(id));
  if (!j) return done({ ok: false, error: 'trabalho não encontrado' }, 1);
  let tail = ''; try { tail = fs.readFileSync(logFile(id), 'utf8').split('\n').slice(-12).join('\n'); } catch { }
  done({ ok: true, job: j, log: tail });
}

function cancelar(id) {
  const j = readJ(jobFile(id));
  if (!j) return done({ ok: false, error: 'trabalho não encontrado' }, 1);
  if (j.estado !== 'fila' && j.estado !== 'rodando') return done({ ok: true, job: j });
  const wasRunning = j.estado === 'rodando';
  j.estado = 'cancelado'; j.erro = 'cancelado pelo usuário'; j.fim = Date.now(); writeJ(jobFile(id), j);
  for (const pid of [j.pyPid, j.workerPid]) if (pid && alive(pid)) { try { cp.execFileSync('taskkill', ['/T', '/F', '/PID', String(pid)], { stdio: 'ignore', windowsHide: true }); } catch { } }
  if (wasRunning) { stopServer(); try { fs.unlinkSync(LOCK); } catch { } }
  done({ ok: true, job: j });
}

(async () => {
  const [op, ...rest] = process.argv.slice(2);
  const o = args(rest);
  if (op === 'enviar') return enviar(o);
  if (op === 'aguardar') return aguardar(o._[0], +o['max-espera'] || 540);
  if (op === 'worker') return worker(o._[0]);
  if (op === 'status') return status();
  if (op === 'job') return jobInfo(o._[0]);
  if (op === 'cancelar') return cancelar(o._[0]);
  if (op === 'limpar') { if (jobs().some((j) => j.estado === 'rodando')) return done({ ok: false, error: 'há um trabalho rodando' }, 1); pruneServerJobs(gemxDir()); return done({ ok: true }); }
  if (op === 'parar') { stopServer(); try { fs.unlinkSync(LOCK); } catch { } return done({ ok: true }); }
  done({ ok: false, error: 'uso: enviar | aguardar | job | status | cancelar | parar' }, 1);
})().catch((e) => done({ ok: false, error: String(e && e.message || e) }, 1));
