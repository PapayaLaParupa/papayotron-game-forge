// Criador de personagens detalhados: concept → A-pose → peças separadas → vistas → 3D (Pixal3D).
// Cada etapa é opcional: todo quadro aceita enviar arquivo, colar (Ctrl+V) ou arrastar uma imagem pronta
// (ex.: o concept feito no NovelAI e as peças separadas em outra IA). As etapas seguintes leem os quadros.
import { call, join, fileUrl, fileToB64 } from '../api.js';
import { h, clear, icon, toast, field, select, slug, modal } from '../ui.js';
import { gerarNovelai } from '../novelai.js';
import { MOTORES3D, motorNome, FACES_MAX, custo3d, gerar3d } from '../gen3d.js';
import { sendMessage } from './chat.js';
import { app, midia } from '../main.js';
import { miniViewer, glbStats } from './media.js';

const KREA = 'krea2_turbo_fp8_scaled';
const KLEIN = 'flux3_image_klein_sd_int8_convrot';
const EDITORS = [[KLEIN, 'FLUX 3 Klein (padrão, ~US$ 0,002)'], ['qwen_image_edit_2511_fp8_lightning', 'Qwen Image Edit Lightning'], ['krea2_identity_edit_v1_2', 'Krea 2 Identity Edit (preserva o rosto)']];
const galeria = () => midia('personagens');
const P = {
  concept: 'game character concept art, full body, front view, standing in a neutral pose, arms relaxed at the sides, {desc}, flat even lighting, plain light gray background, clean readable shapes, no ground shadow',
  pose: 'Change the character into an A-pose: arms straight and angled down about 45 degrees away from the body, legs slightly apart, facing the camera. Keep the same character, face, outfit, colors and proportions. Plain light gray background, flat even lighting.',
  part: 'Show only the {part} of this character, isolated and centered on a plain white background, front view, same design, colors and details. Remove the rest of the character and everything else.',
  left: 'Show this same {part} turned 90 degrees so we see its left side (the left of whoever wears it). Same design, colors and details, isolated and centered on a plain white background.',
  back: 'Show this same {part} from behind (back view). Same design, colors and details, isolated and centered on a plain white background.',
  right: 'Show this same {part} turned 90 degrees so we see its right side (the right of whoever wears it). Same design, colors and details, isolated and centered on a plain white background.',
};
const DEFAULT_PARTS = [['Cabeça', 'head and hair', 20000], ['Corpo e roupa (sem cabeça)', 'body with its clothing and armor, without the head', 30000], ['Botas', 'pair of boots', 10000], ['Arma', 'weapon', 10000]];
const VIEWS = [['left', 'Esquerda'], ['back', 'Costas'], ['right', 'Direita']];
const VIEW_KEY = { left: 'leftViewImage', back: 'backViewImage', right: 'rightViewImage' };
const FACES = [[5000, '5 mil'], [10000, '10 mil'], [20000, '20 mil'], [30000, '30 mil'], [60000, '60 mil']];

// Estado no nível do módulo: gerações longas (Pixal3D leva minutos) terminam mesmo se você trocar de aba.
const CHARS = new Map();     // pasta -> personagem
const busy = new Map();      // chave -> texto do que está rodando
const errs = new Map();      // chave -> erro
let curDir = localStorage.getItem('char-cur') || '';
let activeSlot = null;       // { key, set } do quadro selecionado (destino do Ctrl+V)
let rerender = () => { };
let loraCache = null, modelCache = null;

const stamp = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const newId = () => Math.random().toString(36).slice(2, 8);
const fill = (t, o) => t.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');
const fmtN = (n) => Number(n).toLocaleString('pt-BR');

function blank(nome, dir) {
  return {
    nome, dir, criado: new Date().toISOString(),
    cfg: { editor: KLEIN, conceptModel: KREA, n: 2, loras: [], prompts: { ...P }, texture: '2048', shape: '1024' },
    concept: { img: '', cand: [], desc: '' },
    pose: { img: '', cand: [] },
    pecas: DEFAULT_PARTS.map(([nome, termo, faces]) => ({ id: newId(), nome, termo, img: '', cand: [], vistas: {}, vcand: {}, faces, usar3d: true, usarVistas: true, glb: [] })),
  };
}
async function save(ch) {
  const { ...data } = ch;
  data.dica = 'Peças geradas pelo criador de personagens do Papayotron. Os GLB são as peças separadas para montar no Blender (encaixar, retopologia, rig).';
  await call('write_text', { path: join(ch.dir, 'personagem.json'), content: JSON.stringify(data, null, 1) });
}
const cur = () => CHARS.get(curDir) || null;
// Tarefas e erros valem por personagem (a chave leva a pasta dele).
const isB = (k) => busy.has(curDir + '|' + k), getB = (k) => busy.get(curDir + '|' + k);
const hasE = (k) => errs.has(curDir + '|' + k), getE = (k) => errs.get(curDir + '|' + k);

