// IA principal do chat em outra CLI (ChatGPT/Codex ou Antigravity) no lugar do Claude Code.
// O app conversa com este processo como conversa com o `claude -p --input-format stream-json`
// (Codex pelo `codex app-server`, Antigravity pelo `agy` em stream-json):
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

// ---------------------------------------------------------------- ChatGPT / Codex: um `codex app-server` por sessão
// JSON-RPC no stdin/stdout. Uma mensagem com o turno em andamento entra na hora (turn/steer), como no Claude;
// /compact usa thread/compact/start; Interromper usa turn/interrupt. O tamanho da conversa vem de thread/tokenUsage/updated.
function motorCodex() {
  const js = codexJs();
  let ch = null, buf = '', rid = 0, pronto = false, abrindo = false;
  const espera = new Map(); // id do pedido → callback(resposta)
  const fila = []; // mensagens esperando um turno começar: { t, imgs, compact }
  let turno = null; // { id, t0, passos, ultimo, entregou, compact, pre, post, m }
  let primeiro = !sessao || !jaEntregue(sessao); const atualizado = !!sessao && primeiro;
  let ctxAtual = 0, janela = 0;
  if (sessao) emit({ type: 'system', subtype: 'init', session_id: sessao, model: MODELO, engine: 'codex' });
  ctxInfo(0);

  const pedir = (method, params, cb) => { const id = ++rid; if (cb) espera.set(id, cb); try { ch.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); } catch { } return id; };
  const avisar = (method, params) => { try { ch.stdin.write(JSON.stringify({ jsonrpc: '2.0', method, ...(params ? { params } : {}) }) + '\n'); } catch { } };
  const responder = (id, result) => { try { ch.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, result }) + '\n'); } catch { } };
  const erroDe = (r) => r?.error?.message || (r?.error ? JSON.stringify(r.error) : '');
  const dica = (e) => (/not supported when using Codex with a ChatGPT account/i.test(e) ? ' (atualize o Codex: Ajustes › Modelos › Atualizar CLI)' : '');
  const entrada = (t, imgs) => [{ type: 'text', text: t, text_elements: [] }, ...imgs.map((p) => ({ type: 'localImage', path: p }))];
  // Mesmo modo do `codex exec --dangerously-bypass-approvals-and-sandbox`: sem pedir aprovação, sem sandbox.
  const opcoes = () => ({ model: MODELO, approvalPolicy: 'never', sandbox: 'danger-full-access', cwd: process.cwd(),
    config: LIMITE_CTX ? { model_auto_compact_token_limit: LIMITE_CTX } : null });

  function abrir() {
    if (ch || abrindo) return;
    if (!js) { while (fila.length) { const m = fila.shift(), t0 = Date.now(); emit({ type: 'user', message: { role: 'user', content: m.t } }); texto('Codex CLI não encontrado. Instale com: npm i -g @openai/codex (Ajustes › Modelos).'); resultado(false, t0, 0, 'codex ausente'); } return; }
    abrindo = true; pronto = false; buf = '';
    ch = cp.spawn(process.execPath, [js, 'app-server'], { cwd: process.cwd(), windowsHide: true, env: process.env });
    const meu = ch; let se = '';
    ch.stderr.on('data', (d) => { se += d; if (se.length > 20000) se = se.slice(-8000); });
    ch.stdout.on('data', (d) => {
      buf += d; let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const l = buf.slice(0, i); buf = buf.slice(i + 1); if (!l.trim()) continue;
        let v; try { v = JSON.parse(l); } catch { continue; }
        if (v.id != null && v.method) { pedidoDoServidor(v); continue; }
        if (v.id != null) { const cb = espera.get(v.id); espera.delete(v.id); cb?.(v); continue; }
        if (v.method) notificacao(v.method, v.params || {});
      }
    });
    ch.on('close', (code) => {
      if (meu !== ch) return;
      ch = null; pronto = false; abrindo = false;
      for (const cb of espera.values()) cb({ error: { message: 'o Codex fechou' } }); espera.clear();
      if (turno) {
        const t = turno; turno = null;
        if (!t.parado) texto(`O ${NOME} parou sem terminar (código ${code}). ${se.trim().split('\n').filter((x) => !/^WARNING|^- /.test(x)).slice(-2).join(' ')}`.trim());
        resultado(false, t.t0, t.passos, t.parado ? 'interrompido' : 'parou');
      }
      if (fila.length) abrir();
    });
    pedir('initialize', { clientInfo: { name: 'papayotron', version: '0.1.0' } }, (r) => {
      if (erroDe(r)) return falhaAbrir(erroDe(r));
      avisar('initialized');
      const ok = (r2) => {
        if (erroDe(r2)) return falhaAbrir(erroDe(r2));
        const id = r2.result?.thread?.id;
        if (id && id !== sessao) { sessao = id; emit({ type: 'system', subtype: 'init', session_id: sessao, model: MODELO, engine: 'codex' }); }
        pronto = true; abrindo = false; proximo();
      };
      if (sessao) pedir('thread/resume', { threadId: sessao, excludeTurns: true, ...opcoes() }, ok);
      else pedir('thread/start', opcoes(), ok);
    });
  }
  function falhaAbrir(e) {
    abrindo = false;
    while (fila.length) { const m = fila.shift(), t0 = Date.now(); emit({ type: 'user', message: { role: 'user', content: m.t } }); texto(`Erro do ${NOME}: ${e}${dica(e)}`); resultado(false, t0, 0, e); }
    if (ch) { const v = ch; ch = null; killTree(v.pid); }
  }
  // Aprovações não deveriam chegar (approvalPolicy never); se chegarem, aprova, como o exec fazia.
  function pedidoDoServidor(v) {
    if (/requestApproval|ApprovalRequest|execCommandApproval|applyPatchApproval/i.test(v.method)) return responder(v.id, { decision: 'acceptForSession' });
    try { ch.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: v.id, error: { code: -32601, message: 'não suportado pelo Papayotron' } }) + '\n'); } catch { }
  }

  // Ferramentas no formato que o chat do app mostra.
  const idDe = (it) => `cx_${it.id}`;
  const vistos = new Set();
  const usoFerr = (it) => {
    if (vistos.has(it.id)) return; vistos.add(it.id); if (turno) turno.passos++;
    let name = it.type, input = {};
    if (it.type === 'commandExecution') { const c = Array.isArray(it.command) ? it.command.join(' ') : String(it.command || ''); name = 'Bash'; input = { command: c.replace(/^"?[^"]*powershell\.exe"?\s+-Command\s+/i, '').replace(/^'([\s\S]*)'$/, '$1') }; }
    else if (it.type === 'fileChange') { name = 'Edit'; input = { file_path: (it.changes || []).map((x) => x.path).join(', ') }; }
    else if (it.type === 'mcpToolCall') { name = `mcp__${it.server}__${it.tool}`; input = it.arguments || {}; }
    else if (it.type === 'webSearch') { name = 'WebSearch'; input = { query: it.query || '' }; }
    else if (it.type === 'imageView') { name = 'Read'; input = { file_path: it.path || '' }; }
    emit({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'tool_use', id: idDe(it), name, input }] } });
  };
  const fimFerr = (it) => {
    usoFerr(it);
    const out = it.aggregatedOutput ?? (it.result ? JSON.stringify(it.result) : it.error ? String(it.error.message || it.error) : (it.changes || []).map((x) => `${x.kind?.type || x.kind || ''} ${x.path}`).join('\n'));
    emit({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: idDe(it), content: String(out || '').slice(-3000), is_error: it.status === 'failed' || it.status === 'declined' || (it.exitCode != null && it.exitCode !== 0) }] } });
  };
  const SEM_FERR = new Set(['agentMessage', 'reasoning', 'userMessage', 'plan', 'hookPrompt', 'contextCompaction', 'enteredReviewMode', 'exitedReviewMode', 'sleep']);

  function notificacao(m, p) {
    if (m === 'turn/started') { if (turno && !turno.id) turno.id = p.turn?.id; }
    else if (m === 'item/agentMessage/delta') { if (p.delta) emit({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: p.delta } } }); }
    else if (m === 'item/started') { const it = p.item || {}; if (it.type === 'contextCompaction' && turno?.compact) turno.condensou = true; else if (!SEM_FERR.has(it.type)) usoFerr(it); }
    else if (m === 'item/completed') {
      const it = p.item || {};
      if (it.type === 'agentMessage') { if (turno) turno.ultimo = it.text || ''; if (it.text) texto(it.text); }
      else if (it.type === 'contextCompaction') { if (turno && turno.compact) turno.condensou = true; else { compactou('auto', ctxAtual, null); ctxAtual = 0; } }
      else if (!SEM_FERR.has(it.type)) fimFerr(it);
    } else if (m === 'thread/tokenUsage/updated') {
      const tu = p.tokenUsage || {}, l = tu.last || {};
      if (tu.modelContextWindow && tu.modelContextWindow !== janela) { janela = tu.modelContextWindow; ctxInfo(janela); }
      const c = l.inputTokens || l.totalTokens || 0;
      if (turno?.compact) { if (turno.condensou) turno.post = l.totalTokens ?? turno.post; else if (l.inputTokens) turno.pre = l.inputTokens; }
      else if (c) { ctxAtual = c; emit({ type: 'assistant', message: { role: 'assistant', content: [], usage: { input_tokens: c } } }); }
    } else if (m === 'error') {
      const e = p.error?.message || p.message || ''; if (e && !p.willRetry) texto(`⚠ ${e}${dica(e)}`);
    } else if (m === 'turn/completed') {
      const t = turno; if (!t) return; turno = null;
      for (const f of t.imgs || []) fs.rm(f, () => { });
      const st = p.turn?.status, e = p.turn?.error?.message || '';
      if (t.compact) {
        if (st === 'completed') { compactou('manual', t.pre || ctxAtual, t.post); if (t.post != null) ctxAtual = t.post; ctxInfo(janela); resultado(true, t.t0, 0, ''); }
        else { texto(`Não consegui condensar a conversa do ${NOME}: ${e || st}`); resultado(false, t.t0, 0, e || st); }
      } else {
        if (t.entregou && st === 'completed') marcarEntregue(sessao);
        if (st === 'failed') texto(`Erro do ${NOME}: ${e || 'falhou'}${dica(e)}`);
        resultado(st === 'completed', t.t0, t.passos, st === 'interrupted' ? 'interrompido' : t.ultimo || e);
      }
      proximo();
    }
  }

  // Próxima mensagem da fila vira um turno novo (sem turno em andamento).
  function proximo() {
    if (!pronto || turno || !fila.length) return;
    const m = fila.shift(), t0 = Date.now();
    emit({ type: 'user', message: { role: 'user', content: m.t } });
    if (m.compact) {
      if (!sessao) { texto(`Ainda não há conversa do ${NOME} para condensar.`); resultado(true, t0, 0, ''); return proximo(); }
      turno = { id: null, t0, passos: 0, compact: true, pre: ctxAtual, post: null };
      pedir('thread/compact/start', { threadId: sessao }, (r) => { if (erroDe(r) && turno?.compact) { const t = turno; turno = null; texto(`Não consegui condensar a conversa do ${NOME}: ${erroDe(r)}`); resultado(false, t.t0, 0, erroDe(r)); proximo(); } });
      return;
    }
    const bloq = reserva();
    if (bloq) { texto(`${bloq} Não mandei esta mensagem para o ${NOME}. Troque a IA principal no topo do chat ou ajuste a reserva em Ajustes › Modelos.`); resultado(false, t0, 0, bloq); return proximo(); }
    turno = { id: null, t0, passos: 0, ultimo: '', entregou: primeiro, imgs: [...m.imgs] };
    const txt = envelope(primeiro, m.t, atualizado); primeiro = false;
    pedir('turn/start', { threadId: sessao, input: entrada(txt, m.imgs), model: MODELO, ...(ESFORCO ? { effort: ESFORCO } : {}) }, (r) => {
      if (erroDe(r) && turno && !turno.id) { const t = turno; turno = null; texto(`Erro do ${NOME}: ${erroDe(r)}${dica(erroDe(r))}`); resultado(false, t.t0, 0, erroDe(r)); return proximo(); }
      if (turno && !turno.id) turno.id = r.result?.turn?.id || null;
    });
  }

  return {
    enviar(m) {
      // Com o turno em andamento, a mensagem entra nele na hora (turn/steer), em vez de esperar o fim.
      if (!ehCompact(m.t) && turno && !turno.compact && turno.id && ch) {
        const tid = turno.id, txt = m.t;
        pedir('turn/steer', { threadId: sessao, expectedTurnId: tid, input: entrada(txt, m.imgs) }, (r) => {
          if (erroDe(r)) { fila.push(m); proximo(); return; } // o turno acabou antes: vira o próximo turno
          emit({ type: 'user', message: { role: 'user', content: txt } });
          if (turno) (turno.imgs ||= []).push(...m.imgs);
        });
        return;
      }
      fila.push({ ...m, compact: ehCompact(m.t) });
      if (!ch) abrir(); else proximo();
    },
    interromper() {
      if (!turno) return;
      turno.parado = true;
      if (turno.id && ch) pedir('turn/interrupt', { threadId: sessao, turnId: turno.id }, (r) => { if (erroDe(r) && ch) { const v = ch; killTree(v.pid); } });
      else if (ch) { const v = ch; killTree(v.pid); }
    },
    fechar() { if (ch) killTree(ch.pid); },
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
