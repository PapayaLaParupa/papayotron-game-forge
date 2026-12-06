import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { NAI_NEG, NAI_TIPOS, NAI_TAMANHOS, NAI_REF_TIPOS, naiCusto, gerarNovelai } from '../novelai.js';
import { MOTORES3D, motorNome, FACES_MAX, custo3d, gerar3d, TRIPO_NOTA } from '../gen3d.js';
import { call, join, fileUrl, fileToB64 } from '../api.js';
import { h, clear, icon, toast, field, select } from '../ui.js';
import { app, midia } from '../main.js';

// Pixal3D (Sogni): imagem → modelo 3D. Faixas de polígonos para escolher rápido (o campo aceita qualquer valor 5.000–700.000).
const POLY_PRESETS = [[5000, 'Mobile 5 mil'], [15000, 'Low-poly 15 mil'], [30000, 'Jogo 30 mil'], [60000, 'Herói 60 mil'], [150000, 'Alto 150 mil'], [700000, 'Máximo 700 mil']];
const fmtN = (n) => Number(n).toLocaleString('pt-BR');
// Conta triângulos, vértices e texturas de um GLB (lê o JSON do arquivo).
export async function glbStats(path) {
  const buf = await (await fetch(fileUrl(path))).arrayBuffer();
  const dv = new DataView(buf), len = dv.getUint32(12, true);
  const j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, len)));
  let tris = 0, verts = 0;
  for (const m of j.meshes || []) for (const p of m.primitives) {
    const pos = j.accessors[p.attributes.POSITION]; verts += pos.count;
    tris += p.indices != null ? j.accessors[p.indices].count / 3 : pos.count / 3;
  }
  return { tris: Math.round(tris), verts, texturas: (j.images || []).length, mb: buf.byteLength / 1048576 };
}
// Visualizador pequeno dentro do histórico (só cria o WebGL ao clicar, para não abrir vários contextos).
export function miniViewer(path) {
  const wrap = h('div', { style: { width: '100%', maxWidth: '520px', height: '340px', position: 'relative', borderRadius: '10px', overflow: 'hidden', background: '#14181e' } });
  const canvas = h('canvas', { style: { width: '100%', height: '100%', display: 'block' } });
  const bar = h('div.row', { style: { position: 'absolute', top: '8px', left: '8px', gap: '6px' } });
  wrap.append(canvas, bar);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, 0.01, 100);
  scene.background = new THREE.Color(0x14181e);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x333333, 1.6)); const sun = new THREE.DirectionalLight(0xffffff, 2); sun.position.set(2, 3, 2); scene.add(sun);
  const ctl = new OrbitControls(cam, canvas); ctl.enableDamping = true; ctl.autoRotate = true; ctl.autoRotateSpeed = 1.2;
  let obj = null, wire = false;
  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(fileUrl(path)).then(g => {
    obj = g.scene; scene.add(obj);
    const box = new THREE.Box3().setFromObject(obj), c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() || 1;
    cam.position.copy(c).add(new THREE.Vector3(r * 0.7, r * 0.45, r * 0.9)); ctl.target.copy(c);
  });
  bar.append(h('button.btn.small', { onclick: () => { wire = !wire; obj?.traverse(o => o.isMesh && [].concat(o.material).forEach(m => m.wireframe = wire)); } }, 'Wireframe'),
    h('button.btn.small', { onclick: () => { ctl.autoRotate = !ctl.autoRotate; } }, 'Girar'));
  const loop = () => {
    if (!wrap.isConnected && wrap.dataset.on) { renderer.dispose(); return; }
    if (wrap.isConnected) { wrap.dataset.on = 1; const w = wrap.clientWidth, hh = wrap.clientHeight; if (canvas.width !== w) { renderer.setSize(w, hh, false); cam.aspect = w / hh; cam.updateProjectionMatrix(); } ctl.update(); renderer.render(scene, cam); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  return wrap;
}

// Alguns modelos do Sogni (ex.: dark_beast_krea2) só rodam com o filtro desligado.
// Campos por provedor/tipo. `to` = onde o valor entra (body da OpenRouter ou params do SDK do Sogni).
const SCHEMA = {
  'openrouter:image': [
    { k: 'aspect_ratio', l: 'Proporção', t: 'sel', o: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '21:9'], v: '1:1', to: 'image_config' },
    { k: 'image_size', l: 'Tamanho', t: 'sel', o: ['', '1K', '2K', '4K'], v: '', to: 'image_config' },
    { k: 'quantidade', l: 'Quantidade', t: 'num', v: 1, min: 1, max: 8 },
    { k: 'quality', l: 'Qualidade', t: 'sel', o: ['', 'low', 'medium', 'high'], v: '', only: 'images' },
    { k: 'background', l: 'Fundo', t: 'sel', o: [['', 'padrão'], ['transparent', 'transparente'], ['opaque', 'opaco']], v: '', only: 'images' },
    { k: 'output_format', l: 'Formato', t: 'sel', o: ['', 'png', 'webp', 'jpeg', 'gif'], v: '', only: 'images' },
    { k: 'temperature', l: 'Temperatura', t: 'num', v: '', step: .1, only: 'chat' },
    { k: 'seed', l: 'Seed', t: 'num', v: '' },
  ],
  'gemini:image': [
    { k: 'proporcao', l: 'Proporção', t: 'sel', o: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '21:9'], v: '1:1' },
    { k: 'quantidade', l: 'Quantidade', t: 'num', v: 1, min: 1, max: 6 },
  ],
  'sogni:image': [
    { k: 'width', l: 'Largura', t: 'num', v: 1024, step: 64 }, { k: 'height', l: 'Altura', t: 'num', v: 1024, step: 64 },
    { k: 'numberOfMedia', l: 'Quantidade', t: 'num', v: 1, min: 1, max: 16 }, { k: 'steps', l: 'Passos', t: 'num', v: '' },
    { k: 'guidance', l: 'Guidance (CFG)', t: 'num', v: '', step: .5 }, { k: 'seed', l: 'Seed', t: 'num', v: '' },
    { k: 'sampler', l: 'Sampler', t: 'txt', v: '' }, { k: 'scheduler', l: 'Scheduler', t: 'txt', v: '' },
    { k: 'tokenType', l: 'Pagar com', t: 'sel', o: ['', 'spark', 'sogni'], v: '' },
    { k: 'outputFormat', l: 'Formato', t: 'sel', o: ['', 'png', 'jpg', 'webp'], v: '' },
  ],
  'sogni:model': [
    { k: 'meshTargetFaces', l: 'Triângulos (5.000–700.000)', t: 'num', v: 30000, min: 5000, max: 700000, step: 1000 },
    { k: 'textureSize', l: 'Textura de cor', t: 'sel', o: [['1024', '1024 px'], ['2048', '2048 px'], ['4096', '4096 px (padrão)']], v: '2048' },
    { k: 'normalMapSize', l: 'Mapa normal', t: 'sel', o: [['512', '512 px'], ['1024', '1024 px'], ['2048', '2048 px (padrão)']], v: '1024' },
    { k: 'ambientOcclusionSize', l: 'Oclusão (AO)', t: 'sel', o: [['256', '256 px'], ['512', '512 px'], ['1024', '1024 px (padrão)']], v: '512' },
    { k: 'shapeResolution', l: 'Resolução da forma', t: 'sel', o: [['1024', '1024 (padrão)'], ['1536', '1536 (mais detalhe, custa mais)']], v: '1024' },
    { k: 'templateVariant', l: 'Recorte do fundo', t: 'sel', o: [['', 'padrão do worker'], ['i23d-birefnet', 'BiRefNet (isola o objeto)']], v: '', single: true },
    { k: 'seed', l: 'Seed', t: 'num', v: '' },
    { k: 'tokenType', l: 'Pagar com', t: 'sel', o: ['', 'spark', 'sogni'], v: '' },
    { k: 'comparar', l: 'Comparar contagens (opcional): uma geração por valor, mesma imagem. Ex.: 5000, 20000, 60000', t: 'txt', v: '', wide: true },
  ],
  // Música (MiniMax Music 3, Ace-Step) e voz (Qwen3-TTS). O texto principal vira o estilo/descrição.
  'sogni:audio': [
    { k: 'duration', l: 'Duração (s)', t: 'num', v: 30, min: 5, max: 600 },
    { k: 'bpm', l: 'BPM (música)', t: 'num', v: '' },
    { k: 'keyscale', l: 'Tom (ex.: A minor)', t: 'txt', v: '' },
    { k: 'outputFormat', l: 'Formato', t: 'sel', o: [['mp3', 'mp3'], ['wav', 'wav'], ['flac', 'flac']], v: 'mp3' },
    { k: 'speaker', l: 'Voz (só Qwen3-TTS Studio)', t: 'sel', o: ['', 'serena', 'vivian', 'uncle_fu', 'ryan', 'aiden', 'ono_anna', 'sohee', 'eric', 'dylan'], v: '' },
    { k: 'instruct', l: 'Direção da voz (TTS: "sussurrando", "voz grave de narrador")', t: 'txt', v: '', wide: true },
    { k: 'lyrics', l: 'Letra da música (vazio = instrumental). Na voz (TTS), o texto falado vai no campo principal', t: 'txt', v: '', wide: true },
    { k: 'tokenType', l: 'Pagar com', t: 'sel', o: ['', 'spark', 'sogni'], v: '' },
  ],
  'sogni:video': [
    { k: 'width', l: 'Largura', t: 'num', v: 832, step: 16 }, { k: 'height', l: 'Altura', t: 'num', v: 480, step: 16 },
    { k: 'duration', l: 'Duração (s)', t: 'num', v: 5 }, { k: 'fps', l: 'FPS', t: 'num', v: 24 },
    { k: 'numberOfMedia', l: 'Quantidade', t: 'num', v: 1 }, { k: 'steps', l: 'Passos', t: 'num', v: '' },
    { k: 'guidance', l: 'Guidance', t: 'num', v: '', step: .5 }, { k: 'seed', l: 'Seed', t: 'num', v: '' },
    { k: 'tokenType', l: 'Pagar com', t: 'sel', o: ['', 'spark', 'sogni'], v: '' },
  ],
};
const cache = { openrouter: null, sogni: null, loras: null };
const st = JSON.parse(localStorage.getItem('media-state') || 'null') || { prov: 'openrouter', type: 'image', model: '', vals: {}, extra: '', saveTo: '' };
const feed = JSON.parse(localStorage.getItem('media-feed') || '[]');
// Gerações que ficaram "gerando…" porque o app fechou no meio nunca vão terminar aqui.
// (O mocap do GEM-X roda num processo próprio e continua: esses itens voltam a ser acompanhados.)
for (const it of feed) if (it.status === 'run' && (it.prov !== 'gemx' || !it.jobId)) { it.status = 'done'; if (!it.files?.length) it.error = 'Interrompida: o app foi fechado durante a geração. Se ela terminou no site do provedor, baixe por lá.'; }
st.mocap = st.mocap || { video: '', start: '', duration: '', fps: '', proj: '' };
const base = (p) => p.split(/[\\/]/).pop();
const stem = (p) => base(p).replace(/\.[^.]+$/, '');
const persist = () => { localStorage.setItem('media-state', JSON.stringify(st)); localStorage.setItem('media-feed', JSON.stringify(feed.slice(-120))); };
/** Abre a Mídia já num provedor/tipo (ex.: a aba Assets pede música ou voz no Sogni). */
export function mediaPreset(patch) { Object.assign(st, patch); persist(); }

