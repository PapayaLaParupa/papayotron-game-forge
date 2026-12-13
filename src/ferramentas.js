// Ferramentas que o usuário tem. A lista marcada vira a seção "Ferramentas disponíveis" do prompt de sistema
// de TODOS os projetos (arquivo ferramentas.md na pasta do app), para a IA usar cada uma na etapa certa.
import { call, join } from './api.js';
import { h, clear, icon, modal, toast, field } from './ui.js';
import { app, saveSettings } from './main.js';

// det = chave do detect_tools (mostra "detectado no PC"); uso = o que vai para a IA.
export const CATALOGO = [
  { cat: 'Imagem e concept', itens: [
    { id: 'novelai', nome: 'NovelAI V5', det: 'novelai', desc: 'Concept de personagens e ambientes (com referência de personagem/estilo).', uso: 'NovelAI V5 para concept de personagens e ambientes (skill novelai; chave em NOVELAI_API_KEY, configurada nos Ajustes).' },
    { id: 'sogni', nome: 'Sogni', det: 'sogni', desc: 'Krea 2 para props e objetos, edição (Klein/Qwen), Pixal3D, vídeo e áudio.', uso: 'Sogni (chave em Ajustes; o usuário também gera pela aba Mídia): modelos de imagem para props e objetos, edição de imagem, imagem → 3D, vídeo, música e voz. Confira o preço antes de gerar.' },
    { id: 'openrouter', nome: 'OpenRouter', det: 'openrouter', desc: 'GPT Image 2.6 para editar a partir de referência e capas.', uso: 'OpenRouter (skill openrouter; chave em OPENROUTER_API_KEY) para imagens com modelos como GPT Image, editar a partir de referência e capas.' },
    { id: 'gemini', nome: 'Gemini (Antigravity)', det: 'agy', desc: 'Nano Banana para imagens e delegação de tarefas pela assinatura Google.', uso: 'Gemini pelo Antigravity (ponte $PAPAYOTRON_GEMINI): imagens Nano Banana, olhar prints e delegar tarefas pela cota do Google.' },
    { id: 'pixellab', nome: 'PixelLab', desc: 'Pixel art: personagens, animações, tilesets (MCP).', uso: 'PixelLab (MCP) para pixel art: personagens em várias direções, animações, tilesets e efeitos.' },
    { id: 'spritecook', nome: 'SpriteCook', desc: 'Sprites, tilesets e UI kits 2D (MCP).', uso: 'SpriteCook (MCP) para sprites, tilesets e UI kits 2D.' },
  ] },
  { cat: '3D e animação', itens: [
    { id: 'meshy', nome: 'Meshy', det: 'meshy', desc: 'Imagem → 3D com malha limpa até 15 mil triângulos (CLI).', uso: 'Meshy (API com MESHY_API_KEY, ou a CLI meshy se estiver instalada; skill gerando-assets-de-jogo) para imagem → 3D com malha limpa, rig e animação. Confira o saldo antes.' },
    { id: 'tripo', nome: 'Tripo Studio', det: 'tripo', desc: 'Imagem/multivista → 3D, rig e animação (MCP ou CLI do Tripo).', uso: 'Tripo (MCP tripo ou CLI tripo, o que estiver instalado) para imagem ou multivista → 3D, rig e retarget de animação. Confira os créditos antes.' },
    { id: 'blender', nome: 'Blender', det: 'blender', desc: 'Retopologia, rig, UV, set dressing, renders.', uso: 'Blender (linha de comando, skill blender-para-jogos) para QA de malha, retopologia e redução, UV, bake, rig, montagem de personagens e set dressing.' },
    { id: 'mixamo', nome: 'Mixamo', desc: 'Rig e animações humanoides prontas (site).', uso: 'Mixamo (site da Adobe, feito pelo usuário no navegador) para rig e animações humanoides; peça ao usuário quando precisar.' },
    { id: 'gemx', nome: 'GEM-X (mocap por vídeo)', det: 'gemx', desc: 'Vídeo de uma pessoa → animação 3D, local na GPU.', uso: 'GEM-X pela fila do app ($PAPAYOTRON_GEMX) para tirar animação 3D de vídeo (skill animacao-a-partir-de-video).' },
  ] },
  { cat: 'Áudio e vídeo', itens: [
    { id: 'elevenlabs', nome: 'ElevenLabs', desc: 'Efeitos sonoros (pelo navegador).', uso: 'ElevenLabs (API com ELEVENLABS_API_KEY, ou o usuário gera no site) para efeitos sonoros; normalize o volume depois.' },
    { id: 'suno', nome: 'Suno', desc: 'Músicas (site).', uso: 'Suno (site, feito pelo usuário) para músicas com letra; peça ao usuário quando precisar.' },
    { id: 'shotcut', nome: 'Shotcut', desc: 'Edição de vídeo (trailers, devlogs).', uso: 'Shotcut para montar vídeos (trailers e devlogs), editando o projeto .mlt.' },
    { id: 'bancos', nome: 'Bancos gratuitos de som', desc: 'Kenney, Freesound, OpenGameArt e Bfxr.', uso: 'Bancos gratuitos (Kenney, Freesound, OpenGameArt) e Bfxr para efeitos sonoros e música, conferindo a licença de cada arquivo e anotando a origem.' },
    { id: 'ffmpeg', nome: 'FFmpeg', det: 'ffmpeg', desc: 'Converter e cortar áudio e vídeo.', uso: 'FFmpeg para converter, cortar e normalizar áudio e vídeo.' },
  ] },
  { cat: 'Código e engines', itens: [
    { id: 'godot', nome: 'Godot 4', det: 'godot', desc: 'Engine principal dos projetos.', uso: 'Godot 4 (rode headless para testes e capturas).' },
    { id: 'codex', nome: 'ChatGPT (Codex CLI)', det: 'codex', desc: 'Agente da OpenAI para tarefas delegadas.', uso: 'Codex CLI (ponte $PAPAYOTRON_AGENTES --cli codex) para papéis configurados em Ajustes › Modelos.' },
    { id: 'opencode', nome: 'OpenCode', det: 'opencode', desc: 'Agente com modelos de vários provedores.', uso: 'OpenCode (ponte $PAPAYOTRON_AGENTES --cli opencode) para papéis configurados em Ajustes › Modelos.' },
  ] },
];
const TODOS = CATALOGO.flatMap((c) => c.itens);
// Preferências de uso de cada ferramenta (campo "Minhas preferências" em Ajustes › Ferramentas):
// texto livre do usuário, como "use só o modelo X" ou "use a skill Y com esse modelo". Vazio = sem preferência.
export const PREF_PADRAO = {};
/** Preferência efetiva de uma ferramenta: a do usuário (mesmo vazia) ou o padrão. */
export const prefDe = (s, id) => (s.ferramentas_pref && Object.prototype.hasOwnProperty.call(s.ferramentas_pref, id) ? s.ferramentas_pref[id] : PREF_PADRAO[id] || '');


