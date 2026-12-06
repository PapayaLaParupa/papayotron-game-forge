// Assets do jogo: inventário por tipo (modelos, texturas, áudio, vídeos, animações, fontes), origem e avisos de peso.
// Só lê: nada é movido. Os modelos 3D continuam no visualizador (seção "Visualizador 3D").
import { call, join, fileUrl, dirname } from '../api.js';
import { h, clear, icon, modal, toast, field } from '../ui.js';
import { app, go } from '../main.js';
import { viewerView } from './viewer3d.js';
import { glbStats, miniViewer, mediaPreset } from './media.js';
import { sendMessage } from './chat.js';

const SECOES = [['geral', 'Visão geral'], ['modelo', 'Modelos 3D'], ['textura', 'Texturas e imagens'], ['audio', 'Áudio'], ['animacao', 'Animações'], ['video', 'Vídeos'], ['fonte', 'Fontes'], ['viewer', 'Visualizador 3D']];
const fmtN = (n) => Number(n).toLocaleString('pt-BR');
const mb = (b) => (!b ? '0 KB' : b >= 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB');
// Limites dos avisos (ajustáveis no futuro): o que costuma pesar no jogo.
const LIM = { modeloMB: 30, tris: 100000, texMB: 8, texPx: 4096, wavMB: 20 };
// Origem pelo caminho (pastas que os geradores usam) ou pelo registro .papayotron/assets.json (a IA anota nas rodadas).
const ORIGENS = [[/sogni|pixal/i, 'Sogni'], [/meshy/i, 'Meshy'], [/tripo/i, 'Tripo'], [/novelai/i, 'NovelAI'], [/elevenlabs|eleven/i, 'ElevenLabs'], [/suno/i, 'Suno'],
  [/mixamo/i, 'Mixamo'], [/gemx|mocap/i, 'GEM-X'], [/personagens[\\/]/i, 'Criador de personagens'], [/blender|\.blend$/i, 'Blender'], [/kenney|quaternius|polyhaven|ambientcg/i, 'Banco gratuito']];

const stats = new Map(); // caminho -> {tris} (medido sob demanda)
export async function assetsView(p) {
  const root = h('div.assets'), nav = h('div.assetnav'), body = h('div.assetbody');
  root.append(nav, body);
  let sec = localStorage.getItem('assets-sec:' + p.path) || 'geral', items = [], reg = {}, filtro = '';
  try { reg = JSON.parse(await call('read_text', { path: join(p.path, '.papayotron', 'assets.json') })); } catch { }
  const origem = (it) => reg[it.rel]?.origem || (ORIGENS.find(([re]) => re.test(it.rel)) || [, ''])[1];
  const aviso = (it) => {
    const a = [];
    if (it.kind === 'modelo' && it.size > LIM.modeloMB * 1e6) a.push(`arquivo pesado (${mb(it.size)})`);
    const st = stats.get(it.path);
    if (st?.tris > LIM.tris) a.push(`${fmtN(st.tris)} triângulos`);
    if (it.kind === 'textura' && it.size > LIM.texMB * 1e6) a.push(`textura pesada (${mb(it.size)})`);
    if (st?.px > LIM.texPx) a.push(`${st.px} px`);
    if (it.kind === 'audio' && it.ext === 'wav' && it.size > LIM.wavMB * 1e6) a.push('WAV grande: converter para OGG');
    return a;
  };

  async function load() {
    body.replaceChildren(h('p.dim', { style: { padding: '20px' } }, 'Lendo os assets do projeto…'));
    items = await call('assets_scan', { project: p.path });
    paint();
  }
  function paintNav() {
    const count = (k) => k === 'geral' || k === 'viewer' ? null : items.filter(i => i.kind === k).length;
    clear(nav).append(...SECOES.map(([k, l]) => h('button.assettab' + (sec === k ? '.on' : ''), { onclick: () => { sec = k; localStorage.setItem('assets-sec:' + p.path, k); paint(); } },
      l, count(k) != null ? h('span.dim', null, ' ' + count(k)) : null)),
      h('div.grow'), h('button.btn.small', { title: 'Ler de novo a pasta do projeto', onclick: load }, icon('round', 13), 'Atualizar'));
  }
  async function paint() {
    paintNav(); clear(body);
    if (sec === 'viewer') return body.append(await viewerView(p));
    if (sec === 'geral') return paintGeral();
    paintLista(sec);
  }

  function paintGeral() {
    const by = (k) => items.filter(i => i.kind === k);
    const total = items.reduce((s, i) => s + i.size, 0);
    const avisos = items.map(i => [i, aviso(i)]).filter(([, a]) => a.length);
    const orig = {}; for (const i of items) { const o = origem(i) || 'sem origem anotada'; orig[o] = (orig[o] || 0) + 1; }
    body.append(h('div.assetcards', null, ...SECOES.filter(([k]) => !['geral', 'viewer'].includes(k)).map(([k, l]) => {
      const list = by(k);
      return h('div.assetcard', { onclick: () => { sec = k; paint(); } }, h('b', null, fmtN(list.length)), h('span', null, l), h('span.dim', null, mb(list.reduce((s, i) => s + i.size, 0))));
    })),
    h('p.dim', null, `${fmtN(items.length)} assets · ${mb(total)} no total (sem .godot, builds, kanban, Intel e Lorebook).`),
    h('h4', null, 'Origem'), h('div.chips', null, Object.entries(orig).sort((a, b) => b[1] - a[1]).map(([o, n]) => h('span.pill', null, `${o}: ${n}`))),
    h('h4', null, `Avisos (${avisos.length})`),
    avisos.length ? h('div.assetlist', null, avisos.slice(0, 80).map(([i, a]) => row(i, a))) : h('p.dim', null, 'Nenhum asset passou dos limites medidos. Use "Medir triângulos" na seção Modelos 3D para checar a contagem dos GLB.'),
    h('div.row', { style: { marginTop: '14px' } },
      h('button.btn', { onclick: () => pedirIA('Revise os assets do jogo: liste os mais pesados (modelos, texturas, áudio), proponha a redução de cada um (triângulos, resolução, formato) e anote a origem de cada asset em .papayotron/assets.json. Faça a redução só dos que eu aprovar.') }, icon('spark', 14), 'Pedir revisão de assets à IA')));
  }

  function paintLista(kind) {
    let list = items.filter(i => i.kind === kind);
    const q = h('input', { placeholder: 'Filtrar por nome ou pasta…', value: filtro, style: { width: '260px' }, oninput: (e) => { filtro = e.target.value; paintRows(); } });
    const tools = h('div.row', { style: { padding: '10px 14px', gap: '8px', flexWrap: 'wrap' } }, q, h('div.grow'));
    if (kind === 'modelo') tools.append(h('button.btn.small', { onclick: medirTudo }, icon('cube', 13), 'Medir triângulos'));
    if (kind === 'audio') tools.append(
      h('button.btn.small', { title: 'Música e voz pelo Sogni (MiniMax Music 3, Ace-Step, Qwen3-TTS)', onclick: () => gerarAudio() }, icon('spark', 13), 'Gerar música ou voz'),
      h('button.btn.small', { title: 'Efeitos sonoros: a IA usa a ferramenta de som que você marcou (ElevenLabs, bancos gratuitos…)', onclick: pedirSfx }, icon('chat', 13), 'Pedir efeitos sonoros à IA'));
    if (kind === 'animacao') tools.append(h('button.btn.small', { onclick: () => go('media') }, icon('person', 13), 'Mocap (GEM-X) na Mídia'));
    const rows = h('div.assetlist');
    function paintRows() {
      const f = filtro.trim().toLowerCase();
      const vis = list.filter(i => !f || i.rel.toLowerCase().includes(f)).sort((a, b) => b.size - a.size);
      clear(rows).append(...vis.slice(0, 400).map(i => row(i, aviso(i))), vis.length > 400 ? h('p.dim', null, `… e mais ${vis.length - 400}. Use o filtro.`) : null, !vis.length ? h('p.dim', { style: { padding: '12px' } }, 'Nada aqui.') : null);
    }
    async function medirTudo() {
      const glbs = list.filter(i => i.ext === 'glb' && i.size < 120e6 && !stats.has(i.path));
      if (!glbs.length) return toast('Todos os GLB já foram medidos.');
      toast(`Medindo ${glbs.length} modelo(s)…`);
      for (const g of glbs) { const s = await glbStats(g.path).catch(() => null); if (s) stats.set(g.path, { ...(stats.get(g.path) || {}), tris: s.tris, tex: s.texturas }); paintRows(); }
    }
    body.append(tools, rows); paintRows();
  }

  function row(i, av) {
    const st = stats.get(i.path) || {};
    let prev = null;
    if (i.kind === 'textura' && !/\.(tga|exr|hdr|dds|ktx)$/i.test(i.rel)) prev = h('img.assetthumb', { src: fileUrl(i.path), loading: 'lazy', onload: (e) => { const px = Math.max(e.target.naturalWidth, e.target.naturalHeight); if (!st.px) { stats.set(i.path, { ...st, px }); if (px > LIM.texPx && !av.length) e.target.closest('.assetrow')?.classList.add('warn'); } } });
    else prev = h('span.assetico', null, icon({ modelo: 'cube', audio: 'play', video: 'play', animacao: 'person', fonte: 'doc' }[i.kind] || 'file', 18));
    const acts = h('div.row', { style: { gap: '4px' } });
    if (i.ext === 'glb' || i.ext === 'gltf') acts.append(h('button.btn.small', { onclick: (e) => e.currentTarget.closest('.assetrow').after(miniViewer(i.path)) }, 'Ver 3D'));
    if (i.kind === 'audio') acts.append(h('button.btn.small', { onclick: (e) => { const a = h('audio', { src: fileUrl(i.path), controls: true, autoplay: true }); e.currentTarget.replaceWith(a); } }, 'Ouvir'));
    if (i.kind === 'textura' || i.kind === 'video') acts.append(h('button.btn.small', { onclick: () => call('open_path', { path: i.path }) }, 'Abrir'));
    if (i.kind === 'modelo' && (st.tris > LIM.tris || i.size > LIM.modeloMB * 1e6)) acts.append(h('button.btn.small', { title: 'Pede à IA para reduzir no Blender (skill blender-para-jogos)', onclick: () => reduzir(i) }, 'Reduzir'));
    acts.append(h('button.btn.small.ghost', { title: 'Abrir a pasta', onclick: () => call('open_path', { path: dirname(i.path) }) }, icon('folder', 13)));
    return h('div.assetrow' + (av.length ? '.warn' : ''), null, prev,
      h('div.assetname', null, h('span', { title: i.rel }, i.rel), h('span.dim', null, [mb(i.size), st.tris ? fmtN(st.tris) + ' triângulos' : null, st.px ? st.px + ' px' : null, origem(i)].filter(Boolean).join(' · '))),
      av.length ? h('span.assetwarn', null, av.join(' · ')) : h('span'), acts);
  }

  function reduzir(i) {
    const alvo = h('input', { type: 'number', value: 15000, step: 1000, style: { width: '120px' } });
    modal('Reduzir modelo', h('div', null, h('p', null, i.rel), field('Triângulos desejados', alvo),
      h('p.dim', null, 'A IA do projeto reduz no Blender (skill blender-para-jogos), protegendo rosto e silhueta, e mostra a prancha de 4 vistas antes × depois.')),
      [{ label: 'Pedir à IA', primary: true, run: () => pedirIA(`Reduza o modelo ${i.rel} para ${fmtN(+alvo.value || 15000)} triângulos no Blender (skill blender-para-jogos), protegendo rosto, mãos e silhueta e reassando a cor se precisar de UVs novos. Mantenha o original com outro nome, troque as referências no jogo só depois de conferir a prancha de 4 vistas, e mostre a prancha no chat.`) }]);
  }
  function pedirSfx() {
    const t = h('textarea', { rows: 5, placeholder: 'Ex.: passos em areia, espada cortando o ar, porta de pedra abrindo, moeda coletada…', style: { width: '100%' } });
    modal('Efeitos sonoros', h('div', null, field('Quais efeitos?', t), h('p.dim', null, 'A IA do projeto usa a ferramenta de som marcada em Ajustes › Ferramentas (ou bancos gratuitos), ajusta o volume e põe na pasta de áudio do jogo.')),
      [{ label: 'Pedir à IA', primary: true, run: () => { if (!t.value.trim()) return false; pedirIA(`Gere ou busque estes efeitos sonoros para o jogo com a ferramenta de som da seção "Ferramentas disponíveis" (skill gerando-assets-de-jogo; sem nenhuma, use bancos gratuitos como Kenney e Freesound), normalize o volume, salve na pasta de áudio do projeto e anote a origem em .papayotron/assets.json:\n${t.value.trim()}`); } }]);
  }
  function gerarAudio() {
    mediaPreset({ prov: 'sogni', type: 'audio', model: '', saveTo: join(p.path, 'midia') });
    go('media');
  }
  async function pedirIA(msg) { await sendMessage(p, msg); toast('Pedido enviado ao chat do projeto.', 'ok'); }

  await load();
  return root;
}