async function saveImageData(ch, dataUrl, name) {
  const ext = (/^data:image\/(\w+)/.exec(dataUrl) || [, 'png'])[1].replace('jpeg', 'jpg');
  const path = join(ch.dir, 'imagens', `${slug(name)}-${stamp()}-${newId()}.${ext}`);
  await call('write_b64', { path, data: dataUrl });
  return path;
}
async function download(ch, urls, name) {
  const out = [];
  for (const url of urls) {
    const ext = (/\.(png|jpe?g|webp)(\?|$)/i.exec(url) || [, 'png'])[1];
    const path = join(ch.dir, 'imagens', `${slug(name)}-${stamp()}-${newId()}.${ext}`);
    await call('download_to', { url, path }); out.push(path);
  }
  return out;
}
const imgSize = (p) => new Promise((r) => { const i = new Image(); i.onload = () => r([i.naturalWidth, i.naturalHeight]); i.onerror = () => r([832, 1216]); i.src = fileUrl(p); });
const fitSize = ([w, hh], max = 1216) => { const s = max / Math.max(w, hh); const q = (v) => Math.max(512, Math.round((v * s) / 64) * 64); return [q(w), q(hh)]; };
function ratioOf([w, hh]) {
  const opts = [['1:1', 1], ['3:4', 0.75], ['2:3', 0.667], ['9:16', 0.5625], ['4:3', 1.333], ['16:9', 1.778]];
  return opts.reduce((a, b) => (Math.abs(b[1] - w / hh) < Math.abs(a[1] - w / hh) ? b : a))[0];
}

async function sogni(params) {
  const run = () => call('sogni', { request: { op: 'generate', type: 'image', params } });
  let r = await run();
  if (r.error && /allJobsCompleted|genfailure/i.test(r.error)) r = await run();
  if (r.error) throw /Sensitive Content/i.test(r.error) ? 'O Sogni recusou a imagem mesmo com o filtro de conteúdo sensível desligado. Tente de novo ou mude o texto.' : r.error;
  return r.urls || [];
}
// Edição a partir de uma imagem (pose, peça, vista) com o modelo escolhido.
async function editImage(ch, input, prompt, n, size, name) {
  const ed = ch.cfg.editor;
  if (ed === 'novelai') {
    // A imagem de entrada vira referência precisa (personagem e estilo); o texto pede a pose/peça/vista.
    return gerarNovelai({ prompt, tipo: 'geral', tags: false, effort: 'high', tamanho: size, n, refs: [{ src: input, tipo: 'character&style', forca: 1 }], saidaDir: join(ch.dir, 'imagens'), nome: slug(name) });
  }
  if (ed === 'gemini') {
    const out = [];
    for (let i = 0; i < n; i++) {
      const path = join(ch.dir, 'imagens', `${slug(name)}-${stamp()}-${newId()}.jpg`);
      const r = await call('gemini', { args: ['imagem', '--prompt', prompt, '--proporcao', ratioOf(size), '-o', path, '--ref', input] });
      if (!r.ok) throw r.error; out.push(r.arquivo);
    }
    return out;
  }
  const urls = await sogni({ modelId: ed, positivePrompt: prompt, contextImages: ['file:' + input], sizePreset: 'custom', width: size[0], height: size[1], numberOfMedia: n });
  return download(ch, urls, name);
}

// Roda uma tarefa com chave (mostra "gerando…", guarda o erro, salva e redesenha no fim).
async function task(key, label, fn) {
  const ch = cur(); if (!ch) return;
  const k = ch.dir + '|' + key;
  if (busy.has(k)) return;
  busy.set(k, `${ch.nome}: ${label}`); errs.delete(k); rerender();
  try { await fn(ch); } catch (e) { errs.set(k, String(e).slice(0, 500)); }
  busy.delete(k);
  await save(ch).catch(() => { }); rerender();
}

