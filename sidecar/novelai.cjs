// Ponte Papayotron -> NovelAI (imagem, V5 Full). Pedido JSON no stdin; a última linha do stdout é um JSON.
//   {op:"conta"}                                   -> plano e Anlas
//   {op:"gerar", prompt, negative, effort:"medium"|"high", width, height, seed?, n?, refs:[{data, tipo, forca}], saidaDir, nome}
// A chave vem em NOVELAI_API_KEY (Ajustes do Papayotron). Nunca é escrita em log nem na saída.
// Regras do NovelAI: uma geração por vez e nada de repetir sozinho depois de 429.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const out = (v) => { process.stdout.write('\n' + JSON.stringify(v) + '\n'); process.exit(0); };
const KEY = (process.env.NOVELAI_API_KEY || '').trim();
const HOST = 'https://image.novelai.net';

function erroHttp(status, txt) {
  const t = String(txt || '').slice(0, 300);
  if (status === 401) return 'NovelAI recusou a chave (401). Gere outra em novelai.net → Settings → Account → Get Persistent API Token e cole nos Ajustes.';
  if (status === 402) return 'NovelAI: sem Anlas ou sem assinatura para esse pedido (402).';
  if (status === 429) return 'NovelAI: muitas gerações seguidas (429). Espere um pouco antes de gerar de novo.';
  if (status === 500) return 'NovelAI: erro 500 do servidor. ' + t;
  return `NovelAI ${status}: ${t}`;
}

// ZIP da resposta (image_0.png, image_1.png…): lê o diretório central e descompacta cada entrada.
function unzip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 66000); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('resposta não é um ZIP');
  const n = buf.readUInt16LE(eocd + 10); let p = buf.readUInt32LE(eocd + 16);
  const files = [];
  for (let k = 0; k < n; k++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20);
    const nlen = buf.readUInt16LE(p + 28), elen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const name = buf.slice(p + 46, p + 46 + nlen).toString('utf8');
    const lnlen = buf.readUInt16LE(off + 26), lelen = buf.readUInt16LE(off + 28);
    const data = buf.slice(off + 30 + lnlen + lelen, off + 30 + lnlen + lelen + csize);
    files.push({ name, data: method === 8 ? zlib.inflateRawSync(data) : data });
    p += 46 + nlen + elen + clen;
  }
  return files;
}

async function conta() {
  const r = await fetch(HOST + '/user/subscription', { headers: { Authorization: 'Bearer ' + KEY } });
  if (!r.ok) return { ok: false, error: erroHttp(r.status, await r.text()) };
  const j = await r.json();
  const tiers = { 0: 'Paper', 1: 'Tablet', 2: 'Scroll', 3: 'Opus' };
  const anlas = (j.trainingStepsLeft?.fixedTrainingStepsLeft || 0) + (j.trainingStepsLeft?.purchasedTrainingSteps || 0);
  return { ok: true, plano: tiers[j.tier] || String(j.tier), ativo: !!j.active, anlas };
}

async function gerar(q) {
  const refs = (q.refs || []).filter((r) => r && r.data);
  // Referência precisa (personagem/estilo) só existe no V5 Full (High); o Medium não aceita.
  const high = q.effort === 'high' || refs.length > 0;
  const model = high ? 'nai-diffusion-5-full' : 'nai-diffusion-5-full-medium';
  const seed = Number.isFinite(+q.seed) && q.seed !== '' && q.seed != null ? +q.seed : Math.floor(Math.random() * 4294967295);
  const prompt = String(q.prompt || ''), neg = String(q.negative || '');
  const w = Math.round((+q.width || 832) / 64) * 64, hgt = Math.round((+q.height || 1216) / 64) * 64;
  const params = {
    params_version: 4, width: w, height: hgt, scale: 5, sampler: 'k_euler_ancestral', steps: high ? 23 : 14,
    seed, n_samples: Math.max(1, Math.min(4, +q.n || 1)), ucPreset: high ? 3 : 0, qualityToggle: false,
    sm: false, sm_dyn: false, dynamic_thresholding: false, controlnet_strength: 1, legacy: false, add_original_image: false,
    noise_schedule: 'karras', legacy_v3_extend: false, uncond_scale: 1, negative_prompt: neg, prompt,
    reference_image_multiple: [], reference_information_extracted_multiple: [], reference_strength_multiple: [],
    extra_noise_seed: seed,
    v4_prompt: { use_coords: false, use_order: false, caption: { base_caption: prompt, char_captions: [] } },
    v4_negative_prompt: { use_coords: false, use_order: false, caption: { base_caption: neg, char_captions: [] } },
  };
  if (high) params.cfg_rescale = 0;
  if (refs.length) {
    params.director_reference_images = refs.map((r) => String(r.data).replace(/^data:[^,]*,/, ''));
    params.director_reference_descriptions = refs.map((r) => ({ caption: { base_caption: r.tipo || 'character&style', char_captions: [] }, legacy_uc: false }));
    params.director_reference_information_extracted = refs.map(() => 1);
    params.director_reference_strength_values = refs.map((r) => Math.max(0, Math.min(5, +r.forca || 1)));
    params.director_reference_secondary_strength_values = refs.map(() => 0);
  }
  const body = { input: prompt, model, action: 'generate', parameters: params };
  const r = await fetch(HOST + '/ai/generate-image', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) return { ok: false, error: erroHttp(r.status, await r.text()) };
  const files = unzip(Buffer.from(await r.arrayBuffer())).filter((f) => /\.png$/i.test(f.name));
  if (!files.length) return { ok: false, error: 'NovelAI respondeu sem imagem.' };
  fs.mkdirSync(q.saidaDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const nome = String(q.nome || 'novelai').replace(/[\\/:*?"<>|]+/g, '-').slice(0, 60);
  const arquivos = files.map((f, i) => { const p = path.join(q.saidaDir, `${nome}-${stamp}-${seed}${files.length > 1 ? '-' + i : ''}.png`); fs.writeFileSync(p, f.data); return p; });
  return { ok: true, arquivos, modelo: model, seed, referencias: refs.length };
}

(async () => {
  let input = ''; for await (const c of process.stdin) input += c;
  const q = JSON.parse(input.replace(/^﻿/, '').trim() || '{}');
  if (!KEY) return out({ ok: false, error: 'Falta a chave do NovelAI: cole o Persistent API Token (pst-…) em Ajustes › NovelAI.' });
  if (q.op === 'conta') return out(await conta());
  if (q.op === 'gerar') { if (!q.saidaDir) return out({ ok: false, error: 'Falta a pasta de saída.' }); return out(await gerar(q)); }
  out({ ok: false, error: 'op desconhecida' });
})().catch((e) => out({ ok: false, error: String(e && e.message || e) }));
