// Ponte Papayotron -> geradores 3D por linha de comando (Meshy CLI e Tripo CLI), já logados no PC.
// Pedido JSON no stdin; a última linha do stdout é sempre um JSON.
//   {op:"estimar", motor:"meshy"|"tripo", imagens:[frente, esquerda?, costas?, direita?], faces, rig}
//   {op:"gerar",   motor, imagens, faces, rig, saida:"C:\\...\\nome.glb"}
//   {op:"saldo",   motor}
// As chaves ficam nas próprias CLIs (meshy auth / tripo login); nada de chave passa por aqui.
const fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
const out = (v) => { process.stdout.write('\n' + JSON.stringify(v) + '\n'); process.exit(0); };
const LOG = path.join(process.env.APPDATA || '.', 'Papayotron', 'gen3d.log');
const L = (...a) => { try { fs.appendFileSync(LOG, new Date().toISOString() + ' ' + a.map(String).join(' ') + '\n'); } catch { } };

function run(cmd, args, timeoutMs) {
  return new Promise((res) => {
    // .cmd no Windows precisa de shell; então cada argumento vai entre aspas (caminhos com espaço e acento).
    const shell = process.platform === 'win32' && /\.(cmd|bat)$/i.test(cmd);
    const q = (a) => (/[\s"&|<>^()%!]/.test(a) ? '"' + String(a).replace(/"/g, '""') + '"' : a);
    const c = shell ? cp.spawn([cmd, ...args.map(q)].join(' '), { windowsHide: true, shell: true, env: { ...process.env, NO_COLOR: '1' } })
      : cp.spawn(cmd, args, { windowsHide: true, env: { ...process.env, NO_COLOR: '1' } });
    let so = '', se = '';
    c.stdout.on('data', (d) => { so += d; }); c.stderr.on('data', (d) => { se += d; });
    const t = setTimeout(() => { try { c.kill(); } catch { } }, timeoutMs);
    c.on('close', (code) => { clearTimeout(t); res({ code, so, se }); });
    c.on('error', (e) => { clearTimeout(t); res({ code: -1, so, se: String(e) }); });
  });
}
const lastJson = (t) => { const ls = String(t).trim().split(/\r?\n/); for (let i = ls.length - 1; i >= 0; i--) { try { return JSON.parse(ls.slice(i).join('\n')); } catch { } } try { return JSON.parse(t); } catch { return null; } };
function findUrl(o, re) {
  if (!o || typeof o !== 'object') return null;
  for (const [k, v] of Object.entries(o)) {
    if (typeof v === 'string' && /^https?:/.test(v) && re.test(k + ' ' + v)) return v;
    const r = findUrl(v, re); if (r) return r;
  }
  return null;
}
async function download(url, dest) {
  const r = await fetch(url); if (!r.ok) throw new Error('download ' + r.status);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
}

// ---------------------------------------------------------------- Meshy (CLI 0.4.0)
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const MESHY = ['exec', '--yes', '--package=meshy-cli@0.4.0', '--', 'meshy'];
const meshy = (args, t = 120e3) => run(npmCmd, [...MESHY, ...args, '--output-schema', 'v1', '--format', 'json', '--no-update-check'], t);
async function meshySaldo() {
  const r = await meshy(['api', 'GET', '/balance']);
  const j = lastJson(r.so); const b = j?.result?.body?.balance ?? j?.result?.balance ?? j?.result?.data?.balance;
  return { ok: b != null, saldo: b, error: b == null ? (j?.error?.message || r.se.slice(0, 300)) : undefined };
}
async function meshyGerar(q) {
  const faces = Math.max(100, +q.faces || 10000);
  const smart = faces <= 15000;
  const args = ['image-to-3d', 'create', '--image-url', q.imagens[0], '--model-type', smart ? 'smart-topology' : 'standard',
    '--should-texture', 'true', '--enable-pbr', 'true', '--texture-resolution', '2k', '--target-formats', 'glb', '--timeout', '1500'];
  if (smart) args.push('--target-polycount', String(faces));
  if (q.rig) args.push('--pose-mode', 'a-pose');
  L('meshy', args.join(' '));
  const r = await meshy(args, 1600e3);
  const j = lastJson(r.so);
  if (!j?.ok) return { ok: false, error: 'Meshy: ' + (j?.error?.message || r.se.slice(-400) || 'falhou') };
  const url = findUrl(j.result, /glb/i);
  if (!url) return { ok: false, error: 'Meshy terminou, mas não achei o GLB na resposta.', bruto: JSON.stringify(j.result).slice(0, 500) };
  await download(url, q.saida);
  const id = j.result?.task?.id || j.result?.submission?.task_id || '';
  return { ok: true, arquivo: q.saida, tarefa: id, aviso: smart ? '' : 'Acima de 15 mil triângulos o Meshy usa o modo padrão, sem controle exato da contagem.' };
}

// ---------------------------------------------------------------- Tripo (tripo-cli)
const tripoCmd = process.platform === 'win32' ? 'tripo.cmd' : 'tripo';
function tripoArgs(q, extra) {
  const a = ['make', ...q.imagens.slice(0, 4), '-p', `face_limit=${Math.max(500, +q.faces || 10000)}`, '-p', 'texture_quality=standard', '--json', '--yes', '--no-open', '--quiet'];
  if (q.rig) a.push('--then', 'rig');
  return a.concat(extra);
}
async function tripoSaldo() {
  const r = await run(tripoCmd, ['balance', '--json'], 60e3);
  const j = lastJson(r.so);
  const b = j?.balance ?? j?.available ?? j?.data?.balance;
  return { ok: b != null, saldo: b, error: b == null ? (r.se || r.so).slice(0, 300) : undefined };
}
async function tripoEstimar(q) {
  const r = await run(tripoCmd, tripoArgs(q, ['--dry-run']), 60e3);
  const j = lastJson(r.so);
  return { ok: !!j?.valid, creditos: j?.generation_credits_estimate, etapas: (j?.steps || []).map(s => s.name), error: j?.errors?.join('; ') || (j ? undefined : r.se.slice(0, 300)) };
}
async function tripoGerar(q) {
  const est = await tripoEstimar(q), sal = await tripoSaldo();
  if (est.creditos != null && sal.saldo != null && sal.saldo < est.creditos)
    return { ok: false, error: `Tripo sem créditos: precisa de ~${est.creditos}, a conta tem ${sal.saldo}. Recarregue com "tripo topup" ou use outro gerador.` };
  const dir = path.join(os.tmpdir(), 'papayotron-tripo-' + Date.now());
  const r = await run(tripoCmd, tripoArgs(q, ['-o', dir, '--timeout', '1500']), 1600e3);
  L('tripo', r.code, r.so.slice(-300), r.se.slice(-300));
  const files = []; const walk = (d) => { try { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? walk(p) : files.push(p); } } catch { } };
  walk(dir);
  const glb = files.filter(f => /\.glb$/i.test(f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
  if (!glb) { const j = lastJson(r.so); return { ok: false, error: 'Tripo: ' + (j?.error?.message || j?.error || r.se.slice(-400) || 'nenhum GLB baixado') }; }
  fs.mkdirSync(path.dirname(q.saida), { recursive: true }); fs.copyFileSync(glb, q.saida);
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch { }
  return { ok: true, arquivo: q.saida, creditos: est.creditos };
}

(async () => {
  let input = ''; for await (const c of process.stdin) input += c;
  const q = JSON.parse(input.replace(/^\uFEFF/, '').trim() || '{}');
  q.imagens = (q.imagens || []).filter(Boolean);
  if (q.op === 'saldo') return out(q.motor === 'tripo' ? await tripoSaldo() : await meshySaldo());
  if (!q.imagens.length) return out({ ok: false, error: 'Falta a imagem de frente.' });
  for (const i of q.imagens) if (!fs.existsSync(i)) return out({ ok: false, error: 'Imagem não encontrada: ' + i });
  if (q.op === 'estimar') {
    if (q.motor === 'tripo') return out({ ...(await tripoEstimar(q)), saldo: (await tripoSaldo()).saldo });
    return out({ ok: true, saldo: (await meshySaldo()).saldo, creditos: null, nota: 'Meshy cobra por tarefa (imagem→3D com textura); confira o preço no site.' });
  }
  if (q.op === 'gerar') {
    if (!q.saida) return out({ ok: false, error: 'Falta a saída.' });
    const t0 = Date.now();
    const r = q.motor === 'tripo' ? await tripoGerar(q) : await meshyGerar(q);
    return out({ ...r, segundos: Math.round((Date.now() - t0) / 1000) });
  }
  out({ ok: false, error: 'op desconhecida' });
})().catch((e) => out({ ok: false, error: String(e && e.message || e) }));