// ---------------------------------------------------------------- quadro de imagem (enviar / colar / arrastar)
function slot(key, label, path, set, opts = {}) {
  const ch = cur();
  const take = async (file) => {
    if (!file || !file.type.startsWith('image/')) return toast('Isso não é uma imagem.', 'bad');
    const p = await saveImageData(ch, await fileToB64(file), opts.name || label);
    await set(p); await save(ch); rerender();
  };
  const el = h('div.cslot' + (activeSlot?.key === key ? '.on' : '') + (opts.small ? '.small' : ''), {
    tabindex: 0, title: 'Clique para selecionar e cole com Ctrl+V, ou arraste uma imagem para cá',
    onclick: (e) => { if (e.target.closest('button,label,input')) return; activeSlot = { key, take }; document.querySelectorAll('.cslot.on').forEach((x) => x.classList.remove('on')); el.classList.add('on'); el.focus(); },
    ondragover: (e) => { e.preventDefault(); el.classList.add('over'); },
    ondragleave: () => el.classList.remove('over'),
    ondrop: (e) => { e.preventDefault(); el.classList.remove('over'); take(e.dataTransfer.files[0]); },
  },
    h('div.cl', null, label, isB(key) ? h('span.loader', { style: { marginLeft: '6px' } }) : null),
    path ? h('img', { src: fileUrl(path), ondblclick: () => call('open_path', { path }) })
      : h('div.ph', null, isB(key) ? getB(key) : opts.ph || 'Clique e cole (Ctrl+V), arraste ou envie'),
    h('div.row.cbtns', null,
      h('label.btn.small', { title: 'Enviar arquivo' }, icon('plus', 12), opts.small ? '' : 'Enviar', h('input', { type: 'file', accept: 'image/*', style: { display: 'none' }, onchange: (e) => take(e.target.files[0]) })),
      path ? h('button.btn.small.ghost', { title: 'Abrir', onclick: () => call('open_path', { path }) }, icon('folder', 12)) : null,
      path ? h('button.btn.small.ghost', { title: 'Tirar do quadro (o arquivo fica na pasta)', onclick: async () => { await set(''); await save(ch); rerender(); } }, '✕') : null));
  if (hasE(key)) el.append(h('div.cerr', null, getE(key)));
  return el;
}
// Variações geradas: clicar escolhe.
function candidates(list, chosen, pick) {
  if (!list?.length) return null;
  return h('div.ccand', null, list.map((p) => h('img' + (p === chosen ? '.on' : ''), { src: fileUrl(p), title: 'Usar esta', onclick: () => pick(p) })));
}
const promptBox = (ch, k, rows = 3) => h('textarea', { rows, value: ch.cfg.prompts[k], style: { width: '100%', fontSize: '12.5px' }, onchange: (e) => { ch.cfg.prompts[k] = e.target.value; save(ch); } });
const resetPrompt = (ch, k) => h('button.btn.small.ghost', { title: 'Voltar a instrução padrão', onclick: () => { ch.cfg.prompts[k] = P[k]; save(ch); rerender(); } }, 'padrão');
const nSel = (ch) => select([['1', '1'], ['2', '2'], ['3', '3'], ['4', '4']], String(ch.cfg.n), (v) => { ch.cfg.n = +v; save(ch); });

// ---------------------------------------------------------------- etapas
function step(n, title, state, desc, ...body) {
  return h('section.cstep', null, h('div.chead', null, h('span.cnum', null, n), h('b', null, title), state ? h('span.pill' + (state === 'pronto' ? '.ok' : ''), null, state) : null),
    desc ? h('p.dim', { style: { margin: '2px 0 10px', fontSize: '12.5px' } }, desc) : null, ...body);
}

function stepConcept(ch) {
  const c = ch.concept;
  const desc = h('textarea', { rows: 3, value: c.desc, placeholder: 'Quem é: ex. "young knight with short red hair, blue tunic over a steel breastplate, leather boots, sword at his side"', style: { width: '100%' }, onchange: (e) => { c.desc = e.target.value; save(ch); } });
  const msel = select([[ch.cfg.conceptModel, ch.cfg.conceptModel]], ch.cfg.conceptModel, (v) => { ch.cfg.conceptModel = v; save(ch); });
  (async () => {
    if (!modelCache) { const r = await call('sogni', { request: { op: 'models' } }).catch(() => null); modelCache = (r?.models || []).filter((m) => (!m.media || m.media === 'image') && !/edit/i.test(m.id)); }
    clear(msel).append(h('option', { value: 'novelai', selected: ch.cfg.conceptModel === 'novelai' }, 'NovelAI V5 (concept, Medium)'),
      ...modelCache.map((m) => h('option', { value: m.id, selected: m.id === ch.cfg.conceptModel }, m.name + (m.id === KREA ? ' (padrão)' : ''))));
  })();
  const lbox = h('div');
  const paintL = () => {
    clear(lbox).append(h('div.row', { style: { justifyContent: 'space-between' } }, h('span.muted', { style: { fontSize: '12.5px' } }, 'LoRAs de estilo (opcional)'),
      h('button.btn.small', { onclick: async () => { if (!loraCache) { const r = await call('sogni', { request: { op: 'loras' } }); loraCache = r.loras || []; } ch.cfg.loras.push({ id: loraCache[0]?.id || '', s: 0.7 }); save(ch); paintL(); } }, icon('plus', 12), 'LoRA')));
    ch.cfg.loras.forEach((r, i) => lbox.append(h('div.row', { style: { marginTop: '6px' } },
      select((loraCache || [{ id: r.id, name: r.id }]).map((l) => [l.id, l.name]), r.id, (v) => { r.id = v; save(ch); }),
      h('input', { type: 'number', step: 0.05, value: r.s, style: { width: '70px' }, onchange: (e) => { r.s = +e.target.value; save(ch); } }),
      h('button.btn.ghost.small', { onclick: () => { ch.cfg.loras.splice(i, 1); save(ch); paintL(); } }, '✕'))));
  };
  paintL();
  const gen = () => task('concept', 'gerando o concept…', async (ch) => {
    if (!c.desc.trim()) throw 'Descreva o personagem.';
    if (ch.cfg.conceptModel === 'novelai') {
      const got = await gerarNovelai({ prompt: fill(ch.cfg.prompts.concept, { desc: c.desc.trim() }), tipo: 'concept', effort: 'medium', tamanho: [832, 1216], n: ch.cfg.n, saidaDir: join(ch.dir, 'imagens'), nome: 'concept' });
      c.cand = [...got, ...c.cand].slice(0, 12); if (!c.img) c.img = got[0];
      return;
    }
    const params = { modelId: ch.cfg.conceptModel, positivePrompt: fill(ch.cfg.prompts.concept, { desc: c.desc.trim() }), sizePreset: 'custom', width: 832, height: 1216, numberOfMedia: ch.cfg.n };
    if (ch.cfg.loras.length) { params.loras = ch.cfg.loras.map((l) => l.id); params.loraStrengths = ch.cfg.loras.map((l) => l.s); }
    const got = await download(ch, await sogni(params), 'concept');
    c.cand = [...got, ...c.cand].slice(0, 12); if (!c.img) c.img = got[0];
  });
  return step(1, 'Concept', c.img ? 'pronto' : 'opcional', 'O personagem inteiro, de frente, fundo neutro. Já tem (NovelAI, outra IA)? Cole ou envie no quadro e pule para a próxima etapa.',
    h('div.cgrid', null,
      slot('concept', 'Concept escolhido', c.img, (p) => { c.img = p; }),
      h('div.cgen', null,
        field('Descrição (inglês funciona melhor)', desc),
        h('details', null, h('summary', null, 'Prompt completo'), promptBox(ch, 'concept', 4), resetPrompt(ch, 'concept')),
        h('div.optrow', null, field('Modelo', msel), field('Variações', nSel(ch))),
        lbox,
        h('div.row', { style: { marginTop: '8px' } }, h('button.btn.primary', { disabled: isB('concept'), onclick: gen }, icon('spark', 14), 'Gerar concept'), h('span.dim', { style: { fontSize: '12px' } }, ch.cfg.conceptModel === 'novelai' ? 'NovelAI Medium: grátis no Opus (1 imagem até 1 MP); senão ~17 Anlas' : 'Krea 2 Turbo ≈ US$ 0,006 por imagem')),
        candidates(c.cand, c.img, async (p) => { c.img = p; await save(ch); rerender(); }))));
}

