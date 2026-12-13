// IA principal do chat em outra CLI (ChatGPT/Codex ou Antigravity) no lugar do Claude Code.
// O app conversa com este processo como conversa com o `claude -p --input-format stream-json`:
//   entrada (stdin): {"type":"user","message":{"role":"user","content": texto | blocos}}  e  {"type":"control_request","request":{"subtype":"interrupt"}}
//   saída (stdout): linhas no formato do Claude (system/init, stream_event, assistant, user/tool_result, result).
//
//   node chat-ponte.cjs --cli codex|agy --modelo ID [--esforco E] [--retomar ID] --prompt ARQ.md
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), readline = require('readline');

function args(argv) { const o = {}; for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a.startsWith('--')) { const v = argv[i + 1]; if (v === undefined || v.startsWith('--')) o[a.slice(2)] = true; else { o[a.slice(2)] = v; i++; } } } return o; }
const o = args(process.argv.slice(2));
const CLI = String(o.cli || ''), MODELO = String(o.modelo || ''), ESFORCO = o.esforco && o.esforco !== true ? String(o.esforco) : '';
let sessao = o.retomar && o.retomar !== true ? String(o.retomar) : '';
const NOME = { codex: 'ChatGPT (Codex)', agy: 'Antigravity' }[CLI] || CLI;
// Prompt de sistema já entregue a cada conversa (hash): numa rodada nova o app muda o prompt e ele vai de novo.
const DATA = process.env.PAPAYOTRON_DATA || path.join(process.env.APPDATA || '.', 'Papayotron');
const HASHES = path.join(DATA, 'chat-ponte-prompts.json');
const hashPrompt = () => { try { return require('crypto').createHash('sha1').update(fs.readFileSync(String(o.prompt))).digest('hex'); } catch { return ''; } };
const PROMPT_HASH = hashPrompt();
const jaEntregue = (id) => { try { return JSON.parse(fs.readFileSync(HASHES, 'utf8'))[id] === PROMPT_HASH; } catch { return false; } };
function marcarEntregue(id) { if (!id) return; let m = {}; try { m = JSON.parse(fs.readFileSync(HASHES, 'utf8')); } catch { } m[id] = PROMPT_HASH; try { fs.writeFileSync(HASHES, JSON.stringify(m)); } catch { } }
const lembrete = () => `\n\n[Papayotron: suas instruções de sistema estão em ${String(o.prompt).replace(/\\/g, '/')}; releia se tiver perdido o contexto.]`;
const envelope = (primeiro, t, atualizado) => primeiro
  ? preambulo() + (atualizado ? '\n\n(Estas instruções foram atualizadas pelo app nesta rodada: valem a partir de agora no lugar das anteriores.)' : '') + '\n\n---\n\nMensagem do usuário:\n\n' + t
  : t + lembrete();

const emit = (v) => process.stdout.write(JSON.stringify(v) + '\n');

// ---------------------------------------------------------------- contexto e condensação (o /compact de cada IA)
// O app manda a janela de Ajustes (200 mil...) em CLAUDE_CODE_AUTO_COMPACT_WINDOW; "auto" = sem a variável.
// Como no Claude, condensa ~33 mil antes da janela (reserva da resposta).
const JANELA_APP = +process.env.CLAUDE_CODE_AUTO_COMPACT_WINDOW || 0;
const LIMITE_CTX = JANELA_APP ? Math.max(30000, JANELA_APP - 33000) : 0;
const ehCompact = (t) => /^\/compact\b/i.test(String(t || '').trim());
// Informa ao app a janela da IA e onde ela condensa (o medidor de contexto deixa de usar os números do Claude).
const ctxInfo = (janela) => emit({ type: 'system', subtype: 'papayotron_ctx', engine: CLI, janela: janela || null, condensa_em: LIMITE_CTX || null });
const compactou = (trigger, pre, post) => emit({ type: 'system', subtype: 'compact_boundary', engine: CLI, compact_metadata: { trigger, pre_tokens: pre || 0, post_tokens: post == null ? null : post } });

