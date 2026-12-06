// Ponte Papayotron -> Sogni (SDK JS). Lê um pedido JSON no stdin e imprime um JSON na última linha.
// Pedido: {op:"models"} | {op:"loras"} | {op:"generate", type:"image"|"video", params:{...}}
const fs = require('fs'), crypto = require('crypto');
const { SogniClient } = require(process.env.SOGNI_SDK);

// O Sogni limita quantos appId diferentes um mesmo IP usa por dia (erro 4061, "Too many app-ids for this
// address"; zera às 00:00 UTC). Um id aleatório por chamada esgotava isso e bloqueava o PC inteiro.
// Por isso o app usa um conjunto FIXO (papayotron-1..6): cada processo pega um slot livre (trava com o PID).
function stableAppId() {
  const path = require('path');
  const dir = path.join(process.env.APPDATA || '.', 'Papayotron', 'appid');
  try { fs.mkdirSync(dir, { recursive: true }); } catch (_) { }
  // Ids próprios desta instalação (cada cópia do app tem os seus; gerados na primeira vez e guardados em ids.json).
  let ids = null;
  try { const l = JSON.parse(fs.readFileSync(path.join(dir, 'ids.json'), 'utf8').replace(/^﻿/, '')); if (Array.isArray(l) && l.length) ids = l.map(String); } catch (_) { }
  if (!ids) {
    const tag = require('crypto').randomBytes(5).toString('hex');
    ids = [1, 2, 3, 4, 5, 6].map((n) => `papayotron-${tag}-${n}`);
    try { fs.writeFileSync(path.join(dir, 'ids.json'), JSON.stringify(ids)); } catch (_) { }
  }
  if (process.env.PAPAYOTRON_APPID) ids = [process.env.PAPAYOTRON_APPID];
  for (let tries = 0; tries < 3; tries++) {
    for (const id of ids) {
      const lock = path.join(dir, 'slot-' + id.replace(/[^\w-]+/g, '_') + '.lock');
      try {
        const fd = fs.openSync(lock, 'wx'); fs.writeSync(fd, String(process.pid)); fs.closeSync(fd);
        process.on('exit', () => { try { fs.unlinkSync(lock); } catch (_) { } });
        return id;
      } catch (_) {
        let alive = true;
        try { process.kill(+fs.readFileSync(lock, 'utf8'), 0); } catch (e) { alive = e.code === 'EPERM'; }
        if (!alive) { try { fs.unlinkSync(lock); } catch (_) { } }
      }
    }
  }
  return ids[0];
}
function apiKey() {
  if (process.env.SOGNI_API_KEY) return process.env.SOGNI_API_KEY;
  out({ ok: false, error: 'Falta a chave do Sogni: cole a sua chave de API em Ajustes › Sogni.' });
}
// Log da última chamada (%APPDATA%\Papayotron\sogni.log): horário de cada evento, para depurar esperas.
const T0 = Date.now(), LOG = (process.env.APPDATA || '.') + '/Papayotron/sogni.log';
try { fs.writeFileSync(LOG, ''); } catch { }
const L = (...a) => { try { fs.appendFileSync(LOG, ((Date.now() - T0) / 1000).toFixed(1) + 's ' + a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' ') + '\n'); } catch { } };
const out = (v) => { L('out', JSON.stringify(v).slice(0, 200)); process.stdout.write('\n' + JSON.stringify(v) + '\n'); process.exit(0); };