function stepPose(ch) {
  const s = ch.pose, src = ch.concept.img;
  const gen = () => task('pose', 'colocando em A-pose…', async (ch) => {
    if (!src) throw 'Precisa de um concept na etapa 1 (ou cole a imagem já em A-pose no quadro).';
    const got = await editImage(ch, src, ch.cfg.prompts.pose, ch.cfg.n, fitSize(await imgSize(src)), 'pose');
    s.cand = [...got, ...s.cand].slice(0, 12); if (!s.img) s.img = got[0];
  });
  return step(2, 'A-pose e fundo neutro', s.img ? 'pronto' : src ? 'opcional: sem ela, as peças saem do concept' : 'opcional',
    'Braços abertos ajudam o 3D e o rig. Se o concept já está bom, pule: as peças usam o concept.',
    h('div.cgrid', null,
      slot('pose', 'Personagem em A-pose', s.img, (p) => { s.img = p; }),
      h('div.cgen', null,
        field('Instrução para o editor', h('div', null, promptBox(ch, 'pose'), resetPrompt(ch, 'pose'))),
        h('div.row', null, h('button.btn.primary', { disabled: isB('pose') || !src, onclick: gen }, icon('spark', 14), 'Gerar A-pose'), field('Variações', nSel(ch))),
        candidates(s.cand, s.img, async (p) => { s.img = p; await save(ch); rerender(); }))));
}