// Codex: o tamanho real da conversa e as condensações ficam no rollout da thread (~/.codex/sessions/AAAA/MM/DD/rollout-*-<id>.jsonl).
// O "usage" do turn.completed soma todas as chamadas do turno: não serve para medir o contexto.
const CODEX_HOME = process.env.CODEX_HOME || path.join(os.homedir(), '.codex');
let rolloutArq = null;
function acharRollout(id) {
  if (!id) return null;
  if (rolloutArq && rolloutArq.includes(id) && fs.existsSync(rolloutArq)) return rolloutArq;
  const base = path.join(CODEX_HOME, 'sessions'), ult = (d) => { try { return fs.readdirSync(d).sort().reverse(); } catch { return []; } };
  let dias = 0;
  for (const a of ult(base)) for (const m of ult(path.join(base, a))) for (const d of ult(path.join(base, a, m))) {
    if (++dias > 90) return null;
    for (const f of ult(path.join(base, a, m, d))) if (f.endsWith('.jsonl') && f.includes(id)) return (rolloutArq = path.join(base, a, m, d, f));
  }
  return null;
}
const tamanho = (f) => { try { return fs.statSync(f).size; } catch { return 0; } };
function lerDesde(f, ini) {
  try {
    const fd = fs.openSync(f, 'r'), tam = fs.fstatSync(fd).size, n = Math.max(0, tam - ini), b = Buffer.alloc(n);
    fs.readSync(fd, b, 0, n, Math.min(ini, tam)); fs.closeSync(fd); return b.toString('utf8');
  } catch { return ''; }
}
// → { ctx, janela, comp: [{ pre, post }] }  (ctx = entrada da última chamada ao modelo = tamanho da conversa)
function analisarRollout(trecho, ctxAntes) {
  let ctx = null, janela = null, ultimo = ctxAntes || 0, pend = null; const comp = [];
  for (const l of trecho.split('\n')) {
    if (l.includes('"type":"compacted"')) { pend = { pre: ultimo, post: null }; comp.push(pend); continue; }
    if (!l.includes('"token_count"')) continue;
    let v; try { v = JSON.parse(l); } catch { continue; }
    const info = v.payload?.info; if (!info) continue;
    const lu = info.last_token_usage || {};
    janela = info.model_context_window || janela;
    const c = lu.input_tokens || lu.total_tokens || 0; // logo depois de condensar: entrada 0 e total = tamanho do resumo
    if (pend && pend.post == null) pend.post = c;
    if (c) { ultimo = c; ctx = c; }
  }
  return { ctx, janela, comp };
}
const killTree = (pid) => { try { cp.spawnSync('taskkill', ['/T', '/F', '/PID', String(pid)], { windowsHide: true }); } catch { } };
const texto = (t) => emit({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text: t }] } });
const resultado = (ok, t0, passos, res, extra = {}) => emit({ type: 'result', subtype: ok ? 'success' : 'error_during_execution', is_error: !ok, duration_ms: Date.now() - t0, num_turns: passos, result: res || '', ...extra });

// ---------------------------------------------------------------- onde estão as CLIs
function which(n) { try { return cp.execFileSync('where', [n], { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }).split(/\r?\n/).filter(Boolean)[0] || null; } catch { return null; } }
function codexJs() {
  const rel = ['node_modules', '@openai', 'codex', 'bin', 'codex.js'];
  const bases = [path.join(process.env.APPDATA || '', 'npm'), path.join(os.homedir(), 'AppData', 'Roaming', 'npm')];
  const w = which('codex'); if (w) bases.push(path.dirname(w));
  for (const b of bases) { const p = path.join(b, ...rel); if (fs.existsSync(p)) return p; }
  return null;
}
function agyPath() {
  const la = process.env.LOCALAPPDATA || '';
  try { for (const d of fs.readdirSync(path.join(la, 'Microsoft', 'WinGet', 'Packages'))) if (/^Google\.AntigravityCLI/i.test(d)) { const p = path.join(la, 'Microsoft', 'WinGet', 'Packages', d, 'agy.exe'); if (fs.existsSync(p)) return p; } } catch { }
  return which('agy');
}

