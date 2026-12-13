// Limite de agentes Claude ao mesmo tempo (Ajustes › Modelos › Agentes por sessão).
// Hooks do Claude Code passados pelo app com --settings em cada sessão:
//   PreToolUse (Agent|Task)  → node limite-agentes.cjs pre    (nega acima do máximo)
//   SubagentStart            → node limite-agentes.cjs start
//   SubagentStop             → node limite-agentes.cjs stop
// Conta os subagentes vivos desta sessão + os agentes Claude da ponte (agentes.cjs --cli claude).
// O máximo é lido do settings.json na hora, então mudar nos Ajustes vale sem reiniciar.
const fs = require('fs'), path = require('path');

const DATA = process.env.PAPAYOTRON_DATA || path.join(process.env.APPDATA || '.', 'Papayotron');
const DIR = path.join(DATA, 'agentes', 'claude-ativos');
const readJ = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const alive = (pid) => { if (!pid) return false; try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const sleepSync = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

// Vazio = padrão (4); 0 = sem limite.
function maxClaude() {
  const s = readJ(path.join(DATA, 'settings.json')) || {};
  const v = s.limites_agentes?.claude?.max;
  if (v === undefined || v === null || v === '') return 4;
  return +v > 0 ? +v : 0;
}
// Reserva de uso do Claude (o app grava o último uso visto em uso-claude.json).
function reservaClaude() {
  const s = readJ(path.join(DATA, 'settings.json')) || {}, lim = s.limites_uso?.claude || {};
  const u = readJ(path.join(DATA, 'uso-claude.json'));
  if (!u || Date.now() - (u.em || 0) > 30 * 60e3) return '';
  if (+lim.semana > 0 && u.semana != null && u.semana >= +lim.semana) return `o uso semanal do Claude está em ${Math.round(u.semana)}% e a reserva para em ${lim.semana}%`;
  if (+lim.cinco > 0 && u.cinco != null && u.cinco >= +lim.cinco) return `o uso de 5 horas do Claude está em ${Math.round(u.cinco)}% e a reserva para em ${lim.cinco}%`;
  return '';
}
// Agentes Claude rodando pela ponte (contam no mesmo limite).
function ponteClaude() {
  const jobs = path.join(DATA, 'agentes', 'jobs');
  let n = 0;
  try { for (const f of fs.readdirSync(jobs)) if (f.endsWith('.json')) { const j = readJ(path.join(jobs, f)); if (j && j.cli === 'claude' && j.estado === 'rodando' && alive(j.workerPid)) n++; } } catch { }
  return n;
}

// Trava simples por pasta (vários hooks chegam juntos quando a IA lança agentes em paralelo).
function comTrava(fn) {
  fs.mkdirSync(DIR, { recursive: true });
  const lock = path.join(DIR, '.trava');
  for (let i = 0; i < 200; i++) {
    try { fs.mkdirSync(lock); break; } catch {
      try { if (Date.now() - fs.statSync(lock).mtimeMs > 10000) fs.rmdirSync(lock); } catch { }
      sleepSync(25);
    }
  }
  try { return fn(); } finally { try { fs.rmdirSync(lock); } catch { } }
}

let entrada = '';
process.stdin.on('data', (c) => (entrada += c)).on('end', () => {
  let d = {}; try { d = JSON.parse(entrada || '{}'); } catch { }
  const op = process.argv[2];
  const sid = String(d.session_id || 'sem-sessao').replace(/[^\w-]/g, '');
  const arq = path.join(DIR, sid + '.json');
  const agora = Date.now();
  const saida = comTrava(() => {
    const st = readJ(arq) || { ativos: {}, pendentes: {} };
    // Limpeza: agente sem fim há mais de 3 h, ou lançado e não começou em 2 min.
    for (const [k, t] of Object.entries(st.ativos)) if (agora - t > 3 * 3600e3) delete st.ativos[k];
    for (const [k, t] of Object.entries(st.pendentes)) if (agora - t > 120e3) delete st.pendentes[k];
    let out = null;
    if (op === 'pre') {
      const max = maxClaude();
      const vivos = Object.keys(st.ativos).length + Object.keys(st.pendentes).length + ponteClaude();
      const res = reservaClaude();
      if (res) {
        out = { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny',
          permissionDecisionReason: `Reserva de uso do Papayotron: ${res}. Não lance mais agentes Claude; faça a parte essencial você mesmo, com economia, ou deixe para depois.` } };
      } else if (max && vivos >= max) {
        out = { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny',
          permissionDecisionReason: `Limite do Papayotron: no máximo ${max} agente(s) Claude ao mesmo tempo, e ${vivos} já estão rodando. Espere um terminar (ou faça esta parte você mesmo) e lance de novo depois; não tente contornar o limite.` } };
      } else st.pendentes[d.tool_use_id || 'p' + agora] = agora;
    } else if (op === 'start') {
      const k = Object.entries(st.pendentes).sort((a, b) => a[1] - b[1])[0];
      if (k) delete st.pendentes[k[0]];
      if (d.agent_id) st.ativos[d.agent_id] = agora;
    } else if (op === 'stop') {
      if (d.agent_id) delete st.ativos[d.agent_id];
    }
    fs.writeFileSync(arq, JSON.stringify(st));
    return out;
  });
  if (saida) process.stdout.write(JSON.stringify(saida));
  process.exit(0);
});