const baseImage = (ch) => ch.pose.img || ch.concept.img;
function stepParts(ch) {
  const base = baseImage(ch);
  const genPart = (pc) => task('peca:' + pc.id, `separando ${pc.nome.toLowerCase()}…`, async (ch) => {
    if (!base) throw 'Precisa da imagem do personagem (etapa 1 ou 2), ou cole a peça pronta no quadro.';
    const got = await editImage(ch, base, fill(ch.cfg.prompts.part, { part: pc.termo || pc.nome }), 1, [1024, 1024], pc.nome);
    pc.cand = [...got, ...pc.cand].slice(0, 8); pc.img = got[0];
  });
  const rows = ch.pecas.map((pc, i) => h('div.cpart', null,
    slot('peca:' + pc.id, pc.nome || 'Peça', pc.img, (p) => { pc.img = p; }, { name: pc.nome }),
    h('div.cgen', null,
      h('div.optrow', null,
        field('Nome', h('input', { value: pc.nome, onchange: (e) => { pc.nome = e.target.value; save(ch); rerender(); } })),
        field('Como pedir ao editor (inglês)', h('input', { value: pc.termo, onchange: (e) => { pc.termo = e.target.value; save(ch); } }))),
      h('div.row', null,
        h('button.btn.small.primary', { disabled: isB('peca:' + pc.id) || !base, onclick: () => genPart(pc) }, icon('spark', 12), pc.img ? 'Refazer' : 'Separar'),
        h('button.btn.small.ghost', { onclick: () => { if (confirm(`Tirar "${pc.nome}" da lista? (as imagens ficam na pasta)`)) { ch.pecas.splice(i, 1); save(ch); rerender(); } } }, 'Remover')),
      candidates(pc.cand, pc.img, async (p) => { pc.img = p; await save(ch); rerender(); }))));
  return step(3, 'Peças separadas', ch.pecas.some((p) => p.img) ? `${ch.pecas.filter((p) => p.img).length} de ${ch.pecas.length} prontas` : 'opcional',
    'Cada peça vira um 3D próprio, para cabelo, capa e arma não grudarem. Já separou em outra IA? Cole cada peça no seu quadro.',
    h('details', null, h('summary', null, 'Instrução usada para separar ({part} = "como pedir")'), promptBox(ch, 'part'), resetPrompt(ch, 'part')),
    ...rows,
    h('div.row', { style: { marginTop: '8px' } },
      h('button.btn.small', { onclick: () => { ch.pecas.push({ id: newId(), nome: 'Nova peça', termo: '', img: '', cand: [], vistas: {}, vcand: {}, faces: 15000, usar3d: true, usarVistas: true, glb: [] }); save(ch); rerender(); } }, icon('plus', 12), 'Peça'),
      h('button.btn.small', { disabled: !base, onclick: () => ch.pecas.filter((p) => !p.img).forEach(genPart) }, icon('spark', 12), 'Separar as que faltam'),
      h('button.btn.small.ghost', { title: 'Acrescenta o personagem inteiro como mais uma peça (um 3D só)', onclick: () => { ch.pecas.push({ id: newId(), nome: 'Personagem inteiro', termo: 'whole character', img: base || '', cand: [], vistas: {}, vcand: {}, faces: 30000, usar3d: true, usarVistas: true, glb: [] }); save(ch); rerender(); } }, '+ inteiro')));
}

function stepViews(ch) {
  const ready = ch.pecas.filter((p) => p.img);
  const genView = (pc, v) => task(`vista:${pc.id}:${v}`, 'gerando vista…', async (ch) => {
    const got = await editImage(ch, pc.img, fill(ch.cfg.prompts[v], { part: pc.termo || pc.nome }), 1, [1024, 1024], `${pc.nome}-${v}`);
    pc.vcand[v] = [...got, ...(pc.vcand[v] || [])].slice(0, 6); pc.vistas[v] = got[0];
  });
  return step(4, 'Vistas (opcional)', ready.some((p) => Object.values(p.vistas).some(Boolean)) ? 'algumas prontas' : 'opcional',
    'Lateral e costas de cada peça. Com elas o Pixal3D usa o modo multivista e inventa menos as partes de trás. Sem elas, ele usa só a frente.',
    !ready.length ? h('p.dim', null, 'Primeiro prepare as peças na etapa 3.') : null,
    ...ready.map((pc) => h('div.cview', null,
      h('div.row', { style: { alignItems: 'center', marginBottom: '6px' } }, h('b', null, pc.nome), h('div.grow'),
        h('label.row', { style: { gap: '6px', fontSize: '12.5px' } }, h('input', { type: 'checkbox', checked: pc.usarVistas, onchange: (e) => { pc.usarVistas = e.target.checked; save(ch); } }), 'usar no 3D'),
        h('button.btn.small', { onclick: () => VIEWS.forEach(([v]) => genView(pc, v)) }, icon('spark', 12), 'Gerar as 3')),
      h('div.cviews', null, VIEWS.map(([v, l]) => h('div', null,
        slot(`vista:${pc.id}:${v}`, l, pc.vistas[v], (p) => { pc.vistas[v] = p; }, { small: true, name: `${pc.nome}-${v}`, ph: 'cole / envie' }),
        h('button.btn.small.ghost', { style: { width: '100%' }, disabled: isB(`vista:${pc.id}:${v}`), onclick: () => genView(pc, v) }, 'Gerar'),
        candidates(pc.vcand[v], pc.vistas[v], async (p) => { pc.vistas[v] = p; await save(ch); rerender(); })))))),
    h('details', null, h('summary', null, 'Instruções das vistas'), ...VIEWS.map(([v, l]) => field(l, h('div', null, promptBox(ch, v, 2), resetPrompt(ch, v))))));
}