// ---------------------------------------------------------------- prompt de sistema (vai na 1ª mensagem da conversa)
function preambulo() {
  let c = ''; try { c = fs.readFileSync(String(o.prompt), 'utf8'); } catch { }
  // Variáveis de ambiente viram caminhos literais (o shell da outra CLI pode ser o PowerShell, onde "$X" não expande).
  for (const k of ['PAPAYOTRON_AGENTES', 'PAPAYOTRON_GEMINI', 'PAPAYOTRON_GEMX']) if (process.env[k]) c = c.split('$' + k).join(process.env[k]).split('$env:' + k).join(process.env[k]);
  const home = os.homedir().replace(/\\/g, '/');
  return [
    '<instrucoes-do-papayotron>',
    `Você é a IA principal do Papayotron neste projeto, no lugar do Claude Code (o usuário escolheu ${NOME}). O texto abaixo é o seu prompt de sistema: siga-o durante toda a conversa, inclusive depois desta mensagem.`,
    'Adaptações porque você não é o Claude Code:',
    `- Não existe a ferramenta Skill. Quando mandarem usar ou abrir uma skill, leia o SKILL.md dela no disco: ${home}/.claude/skills/<nome>/SKILL.md; se não estiver lá, procure em ${home}/.claude/plugins/ (…/skills/<nome>/SKILL.md). As referências ficam na mesma pasta da skill.`,
    '- Memória do projeto: leia o CLAUDE.md (e o AGENTS.md, se houver) na raiz do projeto antes de começar.',
    `- Não existe a ferramenta Agent/Task. Todo agente e todo papel, inclusive os em Claude, vai pela ponte: node "${process.env.PAPAYOTRON_AGENTES || '$PAPAYOTRON_AGENTES'}" rodar --cli claude|agy|codex|opencode … (instruções da ponte abaixo). Respeite os limites de agentes por IA.`,
    '- AskUserQuestion e SendUserFile não existem: pergunte em texto com opções numeradas e mostre imagens com ![](caminho).',
    '- Responda em português do Brasil.',
    '---',
    c,
    '</instrucoes-do-papayotron>',
  ].join('\n');
}

// Reserva de uso definida pelo usuário (Ajustes › Modelos): consulta a ponte de agentes.
function reserva() {
  const ag = process.env.PAPAYOTRON_AGENTES; if (!ag) return '';
  try {
    const out = cp.execFileSync(process.execPath, [ag, 'reserva', '--cli', CLI, '--modelo', MODELO], { encoding: 'utf8', windowsHide: true, timeout: 60000, env: process.env });
    const l = out.split(/\r?\n/).filter((x) => x.startsWith('{')).pop(); return l ? JSON.parse(l).bloqueio || '' : '';
  } catch { return ''; }
}