export async function mediaView() {
  const root = h('div.media'), side = h('div.mside'), feedEl = h('div.log'), col = h('div.mfeed');
  let refs = [], loraRows = st.loras || [];
  const views = {}; // vistas extras do Pixal3D multi-view (esquerda/costas/direita)
  const projects = await call('list_projects', { root: app.settings.current_root }) || [];
  // Projetos importados (vinculados fora da pasta raiz) também podem receber mídia.
  for (const path of app.settings.linked || []) {
    if (projects.some(p => p.path.toLowerCase() === path.toLowerCase())) continue;
    const p = await call('get_project', { path }).catch(() => null); if (p) projects.push(p);
  }
  const saveDir = () => st.saveTo || midia();

  async function models() {
    try {
      if (st.prov === 'openrouter') {
        if (!cache.openrouter) {
          const data = (await call('openrouter_models')).data;
          cache.orOut = Object.fromEntries(data.map(m => [m.id, m.architecture?.output_modalities || []]));
          cache.openrouter = data.map(m => [m.id, `${m.name}`]);
        }
        return cache.openrouter;
      }
      if (!cache.sogni) { const r = await call('sogni', { request: { op: 'models' } }); if (r.error) throw r.error; cache.sogni = r.models; }
      const is3dModel = (m) => m.media === 'model' || /^pixal3d/i.test(m.id);
      return cache.sogni.filter(m => st.type === 'model' ? is3dModel(m) : !is3dModel(m) && (!m.media || m.media === st.type)).map(m => [m.id, `${m.name || m.id}${m.workerCount != null ? ` · ${m.workerCount} workers` : ''}`]);
    } catch (e) { toast('Não carreguei os modelos: ' + e, 'bad'); return []; }
  }

  // ---------------------------------------------------------------- mocap (GEM-X)
  const qbox = h('div');
  async function paintQueue() {
    let r; try { r = await call('gemx', { args: ['status'] }); } catch (e) { clear(qbox).append(h('p.dim', null, String(e))); return null; }
    clear(qbox);
    if (!r.instalado) {
      qbox.append(h('p', { style: { color: 'var(--warn, #e0a030)', fontSize: '13px' } }, 'GEM-X não instalado. Instale em Ajustes › Mocap por vídeo.'));
      return r;
    }
    const v = r.vram ? `VRAM livre ${r.vram.free} de ${r.vram.total} MB · ` : '';
    qbox.append(h('p.dim', { style: { fontSize: '12.5px', margin: '0 0 6px' } }, `${v}servidor ${r.servidor ? 'ligado' : 'desligado'} · ${r.threads} threads`));
    if (!r.ativos.length) qbox.append(h('p.dim', { style: { fontSize: '12.5px' } }, 'Fila vazia.'));
    for (const j of r.ativos) qbox.append(h('div.row', { style: { fontSize: '12.5px', marginBottom: '4px', alignItems: 'center' } },
      h('span.pill', null, j.quem === 'ia' ? 'IA' : 'você'),
      h('span', { style: { flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, title: `${j.video}\n${j.projeto}` }, `${base(j.video)} · ${j.estado === 'rodando' ? (j.etapa || 'rodando') : (j.etapa || 'na fila')}`),
      h('button.btn.ghost.small', { onclick: async () => { if (confirm('Cancelar este mocap?')) { await call('gemx', { args: ['cancelar', j.id] }); paintQueue(); } } }, '✕')));
    return r;
  }
  const qtimer = setInterval(() => { if (!root.isConnected) return clearInterval(qtimer); if (st.prov === 'gemx') paintQueue(); }, 4000);

  function mocapDirs() {
    const p = st.mocap.proj;
    return p ? { videos: join(p, 'arquivos', 'videos'), out: join(p, 'modelos', 'mocap') } : { videos: midia('mocap'), out: midia('mocap') };
  }
  function paintMocapSide() {
    const m = st.mocap;
    const num = (k, l, ph) => field(l, h('input', { type: 'number', step: .1, min: 0, value: m[k], placeholder: ph, oninput: e => { m[k] = e.target.value; persist(); } }));
    const vid = h('div', { style: { fontSize: '12.5px', margin: '4px 0', wordBreak: 'break-all' } }, m.video ? m.video : h('span.dim', null, 'nenhum vídeo escolhido'));
    side.append(
      h('p.dim', { style: { fontSize: '12.5px' } }, 'Vídeo de uma pessoa (corpo inteiro, câmera parada) → esqueleto 3D animado em GLB. Roda local na GPU, um vídeo por vez. Não serve para criaturas.'),
      field('Vídeo', h('div', null, vid, h('label.btn.small', null, icon('plus', 13), 'Escolher vídeo', h('input', { type: 'file', accept: 'video/*,.gif', style: { display: 'none' }, onchange: async e => {
        const f = e.target.files[0]; if (!f) return;
        const path = join(mocapDirs().videos, f.name);
        toast('Copiando o vídeo…'); await call('write_b64', { path, data: await fileToB64(f) });
        m.video = path; persist(); paintSide();
      } })), h('p.dim', { style: { fontSize: '12px', marginTop: '4px' } }, 'Ou clique em "Mocap" num vídeo gerado no histórico.'))),
      h('div.optrow', null, num('start', 'Início (s)', '0'), num('duration', 'Duração (s)', 'até o fim'), num('fps', 'FPS', 'auto')),
      h('p.dim', { style: { fontSize: '12px' } }, 'Até 120 quadros por vez (4 s a 30 fps; o app baixa o fps até 15 para caber até 8 s). Na RTX 3050: ~2 min fixos + ~4 s por quadro (30 quadros ≈ 4 min).'),
      field('Salvar em', select([['', `Galeria geral (${midia('mocap')})`], ...projects.map(p => [p.path, `${p.meta.titulo || p.folder} › modelos/mocap`])], m.proj, v => { m.proj = v; persist(); })),
      field('Fila do GEM-X', qbox));
    paintQueue();
  }
  async function runMocap(name) {
    const m = st.mocap;
    if (!m.video) return toast('Escolha um vídeo.', 'bad');
    const clip = (name || stem(m.video)).replace(/[\\/:*?"<>|]+/g, '-').trim() || 'clipe';
    const out = join(mocapDirs().out, clip + '.glb');
    const a = ['enviar', m.video, '-o', out, '--quem', 'manual', '--nao-esperar', '--projeto', m.proj || midia()];
    for (const k of ['start', 'duration', 'fps']) if (m[k] !== '' && +m[k] > 0) a.push('--' + k, String(+m[k]));
    const it = { prompt: `${clip} ← ${base(m.video)}`, prov: 'gemx', model: 'GEM-X', status: 'run', files: [], text: 'enviando…' };
    feed.push(it); persist(); paintFeed();
    try {
      const r = await call('gemx', { args: a });
      if (!r.ok) throw r.error;
      it.jobId = r.id; persist(); watchJob(it);
    } catch (e) { it.status = 'done'; it.error = String(e).slice(0, 600); persist(); paintFeed(); }
    paintQueue();
  }
  async function watchJob(it) {
    while (it.status === 'run' && it.jobId) {
      let r; try { r = await call('gemx', { args: ['job', it.jobId] }); } catch { r = null; }
      if (r?.ok) {
        const j = r.job;
        it.text = j.estado === 'fila' ? (j.etapa || 'na fila') : (r.log.trim().split('\n').pop() || j.etapa || j.estado);
        if (j.estado === 'feito') {
          const p = j.resultado?.parts?.[0];
          it.status = 'done'; it.files = [j.saida];
          it.text = p ? `${p.frames} quadros a ${(+j.resultado.fps).toFixed(1)} fps · ${p.inference_s} s de processamento` : 'pronto';
        } else if (j.estado === 'falhou' || j.estado === 'cancelado') { it.status = 'done'; it.error = j.erro || j.estado; }
        persist(); if (root.isConnected) paintFeed();
      } else if (r && !r.ok) { it.status = 'done'; it.error = r.error; persist(); }
      if (it.status !== 'run' || !root.isConnected) break;
      await new Promise(res => setTimeout(res, 2500));
    }
  }

  // Meshy / Tripo: frente (+ vistas no Tripo), triângulos, rig e saldo. Sem modelo nem prompt.
  function paintCli3dSide(motor) {
    const v = st.cli3d = st.cli3d || { faces: 10000, rig: false };
    const faces = h('input', { type: 'number', min: 500, max: FACES_MAX[motor], step: 500, value: Math.min(v.faces, FACES_MAX[motor]), style: { width: '120px' }, onchange: (e) => { v.faces = +e.target.value || 10000; persist(); } });
    side.append(field(`Triângulos (máx. ${fmtN(FACES_MAX[motor])})`, h('div', null, faces, h('div.chips', { style: { marginTop: '6px' } }, POLY_PRESETS.filter(([n]) => n <= FACES_MAX[motor]).map(([n, l]) =>
      h('button.btn.small' + (+v.faces === n ? '.primary' : ''), { onclick: () => { v.faces = n; persist(); paintSide(); } }, l))))));
    side.append(h('label.row', { style: { gap: '6px', margin: '4px 0 10px' } }, h('input', { type: 'checkbox', checked: v.rig, onchange: (e) => { v.rig = e.target.checked; persist(); } }),
      motor === 'tripo' ? 'Rig automático (esqueleto) depois de gerar' : 'Gerar em A-pose (pronto para rig)'));
    const refBox = h('div.chips');
    const paintRefs = () => clear(refBox).append(...refs.map((r, i) => h('span.pill', null, r.name, ' ', h('a', { href: '#', onclick: e => { e.preventDefault(); refs.splice(i, 1); paintRefs(); } }, '✕'))));
    side.append(field('Imagem de frente (obrigatória)', h('div', null,
      h('label.btn.small', null, icon('plus', 13), 'Anexar', h('input', { type: 'file', accept: 'image/*', style: { display: 'none' }, onchange: async e => { refs.length = 0; for (const f of e.target.files) refs.push({ name: f.name, data: await fileToB64(f) }); paintRefs(); } })), refBox)));
    paintRefs();
    if (motor === 'tripo') {
      const VIEWS = [['leftViewImage', 'Vista esquerda'], ['backViewImage', 'Vista de costas'], ['rightViewImage', 'Vista direita']];
      for (const [vk, vl] of VIEWS) side.append(field(vl + ' (opcional; com qualquer uma o Tripo usa a multivista)', h('div.row', null,
        h('label.btn.small', null, icon('plus', 13), views[vk] ? 'Trocar' : 'Anexar', h('input', { type: 'file', accept: 'image/*', style: { display: 'none' }, onchange: async e => { const f = e.target.files[0]; if (f) { views[vk] = { name: f.name, data: await fileToB64(f) }; paintSide(); } } })),
        views[vk] ? h('span.pill', null, views[vk].name, ' ', h('a', { href: '#', onclick: e => { e.preventDefault(); delete views[vk]; paintSide(); } }, '✕')) : h('span.dim', { style: { fontSize: '12px' } }, 'opcional'))));
    }
    const saldo = h('p.dim', { style: { fontSize: '12.5px' } }, 'Consultando o saldo…');
    side.append(saldo);
    if (motor === 'tripo') saldo.textContent = TRIPO_NOTA;
    else call('gen3d', { request: { op: 'saldo', motor } }).then(r => { saldo.textContent = r.ok ? `${motorNome(motor)}: saldo ${r.saldo} créditos${motor === 'tripo' ? ' · cada modelo custa ~110 (o app confere antes)' : ' · imagem→3D com textura costuma custar ~20–30'}` : `${motorNome(motor)}: ${r.error || 'não consegui o saldo'} (a CLI está logada?)`; }).catch(e => { saldo.textContent = String(e); });
    side.append(field('Salvar em', select([['', `Galeria geral (${midia()})`], ...projects.map(p => [join(p.path, 'midia'), p.meta.titulo || p.folder])], st.saveTo, v2 => { st.saveTo = v2; persist(); })));
  }
  async function generateCli3d(nome, motor) {
    if (!refs[0]) return toast('Anexe a imagem de frente.', 'bad');
    const v = st.cli3d || { faces: 10000, rig: false };
    const dir = st.saveTo ? join(st.saveTo.replace(/[\\/]midia$/i, ''), 'modelos', motor) : midia('3d');
    const label = (nome || stem(refs[0].name)).replace(/[\\/:*?"<>|]+/g, '-');
    const imgs = { front: join(dir, '_refs', refs[0].name) };
    await call('write_b64', { path: imgs.front, data: refs[0].data });
    if (motor === 'tripo') for (const [vk, k] of [['leftViewImage', 'left'], ['backViewImage', 'back'], ['rightViewImage', 'right']]) if (views[vk]) { imgs[k] = join(dir, '_refs', `${k}-` + views[vk].name); await call('write_b64', { path: imgs[k], data: views[vk].data }); }
    const c = await custo3d(motor, Object.values(imgs), v.faces, v.rig);
    if (!confirm(`Gerar no ${motorNome(motor)}: ${label}, ${fmtN(Math.min(v.faces, FACES_MAX[motor]))} triângulos${v.rig ? (motor === 'tripo' ? ', com rig' : ', A-pose') : ''}?\n\n${c || ''}`)) return;
    const it = { prompt: `${label} · ${fmtN(Math.min(v.faces, FACES_MAX[motor]))} triângulos`, prov: motor, model: motorNome(motor), status: 'run', files: [], text: 'gerando (alguns minutos)…' };
    feed.push(it); persist(); paintFeed();
    const t0 = Date.now();
    try {
      const stampS = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const r = await gerar3d({ motor, imgs, faces: v.faces, rig: v.rig, saida: join(dir, `${label}-${motor}-${stampS}.glb`) });
      it.files.push(r.path);
      const s = await glbStats(r.path).catch(() => null);
      it.text = `${s ? `${fmtN(s.tris)} triângulos · ${s.texturas} texturas · ${s.mb.toFixed(1)} MB · ` : ''}${((Date.now() - t0) / 60000).toFixed(1)} min${r.multi ? ' · multivista' : ''}${r.aviso ? ' · ' + r.aviso : ''}`;
    } catch (e) { it.error = String(e).slice(0, 600); it.text = ''; }
    it.status = 'done'; persist(); paintFeed();
  }

  // NovelAI V5: effort, tipo (tags padrão), tamanho, referências de personagem/estilo e negativo.
  const naiRefs = []; // [{ name, blob, tipo, forca }] (só nesta sessão do app)
  function paintNovelaiSide() {
    const v = st.nai = { effort: 'medium', tipo: 'geral', tamanho: 'retrato', tags: true, seed: '', n: 1, negative: NAI_NEG, ...(st.nai || {}) };
    ta.placeholder = 'Descreva a imagem (tags estilo booru ou frases). Enter gera.';
    const sel = (opts, key, cb) => select(opts.map(o => [o[0], o[1]]), v[key], (x) => { v[key] = x; persist(); cb?.(); });
    const custo = h('p.dim', { style: { fontSize: '12.5px' } });
    const paintCusto = () => { custo.textContent = naiCusto({ effort: v.effort, refs: naiRefs.length, n: +v.n }); };
    side.append(h('div.optrow', null,
      field('Effort', sel([['medium', 'Medium (padrão, mais barato)'], ['high', 'High']], 'effort', paintCusto)),
      field('Tipo (tags padrão)', sel(NAI_TIPOS, 'tipo'))),
      h('div.optrow', null,
        field('Tamanho', sel(NAI_TAMANHOS, 'tamanho')),
        field('Quantidade', sel([[1, '1'], [2, '2'], [3, '3'], [4, '4']], 'n', paintCusto)),
        field('Seed', h('input', { type: 'number', value: v.seed, placeholder: 'aleatória', style: { width: '120px' }, onchange: (e) => { v.seed = e.target.value; persist(); } }))),
      h('label.row', { style: { gap: '6px', margin: '2px 0 8px' } }, h('input', { type: 'checkbox', checked: v.tags, onchange: (e) => { v.tags = e.target.checked; persist(); } }), 'Somar minhas tags padrão do tipo (skill novelai)'));
    // referências
    const box = h('div');
    const paintRefs = () => {
      clear(box).append(...naiRefs.map((r, i) => h('div.row', { style: { gap: '6px', marginBottom: '6px', alignItems: 'center' } },
        h('img', { src: URL.createObjectURL(r.blob), style: { width: '44px', height: '44px', objectFit: 'cover', borderRadius: '6px' } }),
        select(NAI_REF_TIPOS, r.tipo, (x) => { r.tipo = x; }),
        h('input', { type: 'number', min: 0.1, max: 5, step: 0.05, value: r.forca, title: 'Força (0,1 a 5)', style: { width: '70px' }, onchange: (e) => { r.forca = +e.target.value || 1; } }),
        h('button.btn.ghost.small', { onclick: () => { naiRefs.splice(i, 1); paintRefs(); paintCusto(); } }, '✕'))),
        h('label.btn.small', null, icon('plus', 13), 'Referência', h('input', { type: 'file', accept: 'image/*', multiple: true, style: { display: 'none' }, onchange: (e) => {
          for (const f of e.target.files) if (naiRefs.length < 8) naiRefs.push({ name: f.name, blob: f, tipo: 'character&style', forca: 1 });
          paintRefs(); paintCusto();
        } })));
    };
    paintRefs(); paintCusto();
    side.append(field('Referências precisas (personagem, estilo, roupa; até 8; força 0,1–5)', box), custo,
      field('Negativo', h('textarea', { rows: 4, value: v.negative, style: { width: '100%', fontSize: '12px' }, oninput: (e) => { v.negative = e.target.value; persist(); } })),
      h('button.btn.small.ghost', { onclick: () => { v.negative = NAI_NEG; persist(); paintSide(); } }, 'Voltar ao negativo padrão'),
      field('Salvar em', select([['', `Galeria geral (${midia()})`], ...projects.map(p => [join(p.path, 'midia'), p.meta.titulo || p.folder])], st.saveTo, x => { st.saveTo = x; persist(); })));
  }
  async function generateNovelai(prompt) {
    const v = st.nai || {};
    const tam = (NAI_TAMANHOS.find(x => x[0] === v.tamanho) || NAI_TAMANHOS[0])[2];
    const it = { prompt, prov: 'novelai', model: `NovelAI V5 ${naiRefs.length || v.effort === 'high' ? 'Full (High)' : 'Medium'}${naiRefs.length ? ` · ${naiRefs.length} ref.` : ''}`, status: 'run', files: [] };
    feed.push(it); persist(); paintFeed();
    try {
      it.files = await gerarNovelai({ prompt, tipo: v.tipo, tags: v.tags !== false, negative: v.negative || NAI_NEG, effort: v.effort, tamanho: tam, seed: v.seed, n: +v.n || 1,
        refs: naiRefs.map(r => ({ src: r.blob, tipo: r.tipo, forca: r.forca })), saidaDir: st.saveTo ? join(st.saveTo, 'novelai') : midia('novelai'), nome: prompt.slice(0, 40) });
    } catch (e) { it.error = String(e).slice(0, 600); }
    it.status = 'done'; persist(); paintFeed();
  }

  async function paintSide() {
    clear(side);
    const seg = (opts, key, cb) => h('div.seg', null, opts.map(([v, l]) => h('button' + (st[key] === v ? '.on' : ''), { onclick: () => { st[key] = v; cb?.(); persist(); paintSide(); } }, l)));
    const gemOn = !!app.settings.gemini_enabled;
    if (st.prov === 'gemini' && !gemOn) st.prov = 'openrouter';
    side.append(field('Provedor', seg([['openrouter', 'OpenRouter'], ['sogni', 'Sogni'], ['novelai', 'NovelAI'], ...(gemOn ? [['gemini', 'Gemini']] : []), ['gemx', 'Mocap (GEM-X)']], 'prov', () => { st.model = ''; if (['openrouter', 'gemini', 'novelai'].includes(st.prov)) st.type = 'image'; })));
    ta.placeholder = st.prov === 'gemx' ? 'Nome do clipe (ex.: chute-alto). Vazio = nome do vídeo. Enter envia.' : 'Descreva a imagem ou o vídeo… (Enter gera)';
    if (st.prov === 'gemx') return paintMocapSide();
    if (st.prov === 'novelai') return paintNovelaiSide();
    if (st.prov !== 'sogni' && st.type === 'model') st.type = 'image';
    if (st.prov === 'sogni' || st.prov === 'gemini') side.append(field('Tipo', seg([['image', 'Imagem'], ['video', st.prov === 'gemini' ? 'Vídeo (Omni)' : 'Vídeo'], ...(st.prov === 'sogni' ? [['model', 'Modelo 3D'], ['audio', 'Áudio']] : [])], 'type', () => { st.model = ''; })));
    const is3d = st.prov === 'sogni' && st.type === 'model';
    if (is3d) ta.placeholder = 'Nome do modelo (opcional; o 3D sai da imagem de frente, sem prompt). Enter gera.';
    if (st.prov === 'sogni' && st.type === 'audio') ta.placeholder = 'Música: estilo e clima (ex.: "dark ambient, cello, slow"). Voz (TTS): o texto a ser falado. Enter gera.';
    // Gerador 3D: Pixal3D (Sogni) ou Meshy / Tripo pelas CLIs já logadas no PC.
    const motor = is3d ? (st.motor3d || 'pixal3d') : 'pixal3d';
    if (is3d) {
      side.append(field('Gerador 3D', seg(MOTORES3D, 'motor3d')));
      if (motor !== 'pixal3d') return paintCli3dSide(motor);
    }
    if (st.prov === 'gemini' && st.type === 'video') {
      side.append(h('p', { style: { fontSize: '13px', lineHeight: '1.5' } },
        'O Omni não está no Antigravity CLI, então a assinatura não cobre vídeo por aqui. Os caminhos são: ',
        h('b', null, 'Google Flow'), ' (à mão no navegador, se a sua assinatura incluir) ou a ', h('b', null, 'API do Gemini'),
        ', que cobra por segundo e precisa de uma chave do AI Studio com faturamento. Quando você criar a chave, dá para ligar o Omni aqui.'),
        h('button.btn.small', { onclick: () => call('open_path', { path: 'https://flow.google.com/' }) }, 'Abrir o Google Flow'));
      return;
    }
    const msel = h('select', { style: { width: '100%' } }, h('option', null, 'carregando modelos…'));
    if (st.prov === 'gemini') side.append(h('p.dim', { style: { fontSize: '12.5px' } }, 'Nano Banana pela sua assinatura (cota de imagens da assinatura Google). Uma imagem por vez, ~45 s cada, sempre em JPG: "fundo transparente" vira um xadrez desenhado.'));
    else side.append(field('Modelo', msel));
    const hadMeta = !!cache.orOut;
    if (st.prov !== 'gemini') models().then(list => {
      clear(msel).append(...list.map(([v, l]) => h('option', { value: v, selected: v === st.model }, l)));
      if (!st.model && list[0]) st.model = list[0][0]; msel.value = st.model;
      if (st.prov === 'openrouter' && !hadMeta && cache.orOut) paintSide(); // agora sabemos quais campos valem
    });
    msel.onchange = () => { st.model = msel.value; persist(); if (st.prov === 'openrouter') paintSide(); };

    const key = `${st.prov}:${st.type}`; st.vals[key] = st.vals[key] || {};
    const vals = st.vals[key];
    const grid = h('div.optrow');
    const outs = st.prov === 'openrouter' ? cache.orOut?.[st.model] : null;
    const ep = outs && outs.length ? (outs.includes('text') ? 'chat' : 'images') : null;
    const multi = /multiview/i.test(st.model || '');
    const wideFields = [];
    for (const f of SCHEMA[key] || []) {
      if (f.only && ep && f.only !== ep) continue;
      if (f.single && multi) continue;
      const v = vals[f.k] ?? f.v;
      const inp = f.t === 'sel' ? select(f.o.map(o => Array.isArray(o) ? o : [o, o || 'padrão']), String(v), x => { vals[f.k] = x; persist(); })
        : h('input', { type: f.t === 'num' ? 'number' : 'text', value: v, step: f.step || 1, min: f.min, max: f.max, style: f.wide ? { width: '100%' } : null, oninput: e => { vals[f.k] = e.target.value; persist(); } });
      if (f.k === 'meshTargetFaces') {
        // Atalhos de polígonos + valor livre
        wideFields.push(field(f.l, h('div', null, inp, h('div.chips', { style: { marginTop: '6px' } }, POLY_PRESETS.map(([n, l]) =>
          h('button.btn.small' + (+(vals[f.k] ?? f.v) === n ? '.primary' : ''), { onclick: () => { vals[f.k] = n; persist(); paintSide(); } }, l))))));
      } else if (f.wide) wideFields.push(field(f.l, inp));
      else grid.append(field(f.l, inp));
    }
    side.append(...wideFields.slice(0, 1), grid, ...wideFields.slice(1));
    if (is3d) {
      const est = h('p.dim', { style: { fontSize: '12.5px' } }, 'Custo: consultando o Sogni…');
      side.append(est);
      const showEst = (c) => { est.textContent = `Custo estimado pelo Sogni: ~${Math.round(+c.spark)} Spark (≈ US$ ${(+c.usd).toFixed(2)}) por modelo · ${c.dailyFairUsePct != null ? c.dailyFairUsePct + '% do uso justo diário · ' : ''}~${Math.round((c.estimatedTotalSeconds || 120) / 60)} min estimados (no teste real levou ~7 min). A estimativa não muda com as opções de malha e textura.`; };
      if (cache.est3d?.[st.model]) showEst(cache.est3d[st.model]);
      else if (st.model) call('sogni', { request: { op: 'estimar', model: st.model } }).then(r => { if (r.estimativa) { cache.est3d = { ...(cache.est3d || {}), [st.model]: r.estimativa }; showEst(r.estimativa); } else est.textContent = 'Não consegui a estimativa de custo.'; }).catch(() => { est.textContent = 'Não consegui a estimativa de custo.'; });
      if (multi) {
        const VIEWS = [['leftViewImage', 'Vista esquerda (o lado esquerdo DELE virado para a câmera)'], ['backViewImage', 'Vista de costas'], ['rightViewImage', 'Vista direita (o lado direito DELE virado para a câmera)']];
        for (const [vk, vl] of VIEWS) side.append(field(vl, h('div.row', null,
          h('label.btn.small', null, icon('plus', 13), views[vk] ? 'Trocar' : 'Anexar', h('input', { type: 'file', accept: 'image/*', style: { display: 'none' }, onchange: async e => { const f = e.target.files[0]; if (f) { views[vk] = { name: f.name, data: await fileToB64(f) }; paintSide(); } } })),
          views[vk] ? h('span.pill', null, views[vk].name, ' ', h('a', { href: '#', onclick: e => { e.preventDefault(); delete views[vk]; paintSide(); } }, '✕')) : h('span.dim', { style: { fontSize: '12px' } }, 'opcional'))));
      }
    }

    if (st.prov === 'sogni' && !is3d) {
      const lbox = h('div');
      const paintL = () => {
        clear(lbox).append(h('div.row', { style: { justifyContent: 'space-between', marginBottom: '6px' } }, h('span.muted', { style: { fontSize: '12.5px' } }, 'LoRAs'),
          h('button.btn.small', { onclick: async () => { if (!cache.loras) { const r = await call('sogni', { request: { op: 'loras' } }); cache.loras = r.loras || []; } loraRows.push({ id: cache.loras[0]?.id || '', s: 0.7 }); st.loras = loraRows; persist(); paintL(); } }, icon('plus', 13), 'LoRA')));
        loraRows.forEach((r, i) => lbox.append(h('div.row', { style: { marginBottom: '6px' } },
          select((cache.loras || [{ id: r.id, name: r.id }]).map(l => [l.id, l.name + (l.ui?.default ? ` (${l.ui.default})` : '')]), r.id, v => { r.id = v; persist(); }),
          h('input', { type: 'number', step: .05, value: r.s, style: { width: '74px' }, oninput: e => { r.s = +e.target.value; persist(); } }),
          h('button.btn.ghost', { onclick: () => { loraRows.splice(i, 1); persist(); paintL(); } }, '✕'))));
      };
      paintL(); side.append(lbox);
    }
    const refBox = h('div.chips');
    const paintRefs = () => clear(refBox).append(...refs.map((r, i) => h('span.pill', null, r.name, ' ', h('a', { href: '#', onclick: e => { e.preventDefault(); refs.splice(i, 1); paintRefs(); } }, '✕'))));
    side.append(field(is3d ? 'Imagem de frente (obrigatória; só a primeira é usada)' : st.prov === 'sogni' ? 'Imagem inicial / referências' : 'Imagens de referência (edição)', h('div', null,
      h('label.btn.small', null, icon('plus', 13), 'Anexar', h('input', { type: 'file', multiple: !is3d, accept: 'image/*', style: { display: 'none' }, onchange: async e => {
        if (is3d) refs.length = 0;
        for (const f of e.target.files) refs.push({ name: f.name, data: await fileToB64(f) }); paintRefs();
      } })), refBox)));
    if (st.prov !== 'gemini') side.append(field('Parâmetros extras (JSON, entra direto no pedido)', h('textarea', { rows: 4, value: st.extra, placeholder: st.prov === 'sogni' ? '{"negativePrompt":"…", "startingImageStrength":0.6}' : '{"provider":{"order":["openai"]}}', style: { width: '100%', fontFamily: 'Consolas, monospace', fontSize: '12px' }, oninput: e => { st.extra = e.target.value; persist(); } })));
    side.append(field('Salvar em', select([['', `Galeria geral (${midia()})`], ...projects.map(p => [join(p.path, 'midia'), p.meta.titulo || p.folder])], st.saveTo, v => { st.saveTo = v; persist(); })));
  }

  function paintFeed() {
    clear(feedEl);
    if (!feed.length) feedEl.append(h('div.empty', null, h('h3', null, 'Gerador de mídia'), h('p', null, 'Escolha o provedor, o modelo e as opções à esquerda e descreva o que quer. Gera direto pela API, sem gastar o uso do Claude.')));
    for (const it of feed) {
      feedEl.append(h('div.msg.user', null, it.prompt, h('span.q', { style: { color: 'var(--muted)' } }, `${it.prov} · ${it.model}`)));
      const box = h('div.msg.ai', { style: { width: '100%', maxWidth: '100%' } });
      if (it.status === 'run') box.append(h('div.row', null, h('span.loader'), h('span.muted', null, 'gerando…')));
      if (it.error) box.append(h('div', { style: { color: 'var(--bad)' } }, it.error));
      if (it.text) box.append(h('p.muted', null, it.text));
      if (it.status === 'run' && it.prov === 'gemx' && it.jobId) box.append(h('button.btn.ghost.small', { onclick: async () => { if (confirm('Cancelar este mocap?')) await call('gemx', { args: ['cancelar', it.jobId] }); } }, 'Cancelar'));
      if (it.files?.length) box.append(h('div.results', null, it.files.map(f => /\.(mp3|wav|flac|ogg)$/i.test(f)
        ? h('div', { style: { width: '100%' } }, h('audio', { src: fileUrl(f), controls: true, style: { width: '100%' } }), h('div.dim', { style: { fontSize: '12px', wordBreak: 'break-all' } }, f))
        : /\.(mp4|webm|mov)$/i.test(f)
        ? h('div', null, h('video', { src: fileUrl(f), controls: true, loop: true }),
          h('button.btn.small', { title: 'Tirar a animação 3D deste vídeo com o GEM-X', onclick: () => { st.prov = 'gemx'; st.mocap.video = f; persist(); paintSide(); toast('Vídeo escolhido para o mocap. Ajuste o trecho e envie.', 'ok'); } }, 'Mocap'))
        : /\.glb$/i.test(f)
          ? h('div', { style: { fontSize: '13px', width: '100%' } }, h('div', { style: { wordBreak: 'break-all', marginBottom: '6px' } }, f),
            ['sogni', 'meshy', 'tripo'].includes(it.prov) ? h('button.btn.small', { onclick: (e) => { const v = miniViewer(f); e.target.replaceWith(v); } }, icon('cube', 13), 'Ver 3D') : null,
            h('button.btn.small', { onclick: () => call('open_path', { path: f.replace(/[\\/][^\\/]*$/, '') }) }, icon('folder', 13), 'Abrir pasta'),
            h('span.dim', { style: { marginLeft: '8px' } }, /[\\/]modelos[\\/]/i.test(f) ? 'Aparece na aba Modelos do projeto.' : ''))
          : h('img', { src: fileUrl(f), title: f, onclick: () => call('open_path', { path: f }) }))));
      feedEl.append(box);
    }
    feedEl.scrollTop = feedEl.scrollHeight;
  }

  async function generate(prompt) {
    if (!st.model && st.prov !== 'gemini') return toast('Escolha um modelo.', 'bad');
    let extra = {}; try { extra = st.extra.trim() ? JSON.parse(st.extra) : {}; } catch { return toast('JSON extra inválido.', 'bad'); }
    const key = `${st.prov}:${st.type}`, vals = { ...(st.vals[key] || {}) };
    const it = { prompt, prov: st.prov, model: st.prov === 'gemini' ? 'Nano Banana (assinatura)' : st.model, status: 'run', files: [] }; feed.push(it); paintFeed();
    const stamp = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const dir = saveDir();
    try {
      if (st.prov === 'gemini') {
        // Pelo Antigravity CLI (cota de imagens da assinatura Google). Uma chamada por imagem, em sequência.
        const n = Math.max(1, Math.min(6, +vals.quantidade || 1));
        const refArgs = [];
        for (const r of refs) { const tmp = join(dir, '_ref-' + r.name); await call('write_b64', { path: tmp, data: r.data }); refArgs.push('--ref', tmp); }
        for (let i = 0; i < n; i++) {
          const r = await call('gemini', { args: ['imagem', '--prompt', prompt, '--proporcao', vals.proporcao || '1:1', '-o', join(dir, `${stamp()}-${i}.jpg`), ...refArgs] });
          if (!r.ok) throw r.error;
          it.files.push(r.arquivo); it.text = `${it.files.length} de ${n} · ${r.segundos} s a última`; persist(); paintFeed();
        }
      } else if (st.prov === 'openrouter') {
        const n = Math.max(1, +vals.quantidade || 1);
        const has = (k) => vals[k] !== '' && vals[k] != null;
        const imageConfig = {}; for (const f of SCHEMA[key]) { const v = vals[f.k] ?? f.v; if (f.to === 'image_config' && v) imageConfig[f.k] = v; }
        const inputRefs = refs.map(r => ({ type: 'image_url', image_url: { url: r.data } }));
        // Modelos só de imagem (sem saída de texto, ex.: gpt-image-2.6) vão para POST /images.
        const outs = cache.orOut?.[st.model];
        let endpoint = outs && outs.length && !outs.includes('text') ? 'images' : 'chat';
        const chatBody = () => {
          const b = { model: st.model, modalities: ['image', 'text'], messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, ...inputRefs] }], image_config: imageConfig, ...extra };
          if (has('temperature')) b.temperature = +vals.temperature;
          if (has('seed')) b.seed = +vals.seed;
          return b;
        };
        const imagesBody = () => {
          const b = { model: st.model, prompt };
          if (imageConfig.aspect_ratio) b.aspect_ratio = imageConfig.aspect_ratio;
          if (imageConfig.image_size) b.resolution = imageConfig.image_size;
          for (const k of ['quality', 'background', 'output_format']) if (has(k)) b[k] = vals[k];
          if (has('seed')) b.seed = +vals.seed;
          if (inputRefs.length) b.input_references = inputRefs;
          return { ...b, ...extra };
        };
        let cost = 0;
        for (let i = 0; i < n; i++) {
          let r;
          try { r = await call('openrouter_generate', { body: endpoint === 'images' ? imagesBody() : chatBody(), endpoint }); }
          catch (e) {
            // A OpenRouter avisa quando o modelo só aceita o endpoint de imagens: troca e tenta de novo.
            if (endpoint === 'chat' && /api\/v1\/images/.test(String(e))) { endpoint = 'images'; r = await call('openrouter_generate', { body: imagesBody(), endpoint }); }
            else throw e;
          }
          if (typeof r.usage?.cost === 'number') cost += r.usage.cost;
          const urls = [];
          if (endpoint === 'images') for (const d of r.data || []) { if (d.b64_json) urls.push(`data:${d.media_type || 'image/png'};base64,${d.b64_json}`); else if (d.url) urls.push(d.url); }
          else {
            const msg = r.choices?.[0]?.message || {};
            if (msg.content && typeof msg.content === 'string') it.text = msg.content.slice(0, 400);
            for (const im of msg.images || []) urls.push(im.image_url?.url || im.url);
          }
          for (const [j, url] of urls.entries()) {
            const ext = (/^data:image\/(\w+)/.exec(url) || [, 'png'])[1];
            const path = join(dir, `${stamp()}-${i}${j}.${ext === 'jpeg' ? 'jpg' : ext}`);
            if (url.startsWith('data:')) await call('write_b64', { path, data: url }); else await call('download_to', { url, path });
            it.files.push(path); paintFeed();
          }
        }
        if (cost) it.text = `${it.text ? it.text + ' · ' : ''}custo US$ ${cost.toFixed(4)}`;
        if (!it.files.length && !it.text) it.error = 'Nenhuma imagem voltou. Esse modelo gera imagem?';
      } else {
        const params = { modelId: st.model, positivePrompt: prompt };
        for (const [k, v] of Object.entries(vals)) if (v !== '' && v != null) params[k] = isNaN(v) ? v : +v;
        if (params.width || params.height) params.sizePreset = 'custom';
        if (loraRows.length) { params.loras = loraRows.map(l => l.id); params.loraStrengths = loraRows.map(l => l.s); }
        if (refs[0]) { const tmp = join(dir, '_ref-' + refs[0].name); await call('write_b64', { path: tmp, data: refs[0].data }); params.startingImage = 'file:' + tmp; }
        Object.assign(params, extra);
        const run = () => call('sogni', { request: { op: 'generate', type: st.type, params } });
        let r = await run();
        // "allJobsCompleted"/"genfailure": o job terminou sem entregar (worker falhou). Tenta mais uma vez.
        if (r.error && /allJobsCompleted|genfailure/i.test(r.error)) r = await run();
        if (r.error) {
          if (/allJobsCompleted|genfailure/i.test(r.error)) throw 'O Sogni terminou o pedido sem entregar imagem, duas vezes seguidas (falha do worker). Tente de novo ou troque o modelo.';
          throw r.error;
        }
        for (const [i, url] of (r.urls || []).entries()) {
          const ext = (/\.(\w{3,4})(\?|$)/.exec(url) || [, st.type === 'video' ? 'mp4' : st.type === 'audio' ? (params.outputFormat || 'mp3') : 'png'])[1];
          const path = join(dir, `${stamp()}-${i}.${ext}`); await call('download_to', { url, path }); it.files.push(path); paintFeed();
        }
      }
    } catch (e) { it.error = String(e).slice(0, 600); }
    it.status = 'done'; persist(); paintFeed();
  }

  // Pixal3D: uma geração por meta de triângulos (o "comparar" roda várias com a mesma imagem, 3 por vez).
  async function generate3d(nome) {
    if (!st.model) return toast('Escolha um modelo.', 'bad');
    if (!refs[0]) return toast('Anexe a imagem de frente.', 'bad');
    let extra = {}; try { extra = st.extra.trim() ? JSON.parse(st.extra) : {}; } catch { return toast('JSON extra inválido.', 'bad'); }
    const vals = { ...(st.vals['sogni:model'] || {}) };
    const multi = /multiview/i.test(st.model);
    const metas = String(vals.comparar || '').split(/[,;\s]+/).map(x => +x.replace(/\./g, '')).filter(n => n >= 5000 && n <= 700000);
    const list = metas.length ? [...new Set(metas)] : [Math.min(700000, Math.max(5000, +(vals.meshTargetFaces ?? 30000) || 30000))];
    const c = cache.est3d?.[st.model];
    if (list.length > 1 && !confirm(`Gerar ${list.length} modelos (${list.map(fmtN).join(', ')} triângulos) com a mesma imagem?${c ? `\n\nCusto estimado: ~${Math.round(+c.spark * list.length)} Spark no total.` : ''}`)) return;
    // Projeto → modelos/sogni (aparece na aba Modelos 3D); galeria → <mídia>\3d
    const dir = st.saveTo ? join(st.saveTo.replace(/[\\/]midia$/i, ''), 'modelos', 'sogni') : midia('3d');
    const stamp = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const label = (nome || stem(refs[0].name)).replace(/[\\/:*?"<>|]+/g, '-');
    const front = join(dir, '_refs', refs[0].name); await call('write_b64', { path: front, data: refs[0].data });
    const base = { modelId: st.model, positivePrompt: '', numberOfMedia: 1, startingImage: 'file:' + front };
    for (const k of ['textureSize', 'normalMapSize', 'ambientOcclusionSize', 'shapeResolution', 'seed']) { const f = SCHEMA['sogni:model'].find(x => x.k === k); const v = vals[k] ?? f.v; if (v !== '' && v != null) base[k] = +v; }
    if (vals.tokenType) base.tokenType = vals.tokenType;
    if (!multi && vals.templateVariant) base.templateVariant = vals.templateVariant;
    if (multi) for (const [vk, v] of Object.entries(views)) { const p = join(dir, '_refs', `${vk}-` + v.name); await call('write_b64', { path: p, data: v.data }); base[vk] = 'file:' + p; }
    Object.assign(base, extra);
    const one = async (n) => {
      const it = { prompt: `${label} · meta ${fmtN(n)} triângulos`, prov: 'sogni', model: st.model, status: 'run', files: [], text: `gerando a partir de ${refs[0].name}…` };
      feed.push(it); persist(); paintFeed();
      const t0 = Date.now();
      try {
        const params = { ...base, meshTargetFaces: n };
        const run = () => call('sogni', { request: { op: 'generate', type: 'model', params } });
        let r = await run();
        if (r.error && /allJobsCompleted|genfailure/i.test(r.error)) r = await run();
        if (r.error) throw r.error;
        const url = (r.urls || [])[0]; if (!url) throw 'O Sogni não devolveu o modelo.';
        const path = join(dir, `${label}-${n}-${stamp()}.glb`);
        await call('download_to', { url, path }); it.files.push(path);
        const s = await glbStats(path).catch(() => null);
        const min = ((Date.now() - t0) / 60000).toFixed(1);
        it.text = s ? `pedido ${fmtN(n)} → veio ${fmtN(s.tris)} triângulos (${Math.round(s.tris / n * 100)}%) · ${fmtN(s.verts)} vértices · ${s.texturas} texturas · ${s.mb.toFixed(1)} MB · ${min} min` : `pronto em ${min} min`;
      } catch (e) { it.error = String(e).slice(0, 600); it.text = ''; }
      it.status = 'done'; persist(); paintFeed();
    };
    for (let i = 0; i < list.length; i += 3) await Promise.all(list.slice(i, i + 3).map(one));
  }

  const ta = h('textarea', { placeholder: 'Descreva a imagem ou o vídeo… (Enter gera)' });
  const go = () => {
    const t = ta.value.trim();
    if (st.prov === 'gemx') { ta.value = ''; return runMocap(t); }
    if (st.prov === 'novelai') { if (t) { ta.value = ''; generateNovelai(t); } return; }
    if (st.prov === 'sogni' && st.type === 'model' && (st.motor3d || 'pixal3d') !== 'pixal3d') { ta.value = ''; return generateCli3d(t, st.motor3d); }
    if (st.prov === 'sogni' && st.type === 'model') { ta.value = ''; return generate3d(t); }
    if (t) { ta.value = ''; generate(t); }
  };
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go(); } });
  col.append(h('div.toolbar', null, h('b', null, 'Gerador de mídia'), h('div.grow'),
    h('button.btn.small', { onclick: () => call('open_path', { path: saveDir() }).catch(() => toast('Pasta ainda não existe.')) }, icon('folder', 14), 'Abrir pasta'),
    h('button.btn.small', { onclick: () => { feed.length = 0; persist(); paintFeed(); } }, 'Limpar histórico')),
    feedEl, h('div.composer', null, ta, h('button.btn.primary', { onclick: go }, icon('spark', 16), 'Gerar')));
  root.append(side, col);
  await paintSide(); paintFeed();
  for (const it of feed) if (it.prov === 'gemx' && it.status === 'run' && it.jobId) watchJob(it);
  return root;
}