function step3d(ch) {
  const ready = ch.pecas.filter((p) => p.img);
  const motor = ch.cfg.motor || 'pixal3d', rig = !!ch.cfg.rig;
  const multiOf = (pc) => pc.usarVistas && Object.values(pc.vistas).some(Boolean);
  const imgsOf = (pc) => ({ front: pc.img, ...(pc.usarVistas ? { left: pc.vistas.left, back: pc.vistas.back, right: pc.vistas.right } : {}) });
  const gen3d = async (list) => {
    if (!list.length) return toast('Marque ao menos uma peça com imagem.', 'bad');
    let custo = '';
    if (motor === 'pixal3d') custo = `Custo aproximado: US$ ${list.reduce((s) => s + (ch.cfg.shape === '1536' ? 0.42 : 0.3), 0).toFixed(2)}.`;
    else custo = (await custo3d(motor, Object.values(imgsOf(list[0])), list[0].faces, rig)) || '';
    if (!confirm(`Gerar o 3D de ${list.length} peça(s) no ${motorNome(motor)}?\n\n${list.map((pc) => `• ${pc.nome}: ${fmtN(Math.min(FACES_MAX[motor], pc.faces))} triângulos${multiOf(pc) && motor !== 'meshy' ? ' (multivista)' : ''}`).join('\n')}\n\n${custo}${rig && motor !== 'pixal3d' ? '\nCom rig (esqueleto) automático.' : ''}\nCada uma leva alguns minutos; rodam 3 por vez.`)) return;
    const one = (pc) => task('3d:' + pc.id, `gerando 3D no ${motorNome(motor)} (alguns minutos)…`, async (ch) => {
      const t0 = Date.now();
      const path = join(ch.dir, `${slug(pc.nome)}-${motor}-${Math.min(FACES_MAX[motor], pc.faces)}-${stamp()}.glb`);
      const r = await gerar3d({ motor, imgs: imgsOf(pc), faces: pc.faces, rig: rig && motor !== 'pixal3d', saida: path, texture: ch.cfg.texture, shape: ch.cfg.shape });
      const s = await glbStats(r.path).catch(() => null);
      pc.glb = [{ path: r.path, motor, info: `${motorNome(motor)} · ` + (s ? `${fmtN(s.tris)} triângulos · ${s.texturas} texturas · ${s.mb.toFixed(1)} MB · ${((Date.now() - t0) / 60000).toFixed(1)} min${r.multi ? ' · multivista' : ''}${rig && motor === 'tripo' ? ' · com rig' : ''}` : 'pronto') + (r.aviso ? ' · ' + r.aviso : '') }, ...(pc.glb || [])].slice(0, 6);
    });
    for (let i = 0; i < list.length; i += 3) await Promise.all(list.slice(i, i + 3).map(one));
  };
  // Montar: juntar as peças, retopologia, rig e animações ficam com a IA do projeto (Blender + skills).
  const projDir = ch.dir.replace(/[\\/]modelos[\\/]personagens[\\/][^\\/]+$/i, '');
  const inProject = projDir !== ch.dir;
  const montar = () => {
    const glbs = ch.pecas.filter((p) => p.glb?.length).map((p) => `- ${p.nome}: ${p.glb[0].path}`);
    if (!glbs.length) return toast('Gere o 3D de ao menos uma peça antes.', 'bad');
    modal('Montar personagem com a IA do projeto', h('div', null,
      h('p', null, 'A IA do projeto vai juntar as peças num personagem só, ajustar a malha, fazer o rig (esqueleto) e aplicar animações, usando o Blender e as skills de modelos detalhados.'),
      h('pre', { style: { whiteSpace: 'pre-wrap', fontSize: '12px' } }, glbs.join('\n'))),
      [{ label: 'Mandar para o chat do projeto', primary: true, run: async () => {
        const msg = `Monte o personagem "${ch.nome}" a partir das peças geradas no criador de personagens (lista e imagens em ${join(ch.dir, 'personagem.json').replace(projDir + '\\', '')}):\n${glbs.join('\n')}\n`
          + `1) Junte as peças num único personagem (alinhar escala e encaixes; a imagem do concept/A-pose é a referência). 2) Retopologia e redução para o orçamento do jogo (skill ajustar-modelos-sogni). 3) Rig: prefira um rig doador do projeto ou Mixamo; Tripo e Meshy também fazem rig automático. 4) Animações básicas (parado, andar, correr, ataque) — de biblioteca, Mixamo ou GEM-X (skill animacao-a-partir-de-video). `
          + `Use as skills criacao-de-modelos-detalhados, blender-para-jogos e assets-e-cenas-3d. Salve o resultado em ${join(ch.dir, 'montado').replace(projDir + '\\', '')}\\ e mostre prints no chat.`;
        await sendMessage({ path: projDir }, msg);
        toast('Pedido enviado ao chat do projeto.', 'ok');
      } }]);
  };
  return step(5, 'Modelos 3D', ready.some((p) => p.glb?.length) ? 'pronto' : null,
    'Cada peça marcada vira um GLB texturizado na pasta do personagem. Depois, "Montar personagem" passa as peças para a IA do projeto juntar, fazer o rig e animar.',
    h('div.optrow', { style: { maxWidth: '760px' } },
      field('Gerador 3D', select(MOTORES3D, motor, (v) => { ch.cfg.motor = v; save(ch); rerender(); })),
      motor === 'pixal3d' ? field('Textura de cor', select([['1024', '1024 px'], ['2048', '2048 px'], ['4096', '4096 px']], ch.cfg.texture, (v) => { ch.cfg.texture = v; save(ch); })) : null,
      motor === 'pixal3d' ? field('Resolução da forma', select([['1024', '1024 (US$ 0,30)'], ['1536', '1536 (US$ 0,42)']], ch.cfg.shape, (v) => { ch.cfg.shape = v; save(ch); rerender(); })) : null,
      motor !== 'pixal3d' ? h('label.row', { style: { gap: '6px', alignSelf: 'flex-end', marginBottom: '14px' }, title: motor === 'meshy' ? 'No Meshy, gera em A-pose (pronto para o rig depois).' : 'O Tripo faz o rig automático depois de gerar.' },
        h('input', { type: 'checkbox', checked: rig, onchange: (e) => { ch.cfg.rig = e.target.checked; save(ch); } }), motor === 'meshy' ? 'A-pose para rig' : 'Rig automático') : null),
    motor === 'meshy' ? h('p.dim', { style: { fontSize: '12px' } }, 'Meshy usa só a imagem de frente e controla os triângulos até 15 mil (smart-topology).') : null,
    motor === 'tripo' ? h('p.dim', { style: { fontSize: '12px' } }, 'Tripo (Studio, pelo MCP) usa as vistas que a peça tiver (multivista) e os créditos do Studio; o Claude conduz o envio e o download.') : null,
    !ready.length ? h('p.dim', null, 'Nenhuma peça com imagem ainda.') : null,
    ...ready.map((pc) => h('div.c3d', null,
      h('img', { src: fileUrl(pc.img) }),
      h('div', { style: { flex: 1, minWidth: 0 } },
        h('div.row', { style: { alignItems: 'center' } },
          h('label.row', { style: { gap: '6px' } }, h('input', { type: 'checkbox', checked: pc.usar3d, onchange: (e) => { pc.usar3d = e.target.checked; save(ch); } }), h('b', null, pc.nome)),
          multiOf(pc) && motor !== 'meshy' ? h('span.pill', null, 'multivista') : null, isB('3d:' + pc.id) ? h('span.row', null, h('span.loader'), h('span.dim', null, getB('3d:' + pc.id))) : null),
        h('div.row', { style: { marginTop: '6px', alignItems: 'center' } },
          h('input', { type: 'number', min: 1000, max: FACES_MAX[motor], step: 1000, value: pc.faces, style: { width: '110px' }, onchange: (e) => { pc.faces = Math.min(700000, Math.max(1000, +e.target.value || 20000)); save(ch); } }),
          h('span.dim', { style: { fontSize: '12px' } }, 'triângulos' + (pc.faces > FACES_MAX[motor] ? ` (máx. ${fmtN(FACES_MAX[motor])} neste gerador)` : '')),
          h('div.chips', null, FACES.map(([n, l]) => h('button.btn.small' + (+pc.faces === n ? '.primary' : ''), { onclick: () => { pc.faces = n; save(ch); rerender(); } }, l))),
          h('button.btn.small', { disabled: isB('3d:' + pc.id), onclick: () => gen3d([pc]) }, 'Gerar só esta')),
        hasE('3d:' + pc.id) ? h('div.cerr', null, getE('3d:' + pc.id)) : null,
        ...(pc.glb || []).slice(0, 3).map((g, gi) => h('div', { style: { fontSize: '12.5px', marginTop: '6px' } },
          h('span', { title: g.path }, g.path.split('\\').pop()), ' ', h('span.dim', null, g.info), ' ',
          gi === 0 ? h('button.btn.small', { onclick: (e) => e.target.replaceWith(miniViewer(g.path)) }, icon('cube', 12), 'Ver 3D') : null))))),
    h('div.row', { style: { marginTop: '10px' } },
      h('button.btn.primary', { disabled: !ready.length, onclick: () => gen3d(ready.filter((p) => p.usar3d && !isB('3d:' + p.id))) }, icon('cube', 14), 'Gerar 3D das peças marcadas'),
      h('button.btn', { disabled: !inProject, title: inProject ? 'A IA do projeto junta as peças, faz o rig e anima' : 'Disponível para personagens salvos dentro de um projeto', onclick: montar }, icon('person', 14), 'Montar personagem'),
      h('button.btn', { onclick: () => call('open_path', { path: ch.dir }) }, icon('folder', 14), 'Abrir pasta do personagem')));
}

