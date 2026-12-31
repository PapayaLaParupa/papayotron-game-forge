import { CRITICO_MODELOS } from '../critico.js';
import { call } from '../api.js';
import { h, clear, field, select, toast } from '../ui.js';
import { app, saveSettings } from '../main.js';
import { MODELS, AVISO_PADRAO, RETOMADA_PADRAO, pacotes, skillPicker } from './chat.js';
import { ferramentasEditor } from '../ferramentas.js';
import { modelosView } from '../modelos.js';
import { novaChave, publicarPainel } from '../painel.js';

export async function settingsView() {
  const s = app.settings;
  const roots = h('textarea', { rows: 4, value: s.roots.join('\n'), style: { width: '100%' } });
  const sdk = h('input', { value: s.sogni_sdk, placeholder: 'vazio = o SDK que o app instala', style: { width: '100%' } });
  const mdir = h('input', { value: s.media_dir || '', style: { width: '100%' } });
  const linked = h('textarea', { rows: 4, value: (s.linked || []).join('\n'), style: { width: '100%' } });
  const model = select(MODELS, s.default_model || 'claude-opus-5-6');
  const win = select([['200k', '200 mil tokens (recomendado)'], ['300k', '300 mil'], ['500k', '500 mil'], ['auto', 'Automático de cada IA (o Opus só condensa perto de 1 milhão: caro)']], s.compact_window || '200k');
  const contract = await call('contract_text');
  // Limite de 5 h: em que % pedir a pausa segura e se retoma sozinho depois do reset.
  const guard = select([['80', '80%'], ['85', '85%'], ['90', '90% (recomendado)'], ['95', '95% (arriscado)'], ['off', 'Não vigiar']], s.five_guard || '90');
  const autoRes = h('input', { type: 'checkbox', checked: !s.resume_off });
  const saveGuard = async () => { s.five_guard = guard.value; s.resume_off = !autoRes.checked; await saveSettings(); toast('Vigia do limite de 5 h salvo.', 'ok'); };
  guard.addEventListener('change', saveGuard); autoRes.addEventListener('change', saveGuard);
  const usage = h('span.muted', null, '—');
  const travaOn = h('input', { type: 'checkbox', checked: s.trava_astra !== false });
  travaOn.addEventListener('change', async () => { s.trava_astra = travaOn.checked; await saveSettings(); toast(travaOn.checked ? 'Trava ligada (vale a partir da próxima mensagem).' : 'Trava desligada.', 'ok'); });
  // Textos do aviso e da retomada: guardados vazios enquanto forem iguais ao padrão do app.
  const caixaTexto = (chave, padrao) => {
    const t = h('textarea', { rows: 5, value: s[chave] || padrao, style: { width: '100%' } });
    const salvar = async () => { const v = t.value.trim(); s[chave] = !v || v === padrao ? '' : v; if (!v) t.value = padrao; await saveSettings(); toast('Texto salvo.', 'ok'); };
    t.addEventListener('change', salvar);
    return h('div', null, t, h('button.btn.small.ghost', { onclick: () => { t.value = padrao; salvar(); } }, 'Voltar ao texto padrão'));
  };
  // Painel no celular: o app serve uma página só de leitura, alcançada pelo Tailscale.
  const pOn = h('input', { type: 'checkbox', checked: !!s.painel_on });
  const pBox = h('div', { style: { margin: '4px 0 10px' } });
  const pintarPainel = async () => {
    if (!pBox.isConnected && pBox.childElementCount) return;
    if (!s.painel_on) { clear(pBox); return; }
    let r; try { r = await call('painel_info', { chave: s.painel_chave }); } catch (e) { pBox.textContent = String(e); return; }
    const linha = (rotulo, url) => h('div.row', { style: { gap: '8px', alignItems: 'center', flexWrap: 'wrap', margin: '4px 0' } }, h('b', null, rotulo), h('code', { style: { userSelect: 'all', overflowWrap: 'anywhere' } }, url),
      h('button.btn.small.ghost', { onclick: () => navigator.clipboard.writeText(url).then(() => toast('Link copiado.', 'ok')) }, 'Copiar'));
    clear(pBox).append(...[
      r.erro ? h('div', null, r.erro) : null,
      r.tailscale ? linha('No celular:', r.tailscale) : h('div.muted', null, 'Tailscale não encontrado neste PC. Instale (tailscale.com/download), entre com a mesma conta no PC e no celular, e o link aparece aqui sozinho.'),
      r.local ? linha('Neste PC (para conferir):', r.local) : h('div.muted', null, 'abrindo…'),
      h('button.btn.small.ghost', { onclick: async () => { s.painel_chave = novaChave(); await saveSettings(); toast('Link novo. O antigo parou de funcionar.', 'ok'); setTimeout(pintarPainel, 3500); } }, 'Trocar o link'),
    ].filter(Boolean));
    if (!r.tailscale) setTimeout(() => { if (pBox.isConnected) pintarPainel(); }, 6000);
  };
  pOn.addEventListener('change', async () => {
    s.painel_on = pOn.checked; if (s.painel_on && !s.painel_chave) s.painel_chave = novaChave();
    await saveSettings(); toast(s.painel_on ? 'Painel ligado.' : 'Painel desligado.', 'ok');
    publicarPainel(); pintarPainel(); setTimeout(pintarPainel, 3500);
  });
  pintarPainel();
  // Mocap por vídeo (GEM-X): instalar, status, testar a GPU e parar o servidor.
  const gdir = h('input', { value: s.gemx_dir || await call('gemx_target'), style: { width: '100%' } });
  const gthreads = select([['4', '4 (PC mais livre)'], ['6', '6 (recomendado)'], ['8', '8 (mais rápido, PC trava mais)']], s.gemx_threads || '6');
  const gback = select([['Vulkan', 'GPU (Vulkan)'], ['CPU', 'Só CPU (bem mais lento)']], 'Vulkan');
  const gstat = h('div.muted', { style: { fontSize: '13px', margin: '6px 0 10px' } }, 'verificando…');
  const gemxBox = h('div');
  const paintGemx = async () => {
    let r; try { r = await call('gemx', { args: ['status'] }); } catch (e) { gstat.textContent = String(e); return; }
    const v = r.vram ? ` · VRAM livre ${r.vram.free} de ${r.vram.total} MB` : '';
    const busy = r.ativos?.length ? ` · ${r.ativos.length} na fila/rodando` : '';
    gstat.textContent = r.instalado ? `Instalado em ${r.dir} (${r.backend}) · servidor ${r.servidor ? 'ligado' : 'desligado'}${busy}${v}` : `Não instalado.${v}`;
    clear(gemxBox).append(h('div.row', null,
      h('button.btn' + (r.instalado ? '' : '.primary'), { onclick: async () => {
        const dir = gdir.value.trim(); if (!dir) return toast('Escolha a pasta.', 'bad');
        if (!confirm(`Instalar o GEM-X em ${dir}?\n\nBaixa ~9 GB (modelos) e compila por 30-90 min num console com prioridade baixa e 4 núcleos. Precisa de ~15 GB livres. Rodar de novo é seguro (pula o que já está pronto).`)) return;
        s.gemx_dir = dir; s.gemx_threads = gthreads.value; await saveSettings();
        try { await call('gemx_install', { dir, backend: gback.value }); toast('Instalador aberto num console.', 'ok'); } catch (e) { toast(String(e), 'bad'); }
      } }, r.instalado ? 'Reinstalar / atualizar' : 'Instalar GEM-X'),
      r.instalado ? h('button.btn', { onclick: () => call('run_in_console', { cwd: r.dir, command: `"${r.dir}\\gemx-benchmark.cmd"`, title: 'Teste do GEM-X' }) }, 'Testar GPU') : null,
      r.instalado ? h('button.btn', { onclick: async () => { await call('gemx', { args: ['parar'] }); toast('Servidor do GEM-X parado.', 'ok'); paintGemx(); } }, 'Parar servidor') : null,
      h('button.btn.ghost', { onclick: paintGemx }, 'Atualizar')));
  };
  paintGemx();
  // Google Gemini (assinatura Google) pelo Antigravity CLI: liga/desliga, data de fim, modelos de cada nível.
  const plus30 = () => { const d = new Date(); d.setDate(d.getDate() + 30); return d.toISOString().slice(0, 10); };
  const gOn = h('input', { type: 'checkbox', checked: !!s.gemini_enabled });
  const gUntil = h('input', { type: 'date', value: s.gemini_until || plus30() });
  // Modelos: a lista vem do próprio Antigravity ("agy models"), então modelo novo aparece sem atualizar o app.
  // Campos: gemini_carbon = tarefas difíceis, gemini_argon = tarefas claras (nomes antigos), gemini_imagem = quem chama o gerador.
  const gHard = h('select'), gClear = h('select'), gImg = h('select');
  const ROLES = [[gHard, 'gemini_carbon', 'dificil'], [gClear, 'gemini_argon', 'claro'], [gImg, 'gemini_imagem', 'imagem']];
  const gModels = h('span.muted', null, '');
  const EFF = { low: 'baixo', medium: 'médio', high: 'alto', xhigh: 'máximo' };
  const mLabel = (m) => m.nome.replace(/\s*\((Low|Medium|High|XHigh)\)$/i, (_, e) => ` · esforço ${EFF[e.toLowerCase()]}`);
  const GROUPS = [['Gemini', (m) => /^gemini-/.test(m.id) && !/orchestrator/.test(m.id)], ['Orquestrador do Antigravity', (m) => /orchestrator/.test(m.id)], ['Outros modelos pela cota do Google', () => true]];
  const fillModels = async (atualizar) => {
    gModels.textContent = atualizar ? 'consultando o Antigravity…' : 'carregando…';
    let r; try { r = await call('gemini', { args: ['modelos', ...(atualizar ? ['--atualizar'] : [])] }); } catch (e) { gModels.textContent = String(e); return; }
    const list = r.modelos || [];
    let migrated = [];
    for (const [sel, key, nivel] of ROLES) {
      const used = r.escolhidos?.[nivel] || s[key] || r.padroes?.[nivel] || '';
      clear(sel);
      if (!list.length) sel.append(h('option', { value: used }, used));
      const seen = new Set();
      for (const [g, test] of GROUPS) {
        const items = list.filter((m) => !seen.has(m.id) && test(m)); if (!items.length) continue;
        items.forEach((m) => seen.add(m.id));
        sel.append(h('optgroup', { label: g }, items.map((m) => h('option', { value: m.id }, mLabel(m) + (m.id === r.padroes?.[nivel] ? ' (padrão)' : '')))));
      }
      sel.value = used;
      // O escolhido saiu do Antigravity (ex.: Carbon): a ponte já usa o padrão; grava isso para a tela não mentir.
      if (s[key] && list.length && s[key] !== used) { migrated.push(s[key]); s[key] = used; }
    }
    if (migrated.length) { await saveSettings(); toast(`Saiu do Antigravity: ${migrated.join(', ')}. Troquei pelo padrão; escolha outro se quiser.`, 'bad'); }
    gModels.textContent = list.length ? `${list.length} modelos na sua conta · lista de ${new Date(r.atualizado).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : (r.error || 'Não consegui listar os modelos.');
  };
  fillModels(false);
  const gMax = select([['1', '1 por vez'], ['2', '2 ao mesmo tempo (recomendado)'], ['3', '3 ao mesmo tempo']], s.gemini_max || '2');
  const gStat = h('div.muted', { style: { fontSize: '13px', margin: '6px 0 10px' } }, 'verificando…');
  const saveGemini = async () => {
    s.gemini_enabled = gOn.checked; s.gemini_until = gUntil.value; s.gemini_max = gMax.value; s.limites_agentes ||= {}; s.limites_agentes.agy = { ...(s.limites_agentes.agy || {}), max: +gMax.value };
    for (const [sel, key] of ROLES) if (sel.value) s[key] = sel.value;
    await saveSettings(); paintGemini();
  };
  for (const el of [gOn, gUntil, gHard, gClear, gImg, gMax]) el.addEventListener('change', saveGemini);
  const paintGemini = async () => {
    let r; try { r = await call('gemini', { args: ['estado'] }); } catch (e) { gStat.textContent = String(e); return; }
    if (!r.agy) { gStat.textContent = 'Antigravity CLI não encontrado. Instale com: winget install Google.AntigravityCLI'; return; }
    agyExe = r.agy;
    gStat.textContent = `${r.ativo ? 'Ligado: as sessões novas podem delegar ao Gemini.' : 'Desligado: ' + (r.motivo || '')} · Antigravity CLI ${r.versao || ''}`;
  };
  const gCota = h('span.muted', null, '');
  let agyExe = 'agy';
  paintGemini();
  const geral = h('div', null,
    field('Locais de projetos (um por linha)', roots),
    field('Projetos importados (vinculados no lugar; apague a linha para tirar da biblioteca, a pasta não é apagada)', linked),
    field('Modelo padrão das sessões', model),
    field('Condensar a conversa quando o contexto chegar a (vale para Claude, ChatGPT e Antigravity como IA principal, em sessões iniciadas depois de salvar)', win),
    h('div.optrow', null,
      field('Pausa segura quando o limite de 5 h chegar a', guard),
      field('Depois do reset', h('label.row', { style: { gap: '8px', alignItems: 'center' } }, autoRes, 'retomar sozinho (o app precisa estar aberto)'))),
    h('div.field', null, h('span', null, 'Aviso mandado à IA perto do limite (uma vez por janela de 5 h). Valem {uso}, {semana} e {reset}.'), caixaTexto('aviso_texto', AVISO_PADRAO)),
    h('div.field', null, h('span', null, 'Mensagem de retomada, depois do reset'), caixaTexto('retomada_texto', RETOMADA_PADRAO)),
    field('Pasta da mídia geral (imagens, modelos e mocap feitos na aba Mídia fora de um projeto)', mdir),
    h('h3', { style: { margin: '22px 0 4px' } }, 'Painel no celular'),
    h('p.dim', null, 'Mostra no celular o andamento dos projetos: quem está trabalhando, rodada, uso, conversa e prints. Só leitura. Funciona em casa e fora pelo Tailscale (rede privada; não abre porta no roteador). O PC precisa estar ligado, acordado e com o Papayotron aberto. Quem tiver o link vê o painel, então não compartilhe.'),
    h('label.row', { style: { gap: '8px', alignItems: 'center', margin: '6px 0' } }, pOn, h('b', null, 'Painel ligado')),
    pBox,
    h('h3', { style: { margin: '22px 0 4px' } }, 'Trava do ChatGPT como IA principal'),
    h('p.dim', null, 'Quando o ChatGPT (Codex) é a IA principal, o app exige etapas: direção criativa → planta e concepts → fatia jogável → fatia visual → expansão → aceite. O app roda os validadores, desfaz o que for escrito fora da etapa (com cópia em quarentena) e as aprovações são suas. Só funciona com as skills astra-creative-direction e astra-level-design instaladas no Codex. Para tarefa pequena, use "Pular etapa" no painel ou desligue aqui.'),
    h('label.row', { style: { gap: '8px', alignItems: 'center', margin: '6px 0' } }, travaOn, h('b', null, 'Trava ligada')),
    h('h3', { style: { margin: '22px 0 4px' } }, 'Sogni'),
    h('p.dim', null, 'Imagem, edição, imagem → 3D, vídeo, música e voz na aba Mídia e no Personagem. A IA dos projetos recebe a mesma chave (SOGNI_API_KEY). Pegue a chave no painel da sua conta Sogni. O SDK é instalado pelo app (precisa do Node.js).'),
    (() => {
      const key = h('input', { type: 'password', value: s.sogni_key || '', placeholder: 'chave da API do Sogni', autocomplete: 'off', style: { width: '340px' } });
      const st = h('span.dim', null, s.sogni_key ? 'chave salva' : 'sem chave (usa SOGNI_API_KEY do Windows, se existir)');
      return h('div', null, h('div.row', { style: { gap: '8px', alignItems: 'center', flexWrap: 'wrap', margin: '6px 0' } }, key,
        h('button.btn', { onclick: async () => { s.sogni_key = key.value.trim(); await saveSettings(); st.textContent = 'chave salva'; toast('Chave do Sogni salva. Vale para sessões novas da IA.', 'ok'); } }, 'Salvar'),
        h('button.btn', { onclick: async (e) => { const b = e.currentTarget; b.disabled = true; st.textContent = 'instalando o SDK (npm)…'; try { st.textContent = 'SDK ' + await call('sogni_install') + ' instalado'; } catch (err) { st.textContent = String(err); } b.disabled = false; } }, 'Instalar / atualizar SDK'), st),
        field('Avançado: pasta de outro SDK do Sogni (@sogni-ai/sogni-client)', sdk));
    })(),
    h('h3', { style: { margin: '22px 0 4px' } }, 'Mocap por vídeo (GEM-X)'),
    h('p.dim', null, 'Vídeo de uma pessoa → esqueleto 3D animado (GLB), rodando local na GPU. A IA usa nas animações dos jogos e você usa na aba Mídia. Um vídeo por vez, com prioridade baixa; o servidor desliga sozinho quando a fila esvazia.'),
    field('Pasta do GEM-X', gdir),
    h('div.optrow', null, field('Threads de CPU', gthreads), field('Instalar para', gback)),
    gstat, gemxBox,
    h('h3', { style: { margin: '22px 0 4px' } }, 'Google Gemini (Antigravity)'),
    h('p.dim', null, 'Com isto ligado, a IA pode delegar tarefas ao Gemini pelo Antigravity CLI, em paralelo e com a cota da sua assinatura: um modelo fica com as tarefas difíceis e bem delimitadas, outro com as claras de um módulo só. A aba Mídia ganha o gerador de imagens do Gemini. Vale para sessões iniciadas depois de ligar ou de trocar o modelo. Na data de fim desliga sozinho.'),
    h('label.row', { style: { gap: '8px', alignItems: 'center', margin: '6px 0' } }, gOn, h('b', null, 'Assinatura ativa')),
    h('div.optrow', null, field('Assinatura válida até', gUntil), field('Delegações ao mesmo tempo', gMax)),
    h('div.optrow', null, field('Tarefas difíceis', gHard), field('Tarefas claras', gClear)),
    h('div.optrow', null, field('Chama o gerador de imagens (só repassa o pedido; o mais leve basta)', gImg), h('div')),
    h('div.row', { style: { gap: '10px', alignItems: 'center', margin: '2px 0 4px' } }, h('button.btn.ghost', { onclick: () => fillModels(true) }, 'Atualizar lista de modelos'), gModels),
    gStat,
    h('div.row', null,
      h('button.btn', { onclick: async () => { gCota.textContent = 'consultando…'; try { const r = await call('gemini', { args: ['cota'] }); gCota.textContent = r.ok ? r.cota.filter(c => /Gemini/.test(c.grupo)).map(c => `${c.janela}: ${c.restante} restante`).join(' · ') : r.error; } catch (e) { gCota.textContent = String(e); } } }, 'Ver cota do Gemini'),
      h('button.btn', { title: 'Abre o Antigravity CLI num console para entrar com a sua conta Google', onclick: () => call('run_in_console', { cwd: 'C:\\', command: `"${agyExe}"`, title: 'Antigravity CLI (login)' }) }, 'Entrar na conta'),
      gCota),
    h('h3', { style: { margin: '22px 0 4px' } }, 'NovelAI (imagem V5)'),
    h('p.dim', null, 'Com a chave, a Mídia e o Personagem geram imagens no NovelAI V5 (com referência de personagem e estilo) e a IA dos projetos usa a mesma chave pela skill novelai. Pegue em novelai.net › Settings › Account › Get Persistent API Token. Fica no settings.json do app, no seu PC.'),
    (() => {
      const key = h('input', { type: 'password', value: s.novelai_key || '', placeholder: 'pst-…', autocomplete: 'off', style: { width: '340px' } });
      const st = h('span.dim', null, s.novelai_key ? 'chave salva' : 'sem chave (usa NOVELAI_API_KEY do Windows, se existir)');
      const testar = async () => { st.textContent = 'consultando…'; try { const r = await call('novelai', { request: { op: 'conta' } }); st.textContent = r.ok ? `ok · plano ${r.plano}${r.ativo ? '' : ' (inativo)'} · ${r.anlas} Anlas` : r.error; } catch (e) { st.textContent = String(e); } };
      return h('div.row', { style: { gap: '8px', alignItems: 'center', flexWrap: 'wrap', margin: '6px 0' } }, key,
        h('button.btn', { onclick: async () => { s.novelai_key = key.value.trim(); await saveSettings(); toast('Chave do NovelAI salva. Vale para sessões novas da IA.', 'ok'); testar(); } }, 'Salvar'),
        h('button.btn', { onclick: testar }, 'Testar'), st);
    })(),
    h('h3', { style: { margin: '22px 0 4px' } }, 'Crítico visual'),
    h('p.dim', null, 'Quando a IA mostra prints no chat (eles vão para a Galeria da rodada), um segundo modelo compara com o moodboard e a especificação e abre cartões "Visual:" no kanban. Junta os prints que chegarem em 90 s e olha até 4 por vez. Gemini usa a cota da assinatura do Google (precisa do Gemini ligado acima); Claude usa a sua cota do Claude. Para criticar imagens escolhidas por você: Galeria › Criticar, marque até 8 e clique em Criticar.'),
    (() => {
      const on = h('input', { type: 'checkbox', checked: !!s.critico_on });
      const av = h('input', { type: 'checkbox', checked: s.critico_avisar !== false });
      const mod = select(CRITICO_MODELOS, s.critico_modelo || 'gemini-4-hydrogen-low');
      const salvar = async () => { s.critico_on = on.checked; s.critico_avisar = av.checked; s.critico_modelo = mod.value; await saveSettings(); toast('Crítico visual salvo.', 'ok'); };
      on.onchange = salvar; av.onchange = salvar; mod.onchange = salvar;
      // Gemini: a lista vem do próprio Antigravity (modelos saem e entram); Claude: lista fixa.
      call('gemini', { args: ['modelos'] }).then((r) => {
        const gem = (r?.modelos || []).filter((m) => /^gemini/.test(m.id || m)).map((m) => [m.id || m, `${m.name || m.id || m} (cota do Google)`]);
        if (!gem.length) return;
        const cur = mod.value, opts = [...gem, ...CRITICO_MODELOS.filter(([v]) => v.startsWith('claude'))];
        clear(mod).append(...opts.map(([v, l]) => h('option', { value: v, selected: v === cur }, l)));
        if (!opts.some(([v]) => v === cur)) { mod.value = (gem.find(([v]) => /hydrogen-low/.test(v)) || gem[0])[0]; toast(`O modelo do crítico (${cur}) saiu do Antigravity; troquei por ${mod.value}.`); salvar(); }
      }).catch(() => { });
      return h('div', null,
        h('label.row', { style: { gap: '8px', alignItems: 'center', margin: '6px 0' } }, on, h('b', null, 'Crítico ligado')),
        h('div.optrow', null, field('Modelo do crítico', mod), field('Durante a rodada', h('label.row', { style: { gap: '8px', alignItems: 'center' } }, av, 'avisar a IA na hora (mensagem na fila)'))));
    })(),
    h('p.dim', null, 'Outras chaves (OPENROUTER_API_KEY, MESHY_API_KEY, ELEVENLABS_API_KEY…) ficam nas variáveis de ambiente do Windows; nunca cole chaves no chat. Login do Claude: o mesmo do seu Claude Code.'),
    h('div.row', null, h('button.btn.primary', { onclick: async () => {
      s.roots = roots.value.split('\n').map(x => x.trim()).filter(Boolean);
      if (!s.roots.includes(s.current_root)) s.current_root = s.roots[0];
      s.linked = linked.value.split('\n').map(x => x.trim()).filter(Boolean);
      s.sogni_sdk = sdk.value.trim(); s.media_dir = mdir.value.trim() || s.media_dir; s.default_model = model.value; s.compact_window = win.value; s.gemx_dir = gdir.value.trim(); s.gemx_threads = gthreads.value; await saveSettings(); toast('Ajustes salvos.', 'ok');
    } }, 'Salvar'),
      h('button.btn', { onclick: async () => { usage.textContent = 'medindo…'; try { const r = await call('usage_probe'); const w = r.unifiedWindows; usage.textContent = `semanal ${Math.round(w.seven_day.utilization * 100)}% · 5 h ${Math.round(w.five_hour.utilization * 100)}%`; } catch (e) { usage.textContent = String(e); } } }, 'Medir uso agora'), usage),
    h('h3', { style: { margin: '26px 0 8px' } }, 'Contrato enviado à IA em toda sessão'),
    h('p.dim', null, 'Vai no --append-system-prompt (não substitui as instruções do Claude Code). Arquivo: docs/contrato-ia.md, embutido na compilação.'),
    h('pre', { style: { whiteSpace: 'pre-wrap', background: 'var(--bg2)', padding: '14px', borderRadius: '10px', fontSize: '12.5px' } }, contract));
  // Pacotes de skills: grupos que o usuário monta e marca de uma vez na "Nova rodada".
  const pkLista = h('div');
  const pintarPacotes = (abrir) => {
    clear(pkLista).append(...pacotes().map((pk) => {
      const chosen = new Set(pk.skills), titulo = h('b', null, pk.nome), conta = h('span.dim', null, ` · ${pk.skills.length} skill(s)`), corpo = h('div');
      const nome = h('input', { value: pk.nome, style: { width: '100%' } });
      nome.addEventListener('change', async () => {
        const v = nome.value.trim();
        if (!v || pacotes().some((x) => x !== pk && x.nome.toLowerCase() === v.toLowerCase())) { nome.value = pk.nome; return toast('Use um nome novo e não vazio.', 'bad'); }
        pk.nome = v; titulo.textContent = v; await saveSettings(); toast('Pacote renomeado.', 'ok');
      });
      const montar = () => {
        if (corpo.childElementCount) return;
        corpo.append(field('Nome', nome), skillPicker(chosen, { editor: true, mudou: () => {
          const agora = [...chosen];
          if (JSON.stringify(agora) === JSON.stringify(pk.skills)) return;
          pk.skills = agora; conta.textContent = ` · ${agora.length} skill(s)`; saveSettings().catch((e) => toast(String(e), 'bad'));
        } }), h('button.btn.small.ghost', { style: { marginTop: '8px' }, onclick: async () => {
          if (!confirm(`Apagar o pacote "${pk.nome}"? As skills continuam instaladas.`)) return;
          pacotes().splice(pacotes().indexOf(pk), 1); await saveSettings(); pintarPacotes();
        } }, 'Apagar pacote'));
      };
      const d = h('details', { style: { border: '1px solid var(--line, #333)', borderRadius: '10px', padding: '10px 12px', marginBottom: '8px' } }, h('summary', { style: { cursor: 'pointer' } }, titulo, conta), corpo);
      d.addEventListener('toggle', () => { if (d.open) montar(); });
      if (pk === abrir) { d.open = true; montar(); }
      return d;
    }));
    if (!pacotes().length) pkLista.append(h('p.dim', null, 'Nenhum pacote ainda.'));
  };
  const abaPacotes = h('div', null,
    h('h3', null, 'Pacotes de skills'),
    h('p.dim', null, 'Junte as skills que você costuma usar juntas (por tipo de jogo ou situação). Na "Nova rodada", um clique no pacote marca todas. Também dá para criar um pacote por lá, a partir das marcadas.'),
    pkLista,
    h('button.btn.primary', { onclick: async () => {
      let n = pacotes().length + 1; while (pacotes().some((x) => x.nome === `Pacote ${n}`)) n++;
      const novo = { nome: `Pacote ${n}`, skills: [] }; pacotes().push(novo); await saveSettings(); pintarPacotes(novo);
    } }, 'Novo pacote'));
  pintarPacotes();
  // Abas: Geral (o de sempre), Ferramentas (lista para todos os projetos) e Modelos (papéis do game-protocol-papayotron).
  const TABS = [['geral', 'Geral'], ['ferramentas', 'Ferramentas'], ['pacotes', 'Pacotes de skills'], ['modelos', 'Modelos']];
  let aba = localStorage.getItem('ajustes-aba') || 'geral';
  const corpo = h('div'), barra = h('div.settabs');
  const feitos = {};
  const skillInfo = h('p.dim', { style: { fontSize: '12.5px' } }, '');
  call('skill_status').then((r) => { const EST = { app: 'instalada pelo app', sua: 'você já tinha, não mexi', faltando: 'faltando' }; skillInfo.textContent = (r.instalada ? `game-protocol-papayotron instalada em ${r.caminho} (o app atualiza ao abrir). ` : 'game-protocol-papayotron ainda não instalada. ') + 'Skills do kit: ' + (r.kit || []).map((k) => `${k.nome} (${EST[k.estado]})`).join(', ') + '.'; }).catch(() => { });
  const montar = (k) => feitos[k] || (feitos[k] = k === 'geral' ? geral
    : k === 'pacotes' ? abaPacotes
    : k === 'ferramentas' ? h('div', null, h('h3', null, 'Ferramentas que você tem'), h('p.dim', null, 'As marcadas entram nas instruções de todos os projetos, com o que cada uma faz, para a IA usar na etapa certa sem você lembrar. Vale para sessões iniciadas depois de mudar.'), ferramentasEditor())
    : h('div', null, modelosView(), skillInfo,
      h('button.btn.small.ghost', { onclick: async () => { try { const o = await call('skill_reinstall'); toast('Skill reinstalada (' + o + ').', 'ok'); } catch (e) { toast(String(e), 'bad'); } } }, 'Reinstalar a skill')));
  const pintar = () => {
    clear(barra).append(...TABS.map(([k, n]) => h('button' + (k === aba ? '.on' : ''), { onclick: () => { aba = k; localStorage.setItem('ajustes-aba', k); pintar(); } }, n)));
    clear(corpo).append(montar(aba));
  };
  pintar();
  return h('div.lib', null, h('div', { style: { maxWidth: '820px' } },
    h('h2', { style: { marginBottom: '10px' } }, 'Ajustes'), barra, corpo));
}