/** Texto que vai para o prompt de sistema de todos os projetos. */
export function ferramentasDoc(s = app.settings) {
  const marc = TODOS.filter((t) => (s.ferramentas || []).includes(t.id));
  const proprias = (s.ferramentas_proprias || []).filter((t) => t && t.nome);
  if (!marc.length && !proprias.length) return '';
  return ['## Ferramentas disponíveis (marcadas pelo usuário no Papayotron)',
    'Use cada uma na etapa certa sem esperar o usuário lembrar. Ferramenta fora desta lista: pergunte antes de depender dela. As preferências do usuário de cada ferramenta (modelo, skill, quando usar) prevalecem sobre o que as skills de geração disserem.', '',
    ...marc.map((t) => { const pr = prefDe(s, t.id).trim(); return `- **${t.nome}:** ${t.uso}${pr ? `\n  Preferências do usuário (valem mais que as skills): ${pr}` : ''}`; }),
    ...proprias.map((t) => `- **${t.nome}** (do usuário)${t.url ? ` — ${t.url}` : ''}: ${t.instr || 'sem instruções'}`)].join('\n') + '\n';
}
export async function salvarFerramentasDoc() {
  const dir = await call('app_data_dir');
  await call('write_text', { path: join(dir, 'ferramentas.md'), content: ferramentasDoc() });
}