// ---------------------------------------------------------------- lista de personagens
async function destinations() {
  const projects = await call('list_projects', { root: app.settings.current_root }).catch(() => []) || [];
  for (const path of app.settings.linked || []) {
    if (projects.some((p) => p.path.toLowerCase() === path.toLowerCase())) continue;
    const p = await call('get_project', { path }).catch(() => null); if (p) projects.push(p);
  }
  return projects;
}
async function discover(projects) {
  const dirs = [galeria(), ...projects.map((p) => join(p.path, 'modelos', 'personagens'))];
  for (const d of dirs) {
    const list = await call('list_dir', { path: d }).catch(() => []) || [];
    for (const e of list) {
      if (!e.is_dir || CHARS.has(e.path)) continue;
      try { const ch = JSON.parse(await call('read_text', { path: join(e.path, 'personagem.json') })); ch.dir = e.path; CHARS.set(e.path, ch); } catch { }
    }
  }
}
function newCharacter(projects, done) {
  const nome = h('input', { placeholder: 'Ex.: Cavaleiro Ruivo', style: { width: '100%' } });
  const dest = select([['', `Galeria geral (${galeria()})`], ...projects.map((p) => [p.path, `${p.meta.titulo || p.folder} › modelos/personagens`])], '');
  modal('Novo personagem', h('div', null, field('Nome', nome), field('Salvar em', dest), h('p.dim', { style: { fontSize: '12.5px' } }, 'No projeto, os GLB aparecem na aba Modelos 3D e a IA encontra tudo em modelos/personagens/.')),
    [{ label: 'Criar', primary: true, run: async () => {
      const n = nome.value.trim(); if (!n) { toast('Dê um nome.', 'bad'); return false; }
      const dir = join(dest.value ? join(dest.value, 'modelos', 'personagens') : galeria(), slug(n));
      if (await call('exists', { path: join(dir, 'personagem.json') })) { toast('Já existe um personagem com esse nome aí.', 'bad'); return false; }
      await call('make_dir', { path: join(dir, 'imagens') });
      const ch = blank(n, dir); CHARS.set(dir, ch); await save(ch);
      curDir = dir; localStorage.setItem('char-cur', dir); done();
    } }]);
  nome.focus();
}