(async () => {
  let input = '';
  for await (const c of process.stdin) input += c;
  const req = JSON.parse(input.replace(/^﻿/, '').trim() || '{}');
  L('pedido', 'appId', '(fixo)', req.op, req.type || '', (req.params && req.params.modelId) || '', 'sdk', process.env.SOGNI_SDK, 'cwd', process.cwd());
  const s = await SogniClient.createInstance({
    appId: stableAppId(), appSource: 'papayotron', network: 'fast', apiKey: apiKey(),
  });
  if (req.op === 'models') {
    let models = [];
    try { models = await s.projects.waitForModels(15000); } catch { models = s.projects.availableModels || []; }
    return out({ models: models.map(m => ({ id: m.id, name: m.name, media: m.media, workerCount: m.workerCount })) });
  }
  if (req.op === 'loras') {
    let c = await s.projects.personalLoras.catalog();
    if (!Array.isArray(c)) c = c.loras || Object.values(c);
    return out({ loras: c.map(l => ({ id: l.loraId, name: l.name, modelIds: l.modelIds || [], ui: l.ui || {} })) });
  }
  if (req.op === 'generate') {
    const params = { ...req.params };
    const file = (v) => (typeof v === 'string' && v.startsWith('file:') ? fs.readFileSync(v.slice(5)) : v);
    // "file:C:\..." vira o conteúdo do arquivo, inclusive dentro de listas (contextImages das edições).
    for (const [k, v] of Object.entries(params)) params[k] = Array.isArray(v) ? v.map(file) : file(v);
    const isVideo = req.type === 'video', isAudio = req.type === 'audio';
    // Modelo 3D (Pixal3D): no SDK é um projeto do tipo 'image', mas o resultado é um GLB (kind 'model').
    const isModel = req.type === 'model' || /^pixal3d/i.test(params.modelId || '');
    const kind = isVideo ? 'video' : isAudio ? 'audio' : isModel ? 'model' : 'image';
    // Sem tamanho explícito, alguns modelos devolvem "Result image not found" mesmo com a imagem pronta.
    if (!isVideo && !isAudio && !isModel && !params.sizePreset && !params.width) Object.assign(params, { sizePreset: 'custom', width: 1024, height: 1024 });
    const want = Math.max(1, +params.numberOfMedia || 1);
    L('conectado; criando projeto', kind);
    // Filtro de conteúdo sensível sempre desligado: dava falso positivo demais (o usuário pediu).
    params.disableNSFWFilter = true;
    const project = await s.projects.create({ ...params, type: isVideo ? 'video' : isAudio ? 'audio' : 'image' });
    L('projeto', project.id);
    for (const ev of ['jobStarted', 'jobCompleted', 'jobFailed', 'completed', 'failed']) project.on(ev, (x) => L('evento', ev, x && x.resultUrl ? 'url' : String(x && (x.status || x.message) || '')));
    const got = new Set();
    let err = null, settle;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const early = new Promise((r) => { settle = r; });
    project.on('jobCompleted', (j) => { if (j && j.resultUrl) got.add(j.resultUrl); if (got.size >= want) settle([...got]); });
    // O projeto acabou (bem ou mal): vai direto conferir no servidor em vez de esperar o SDK.
    for (const ev of ['completed', 'failed']) project.on(ev, () => setTimeout(() => settle(null), 1500));
    // waitForCompletion às vezes falha ("allJobsCompleted") ou nunca resolve mesmo com o resultado pronto no site.
    // Por isso, além dele, a cada 30 s (depois de 45 s) pergunta ao servidor se já terminou.
    const started = Date.now(), limit = (isVideo ? 30 : isModel ? 25 : isAudio ? 15 : 10) * 60e3;
    const poll = (async () => {
      await sleep(45e3);
      while (Date.now() - started < limit) {
        try { const r = await s.projects.getResult(project.id, { kind }); L('consulta', r.status, r.finished); if (r.finished) return null; } catch (e) { L('consulta falhou', String(e).slice(0, 150)); }
        await sleep(30e3);
      }
      return null;
    })();
    let urls = await Promise.race([
      project.waitForCompletion().then((u) => (Array.isArray(u) ? u : [u]).filter(Boolean), (e) => { err = e; return null; }),
      early, poll,
    ]);
    if (!urls || !urls.length) {
      urls = [...got];
      // Pergunta direto ao servidor: ele devolve URLs assinadas do que foi gerado.
      for (let i = 0; i < 8 && urls.length < want; i++) {
        await sleep(i ? 5000 : 1500);
        try {
          const r = await s.projects.getResult(project.id, { kind });
          const found = (r.jobs || []).map((j) => j.url).filter(Boolean);
          if (found.length) urls = found;
          const withheld = (r.jobs || []).some((j) => j.urlUnavailable === 'sensitiveContent');
          if (r.finished && !found.length && withheld) { err = 'Sensitive Content Filter withheld the result'; break; }
          if (r.finished && found.length) break;
        } catch (e) { err = err || e; }
      }
    }
    if (!urls.length) return out({ error: String((err && err.message) || err || 'Tempo esgotado esperando o Sogni') });
    return out({ urls });
  }
  if (req.op === 'estimar') {
    // Estimativa do Sogni para um pedido de imagem/3D (o 3D não considera as opções de malha/textura).
    try { await s.projects.waitForModels(15000); } catch { }
    const c = await s.projects.estimateCost({ network: 'fast', tokenType: req.tokenType || 'spark', model: req.model, imageCount: 1, stepCount: 1, previewCount: 0, width: 1024, height: 1024 });
    return out({ estimativa: c });
  }
  out({ error: 'op desconhecida' });
})().catch(e => out({ error: String(e && e.message || e) }));