function conteudo(msg) {
  const c = msg?.message?.content; const imgs = [];
  if (typeof c === 'string') return { t: c, imgs };
  const t = (c || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n');
  for (const b of c || []) if (b.type === 'image' && b.source?.data) {
    const ext = (b.source.media_type || 'image/png').split('/')[1].replace('jpeg', 'jpg');
    const f = path.join(os.tmpdir(), `papayotron-chat-${Date.now()}-${imgs.length}.${ext}`);
    try { fs.writeFileSync(f, Buffer.from(b.source.data, 'base64')); imgs.push(f); } catch { }
  }
  return { t, imgs };
}

// ---------------------------------------------------------------- ChatGPT / Codex: um `codex exec` por mensagem, retomando a conversa
function motorCodex() {
  const js = codexJs();
  const fila = []; let atual = null, turno = 0, primeiro = !sessao || !jaEntregue(sessao); const atualizado = !!sessao && primeiro;
  let ctxAtual = 0, janela = 0;
  if (sessao) {
    emit({ type: 'system', subtype: 'init', session_id: sessao, model: MODELO, engine: 'codex' });
    const f = acharRollout(sessao);
    if (f) { const r = analisarRollout(lerDesde(f, Math.max(0, tamanho(f) - 2e6)), 0); ctxAtual = r.ctx || 0; janela = r.janela || 0; }
  }
  ctxInfo(janela);
  // "Condensar agora" / mensagem /compact: o mesmo compact do Codex, pelo app-server (o `codex exec` não tem /compact).
  function compactar(m, t0) {
    if (!sessao) { texto('Ainda não há conversa do ChatGPT para condensar.'); resultado(true, t0, 0, ''); return proximo(); }
    const ch = cp.spawn(process.execPath, [js, 'app-server'], { cwd: process.cwd(), windowsHide: true, env: process.env });
    atual = { ch, t0, parado: false };
    let id = 0, buf = '', pre = ctxAtual, post = null, condensando = false, fim = false, erro = '';
    const send = (method, params) => { try { ch.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) + '\n'); } catch { } };
    const terminar = (ok, e) => {
      if (fim) return; fim = true; erro = e || '';
      if (ok) { compactou('manual', pre, post); if (post != null) ctxAtual = post; ctxInfo(janela); }
      else texto(`Não consegui condensar a conversa do ${NOME}: ${erro || 'erro'}`);
      resultado(ok, t0, 0, ok ? '' : erro);
      killTree(ch.pid);
    };
    const tempo = setTimeout(() => terminar(false, 'demorou mais de 10 min'), 600e3);
    ch.stdout.on('data', (d) => {
      buf += d; let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const l = buf.slice(0, i); buf = buf.slice(i + 1); if (!l.trim()) continue;
        let v; try { v = JSON.parse(l); } catch { continue; }
        if (v.id != null && v.error) { terminar(false, v.error.message || JSON.stringify(v.error)); continue; }
        if (v.id === 1) { try { ch.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'initialized' }) + '\n'); } catch { } send('thread/resume', { threadId: sessao, excludeTurns: true }); }
        else if (v.id === 2) send('thread/compact/start', { threadId: sessao });
        else if (v.method === 'thread/tokenUsage/updated') {
          const tu = v.params?.tokenUsage || {}; janela = tu.modelContextWindow || janela;
          if (condensando) post = tu.last?.totalTokens ?? post; else pre = tu.last?.inputTokens || pre;
        } else if (v.method === 'item/started' && v.params?.item?.type === 'contextCompaction') condensando = true;
        else if (v.method === 'turn/completed') { const t = v.params?.turn || {}; terminar(t.status === 'completed', t.error?.message || t.status); }
      }
    });
    let se = ''; ch.stderr.on('data', (d) => { se += d; });
    ch.on('close', () => {
      clearTimeout(tempo);
      const parado = atual?.parado; atual = null;
      if (!fim) { fim = true; if (!parado) texto(`Não consegui condensar a conversa do ${NOME}. ${se.trim().split('\n').slice(-2).join(' ')}`.trim()); resultado(false, t0, 0, parado ? 'interrompido' : 'parou'); }
      proximo();
    });
    send('initialize', { clientInfo: { name: 'papayotron', version: '0.1.0' } });
  }
  function proximo() {
    if (atual || !fila.length) return;
    const m = fila.shift(); turno++;
    const t0 = Date.now(); let passos = 0, ultimo = '', fim = false;
    emit({ type: 'user', message: { role: 'user', content: m.t } });
    if (!js) { texto('Codex CLI não encontrado. Instale com: npm i -g @openai/codex (Ajustes › Modelos).'); resultado(false, t0, 0, 'codex ausente'); return proximo(); }
    if (ehCompact(m.t)) return compactar(m, t0);
    const bloq = reserva();
    if (bloq) { texto(`${bloq} Não mandei esta mensagem para o ${NOME}. Troque a IA principal no topo do chat ou ajuste a reserva em Ajustes › Modelos.`); resultado(false, t0, 0, bloq); return proximo(); }
    const f0 = acharRollout(sessao), ini = f0 ? tamanho(f0) : 0;
    const opts = ['--json', '--skip-git-repo-check', '--dangerously-bypass-approvals-and-sandbox', '-m', MODELO];
    if (ESFORCO) opts.push('-c', `model_reasoning_effort=${ESFORCO}`);
    // Condensação automática no ponto de Ajustes (senão o Codex só condensa perto do fim da janela, e cada passo relê tudo).
    if (LIMITE_CTX) opts.push('-c', `model_auto_compact_token_limit=${LIMITE_CTX}`);
    for (const f of m.imgs) opts.push('-i', f);
    const a = sessao ? [js, 'exec', 'resume', ...opts, '--', sessao, '-'] : [js, 'exec', ...opts, '--', '-'];
    const ch = cp.spawn(process.execPath, a, { cwd: process.cwd(), windowsHide: true, env: process.env });
    atual = { ch, t0, parado: false };
    const entregou = primeiro;
    ch.stdin.end(envelope(primeiro, m.t, atualizado));
    primeiro = false;
    const idDe = (it) => `cx${turno}_${it.id}`;
    const vistos = new Set();
    const usoFerr = (it) => {
      if (vistos.has(it.id)) return; vistos.add(it.id); passos++;
      let name = it.type, input = {};
      if (it.type === 'command_execution') { name = 'Bash'; input = { command: String(it.command || '').replace(/^"[^"]*powershell\.exe"\s+-Command\s+/i, '').replace(/^'([\s\S]*)'$/, '$1') }; }
      else if (it.type === 'file_change') { name = 'Edit'; input = { file_path: (it.changes || []).map((x) => x.path).join(', ') }; }
      else if (it.type === 'mcp_tool_call') { name = `mcp__${it.server}__${it.tool}`; input = it.arguments || {}; }
      else if (it.type === 'web_search') { name = 'WebSearch'; input = { query: it.query || '' }; }
      emit({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'tool_use', id: idDe(it), name, input }] } });
    };
    const fimFerr = (it) => {
      usoFerr(it);
      const out = it.aggregated_output ?? (it.result ? JSON.stringify(it.result) : it.error ? String(it.error.message || it.error) : (it.changes || []).map((x) => `${x.kind} ${x.path}`).join('\n'));
      emit({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: idDe(it), content: String(out || '').slice(-3000), is_error: it.status === 'failed' || (it.exit_code != null && it.exit_code !== 0) }] } });
    };
    readline.createInterface({ input: ch.stdout }).on('line', (l) => {
      let v; try { v = JSON.parse(l); } catch { return; }
      if (v.type === 'thread.started') {
        if (!sessao || sessao !== v.thread_id) { sessao = v.thread_id; emit({ type: 'system', subtype: 'init', session_id: sessao, model: MODELO, engine: 'codex' }); }
      } else if (v.type === 'item.started' && v.item && v.item.type !== 'agent_message' && v.item.type !== 'reasoning' && v.item.type !== 'todo_list') usoFerr(v.item);
      else if (v.type === 'item.completed' && v.item) {
        const it = v.item;
        if (it.type === 'agent_message') { ultimo = it.text || ''; if (ultimo) texto(ultimo); }
        else if (it.type === 'error') texto('⚠ ' + (it.message || 'erro'));
        else if (it.type !== 'reasoning' && it.type !== 'todo_list') fimFerr(it);
      } else if (v.type === 'turn.completed') {
        fim = true; const u = v.usage || {};
        if (entregou) marcarEntregue(sessao);
        const f = acharRollout(sessao);
        if (f) {
          const r = analisarRollout(lerDesde(f, f === f0 ? ini : Math.max(0, tamanho(f) - 2e6)), ctxAtual);
          for (const c of r.comp) compactou('auto', c.pre, c.post);
          if (r.janela && r.janela !== janela) { janela = r.janela; ctxInfo(janela); }
          if (r.ctx) { ctxAtual = r.ctx; emit({ type: 'assistant', message: { role: 'assistant', content: [], usage: { input_tokens: r.ctx } } }); }
        }
        resultado(true, t0, passos, ultimo, { usage: u });
      } else if (v.type === 'turn.failed' || v.type === 'error') {
        fim = true; const e = v.error?.message || v.message || 'erro';
        texto(`Erro do ${NOME}: ${e}${/not supported when using Codex with a ChatGPT account/i.test(e) ? ' (atualize o Codex: Ajustes › Modelos › Atualizar CLI)' : ''}`);
        resultado(false, t0, passos, e);
      }
    });
    let se = ''; ch.stderr.on('data', (d) => { se += d; });
    ch.on('close', (code) => {
      const parado = atual?.parado; atual = null;
      if (!fim) {
        if (!parado) { const e = se.trim().split('\n').filter((x) => !/^WARNING|^- To |^- /.test(x)).slice(-3).join(' '); texto(`O ${NOME} parou sem terminar (código ${code}). ${e}`.trim()); }
        resultado(false, t0, passos, parado ? 'interrompido' : 'parou');
      }
      for (const f of m.imgs) fs.rm(f, () => { });
      proximo();
    });
  }
  return {
    enviar(m) { fila.push(m); proximo(); },
    interromper() { if (atual) { atual.parado = true; killTree(atual.ch.pid); } },
    fechar() { if (atual) killTree(atual.ch.pid); },
  };
}