// Ctrl+V cola no quadro selecionado (fora de campos de texto).
document.addEventListener('paste', (e) => {
  if (app.route !== 'character' || !activeSlot) return;
  if (e.target.closest?.('input, textarea')) return;
  const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith('image/'));
  if (!f) return toast('A área de transferência não tem imagem.', 'bad');
  e.preventDefault(); activeSlot.take(f);
});

export async function characterView() {
  const root = h('div.media'), side = h('div.mside'), main = h('div.cmain');
  const projects = await destinations();
  await discover(projects);
  if (!CHARS.has(curDir)) curDir = [...CHARS.keys()][0] || '';
  const paint = () => {
    if (!root.isConnected && root.dataset.on) return;
    const ch = cur();
    clear(side).append(...[
      h('h3', { style: { margin: '0 0 10px' } }, 'Personagens'),
      CHARS.size ? field('Personagem', select([...CHARS.values()].map((c) => [c.dir, c.nome]), curDir, (v) => { curDir = v; localStorage.setItem('char-cur', v); activeSlot = null; paint(); })) : h('p.dim', null, 'Nenhum ainda.'),
      h('div.row', null, h('button.btn.primary', { onclick: () => newCharacter(projects, paint) }, icon('plus', 14), 'Novo personagem'),
        ch ? h('button.btn', { onclick: () => call('open_path', { path: ch.dir }) }, icon('folder', 14), 'Pasta') : null),
      ch ? h('p.dim', { style: { fontSize: '12px', wordBreak: 'break-all' } }, ch.dir) : null,
      ch ? field('Editor das etapas 2 a 4', select([...EDITORS, ['novelai', 'NovelAI V5 com referência do personagem (High, +5 Anlas)'], ...(app.settings.gemini_enabled ? [['gemini', 'Gemini Nano Banana (assinatura, ~45 s)']] : [])], ch.cfg.editor, (v) => { ch.cfg.editor = v; save(ch); })) : null,
      h('p.dim', { style: { fontSize: '12.5px', lineHeight: 1.5 } },
        'Fluxo: concept → A-pose → uma imagem por peça → vistas → 3D. Todas as etapas são opcionais: cole o que já tiver pronto (NovelAI, outra IA) e gere só o que faltar. ',
        'Selecione um quadro com um clique e cole com Ctrl+V.'),
      busy.size ? h('div', null, h('b', { style: { fontSize: '12.5px' } }, 'Rodando agora'), ...[...busy.values()].map((t) => h('div.row', { style: { fontSize: '12.5px' } }, h('span.loader'), t))) : null].filter(Boolean));
    clear(main);
    if (!ch) { main.append(h('div.empty', null, h('h3', null, 'Criador de personagens'), h('p', null, 'Crie um personagem para começar. Ele ganha uma pasta com as imagens de cada etapa e os modelos 3D das peças.'))); return; }
    main.append(h('div.ctitle', null, h('h2', null, ch.nome)), stepConcept(ch), stepPose(ch), stepParts(ch), stepViews(ch), step3d(ch));
  };
  rerender = () => { if (root.isConnected) { const y = main.scrollTop; paint(); main.scrollTop = y; } };
  root.append(side, main); paint(); root.dataset.on = 1;
  return root;
}