/** Editor da lista (usado no assistente da primeira abertura e na aba Ajustes › Ferramentas). */
export function ferramentasEditor(onChange) {
  const s = app.settings;
  const marc = new Set(s.ferramentas || []);
  const proprias = (s.ferramentas_proprias || []).map((t) => ({ ...t }));
  const box = h('div.ferr');
  let det = {};
  const prefs = { ...(s.ferramentas_pref || {}) };
  const salvar = async () => { s.ferramentas = [...marc]; s.ferramentas_proprias = proprias.filter((t) => t.nome?.trim()); s.ferramentas_pref = prefs; await saveSettings(); await salvarFerramentasDoc(); onChange?.(); };
  function paint() {
    clear(box);
    for (const c of CATALOGO) {
      box.append(h('h4', null, c.cat));
      box.append(h('div.ferrgrid', null, c.itens.map((t) => h('div.ferritem' + (marc.has(t.id) ? '.on' : ''), null,
        h('input', { type: 'checkbox', checked: marc.has(t.id), onchange: (e) => { e.target.checked ? marc.add(t.id) : marc.delete(t.id); salvar(); paint(); } }),
        h('div', null, h('b', { style: { cursor: 'pointer' }, onclick: () => { marc.has(t.id) ? marc.delete(t.id) : marc.add(t.id); salvar(); paint(); } }, t.nome, t.det && det[t.det] ? h('span.ferrdet', null, ' detectado') : null), h('span.dim', null, t.desc),
          marc.has(t.id) ? h('textarea.ferrpref', { rows: 3, placeholder: 'Minhas preferências: ex. "use só o modelo X", "use a skill Y com esse modelo", "só para personagens"…',
            value: prefDe({ ferramentas_pref: prefs }, t.id), onchange: (e) => { prefs[t.id] = e.target.value; salvar(); } }) : null,
          marc.has(t.id) && PREF_PADRAO[t.id] ? h('button.btn.ghost.small', { style: { alignSelf: 'flex-start' }, title: 'Volta ao texto padrão', onclick: () => { delete prefs[t.id]; salvar(); paint(); } }, 'Voltar ao padrão') : null)))));
    }
    box.append(h('h4', null, 'Minhas ferramentas'), h('p.dim', { style: { fontSize: '12.5px' } }, 'Qualquer outra coisa que você usa: nome, link (opcional) e como a IA deve usar.'));
    proprias.forEach((t, i) => box.append(h('div.ferrown', null,
      h('input', { placeholder: 'Nome (ex.: Kenney Assets)', value: t.nome || '', oninput: (e) => { t.nome = e.target.value; }, onchange: salvar }),
      h('input', { placeholder: 'URL (opcional)', value: t.url || '', oninput: (e) => { t.url = e.target.value; }, onchange: salvar }),
      h('textarea', { rows: 2, placeholder: 'Como usar: quando e para quê, comando, login, limites…', value: t.instr || '', oninput: (e) => { t.instr = e.target.value; }, onchange: salvar }),
      h('button.btn.ghost.small', { title: 'Tirar', onclick: () => { proprias.splice(i, 1); salvar(); paint(); } }, '✕'))));
    box.append(h('button.btn.small', { onclick: () => { proprias.push({ nome: '', url: '', instr: '' }); paint(); } }, icon('plus', 12), 'Adicionar ferramenta'));
  }
  paint();
  call('detect_tools').then((r) => { det = r || {}; paint(); }).catch(() => { });
  return box;
}

/** Assistente da primeira abertura: lista as ferramentas, marca as detectadas e salva. */
export function assistenteFerramentas() {
  const s = app.settings;
  call('detect_tools').then(async (det) => {
    if (!(s.ferramentas || []).length) {
      s.ferramentas = TODOS.filter((t) => t.det && det?.[t.det]).map((t) => t.id);
      await saveSettings();
    }
    modal('Bem-vindo ao Papayotron', h('div', null,
      h('p', null, 'Quais destas ferramentas você tem? As marcadas entram nas instruções de todos os projetos, para a IA usar cada uma na hora certa (por exemplo, o Sogni para props) sem você precisar lembrar. Já marquei as que encontrei no PC.'),
      ferramentasEditor(),
      h('p.dim', { style: { fontSize: '12.5px', marginTop: '10px' } }, 'Dá para mudar quando quiser em Ajustes › Ferramentas. Os modelos de cada papel do protocolo ficam em Ajustes › Modelos.')),
      [{ label: 'Pronto', primary: true, run: async () => { s.onboarding_ok = true; await saveSettings(); await salvarFerramentasDoc(); toast('Ferramentas salvas para todos os projetos.', 'ok'); } }]);
  });
}