// ---------------------------------------------------------------- Antigravity: um `agy` persistente em stream-json
function motorAgy() {
  const exe = agyPath();
  let ch = null, primeiro = !sessao || !jaEntregue(sessao), t0 = 0, passos = 0; const atualizado = !!sessao && primeiro;
  const fila = []; // mensagens mandadas ao agy e ainda não começadas/terminadas: { t, começou }
  const textos = new Map(), ferr = new Set();
  let ctxAtual = 0;
  ctxInfo(0);
  function abrir() {
    if (!exe) return false;
    const a = ['--input-format', 'stream-json', '--output-format', 'stream-json', '--model', MODELO, '--dangerously-skip-permissions', '--settings', JSON.stringify({ useG1Credits: false })];
    if (ESFORCO) a.push('--effort', ESFORCO);
    if (sessao) a.push('--conversation', sessao);
    a.push('-p=');
    ch = cp.spawn(exe, a, { cwd: process.cwd(), windowsHide: true, env: process.env });
    const meu = ch; let se = '';
    ch.stderr.on('data', (d) => { se += d; });
    readline.createInterface({ input: ch.stdout }).on('line', (l) => {
      let v; try { v = JSON.parse(l); } catch { return; }
      if (v.event === 'init') { sessao = v.conversation_id || sessao; if (entregueAgy) marcarEntregue(sessao); emit({ type: 'system', subtype: 'init', session_id: sessao, model: v.init?.model || MODELO, engine: 'agy' }); }
      else if (v.event === 'step_update') {
        const s = v.step_update || {}, k = s.step_index;
        if (s.step_type === 'user_input' && s.state === 'DONE') {
          const m = fila.find((x) => !x.comecou); if (m) { m.comecou = true; if (!m.interno) emit({ type: 'user', message: { role: 'user', content: m.t } }); }
          t0 = Date.now(); passos = 0; textos.clear(); ferr.clear();
        } else if (s.step_type === 'checkpoint' && s.state === 'DONE') {
          // /compact do Antigravity: resume a conversa num checkpoint. O tamanho novo só aparece na próxima resposta.
          const m = fila.find((x) => x.comecou);
          compactou(m && ehCompact(m.t) && !m.interno ? 'manual' : 'auto', ctxAtual, null); ctxAtual = 0;
        } else if (s.step_type === 'agent_response') {
          if (s.text_delta) { textos.set(k, (textos.get(k) || '') + s.text_delta); emit({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: s.text_delta } } }); }
          if (s.state === 'DONE') {
            const t = (textos.get(k) || '').trim(), u = s.usage || {};
            // tamanho da conversa = entrada nova + a que veio do cache
            if (u.input_tokens || u.cache_read_tokens) ctxAtual = (u.input_tokens || 0) + (u.cache_read_tokens || 0);
            emit({ type: 'assistant', message: { role: 'assistant', content: t ? [{ type: 'text', text: t }] : [], usage: { input_tokens: u.input_tokens || 0, cache_read_input_tokens: u.cache_read_tokens || 0 } } });
          }
        } else if (s.step_type === 'tool') {
          const id = `agy_${k}_${t0}`, info = s.tool_info || {}, p = info.parameters || {};
          if (!ferr.has(id)) {
            ferr.add(id); passos++;
            const tn = s.tool_name || info.name || 'ferramenta';
            let name = tn, input = p;
            if (/run_command/i.test(tn)) { name = 'Bash'; input = { command: p.CommandLine || p.command || '' }; }
            else if (/view_file|read_file/i.test(tn)) { name = 'Read'; input = { file_path: p.AbsolutePath || p.FilePath || p.path || '' }; }
            else if (/write_to_file|create_file/i.test(tn)) { name = 'Write'; input = { file_path: p.TargetFile || p.FilePath || p.path || '' }; }
            else if (/replace|edit/i.test(tn)) { name = 'Edit'; input = { file_path: p.TargetFile || p.FilePath || p.path || '' }; }
            emit({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'tool_use', id, name, input }] } });
          }
          if (s.state === 'DONE' || s.state === 'ERROR') emit({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content: String(info.output || info.error || '').slice(-3000), is_error: s.state === 'ERROR' }] } });
        }
      } else if (v.event === 'result') {
        const r = v.result || {}; const ok = r.status === 'SUCCESS';
        const i = fila.findIndex((x) => x.comecou); const m = i >= 0 ? fila.splice(i, 1)[0] : null;
        if (m?.interno) return; // condensação automática pedida pela ponte: o app já recebeu o fim da rodada
        if (!ok) texto(`Erro do ${NOME}: ${r.error || r.finished_reason || 'falhou'}`);
        emit({ type: 'result', subtype: ok ? 'success' : 'error_during_execution', is_error: !ok, duration_ms: Math.round((r.duration_seconds || 0) * 1000), num_turns: passos || r.num_turns || 0, result: r.response || r.error || '', usage: r.usage });
        // O agy não tem ajuste de quando condensar: a ponte pede o /compact dele no ponto de Ajustes, com a fila vazia.
        if (ok && LIMITE_CTX && ctxAtual > LIMITE_CTX && !fila.length && ch) { const c = { t: '/compact', imgs: [], interno: true }; fila.push(c); mandar(c); }
      }
    });
    ch.on('close', (code) => {
      if (meu !== ch) return; // reiniciado por interrupção
      ch = null;
      const m = fila.find((x) => x.comecou);
      if (m) { fila.splice(fila.indexOf(m), 1); if (!m.interno) { texto(`O ${NOME} parou (código ${code}). ${se.trim().split('\n').slice(-2).join(' ')}`.trim()); resultado(false, t0 || Date.now(), passos, 'parou'); } }
      if (fila.length) { abrir(); for (const x of fila) mandar(x); }
    });
    return true;
  }
  let entregueAgy = false;
  function mandar(m) {
    // /compact vai puro (é comando do agy; texto junto viraria instrução da condensação).
    if (ehCompact(m.t)) { ch.stdin.write(JSON.stringify({ event: 'user', message: { role: 'user', content: '/compact' } }) + '\n'); return; }
    const t = envelope(primeiro, m.t, atualizado); if (primeiro) { entregueAgy = true; marcarEntregue(sessao); } primeiro = false;
    ch.stdin.write(JSON.stringify({ event: 'user', message: { role: 'user', content: t } }) + '\n');
  }
  return {
    enviar(m) {
      const bloq = ehCompact(m.t) ? '' : reserva();
      if (bloq) { const t = Date.now(); emit({ type: 'user', message: { role: 'user', content: m.t } }); texto(`${bloq} Não mandei esta mensagem para o ${NOME}. Troque a IA principal no topo do chat ou ajuste a reserva em Ajustes › Modelos.`); return resultado(false, t, 0, bloq); }
      if (!ch && !abrir()) { const t = Date.now(); emit({ type: 'user', message: { role: 'user', content: m.t } }); texto('Antigravity CLI (agy) não encontrado. Instale com: winget install Google.AntigravityCLI'); return resultado(false, t, 0, 'agy ausente'); }
      if (m.imgs.length) m.t += '\n\n(Imagens anexadas: ' + m.imgs.join(', ') + ')';
      fila.push(m); mandar(m);
    },
    interromper() {
      if (!ch) return;
      const velho = ch; ch = null; killTree(velho.pid);
      const m = fila.find((x) => x.comecou); if (m) { fila.splice(fila.indexOf(m), 1); if (!m.interno) resultado(false, t0 || Date.now(), passos, 'interrompido'); }
      for (const x of fila) x.comecou = false;
      if (fila.length) { abrir(); for (const x of fila) mandar(x); }
    },
    fechar() { if (ch) killTree(ch.pid); },
  };
}

// ---------------------------------------------------------------- laço principal
const motor = CLI === 'codex' ? motorCodex() : CLI === 'agy' ? motorAgy() : null;
if (!motor) { emit({ type: 'result', subtype: 'error_during_execution', is_error: true, result: 'IA principal desconhecida: ' + CLI }); process.exit(1); }
readline.createInterface({ input: process.stdin }).on('line', (l) => {
  let v; try { v = JSON.parse(l); } catch { return; }
  if (v.type === 'user') motor.enviar(conteudo(v));
  else if (v.type === 'control_request' && v.request?.subtype === 'interrupt') { motor.interromper(); emit({ type: 'control_response', response: { subtype: 'success', request_id: v.request_id } }); }
}).on('close', () => { motor.fechar(); setTimeout(() => process.exit(0), 300); });
