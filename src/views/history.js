// Histórico do projeto: fotos automáticas (git separado em .papayotron/historico.git), o que mudou e restaurar.
import { call, join, fileUrl } from '../api.js';
import { h, clear, icon, modal, toast } from '../ui.js';
import { st } from './chat.js';

const IMG = /\.(png|jpe?g|webp|gif|bmp)$/i;
const gb = (b) => (b >= 1e9 ? (b / 1e9).toFixed(1) + ' GB' : b >= 1e6 ? Math.round(b / 1e6) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB');
const when = (t) => new Date(t * 1000).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const cfgPath = (p) => join(p, '.papayotron', 'historico.json');
export async function histCfg(path) { try { return JSON.parse(await call('read_text', { path: cfgPath(path) })); } catch { return {}; } }

// Foto automática (início de rodada, fim de cada resposta da IA). Uma por vez por projeto.
const snapping = new Map();
export async function autoSnap(path, message) {
  const cfg = await histCfg(path);
  if (!cfg.ativo) return null;
  const prev = snapping.get(path) || Promise.resolve();
  const next = prev.then(() => call('hist_snapshot', { project: path, message: message.slice(0, 200) })).catch((e) => { console.warn('histórico', e); return null; });
  snapping.set(path, next);
  return next;
}

export async function historyView(p) {
  const root = h('div.hist'), side = h('div.histlist'), main = h('div.histmain');
  root.append(side, main);
  let cfg = await histCfg(p.path), sel = null, log = [];

  async function setup() {
    clear(side); clear(main);
    const est = h('div.dim', null, 'Calculando o tamanho de cada opção…');
    let modo = '5';
    const opts = h('div.histopts');
    const paintOpts = (e) => clear(opts).append(...[['texto', 'Só código e texto', 'scripts, cenas, recursos, docs, kanban, Intel e Lorebook'], ['5', 'Até 5 MB por arquivo', 'código + quase todas as texturas, modelos e sons'], ['20', 'Até 20 MB por arquivo', 'inclui modelos e texturas grandes']].map(([k, t, d]) =>
      h('label.histopt' + (modo === k ? '.on' : ''), { onclick: () => { modo = k; paintOpts(e); } },
        h('b', null, t), h('span.dim', null, d), e ? h('span', null, `${e[k].files.toLocaleString('pt-BR')} arquivos · ${gb(e[k].bytes)} na 1ª foto`) : null)));
    paintOpts(null);
    call('hist_estimate', { project: p.path }).then(e => { est.textContent = `O projeto tem ${e.total.files.toLocaleString('pt-BR')} arquivos (${gb(e.total.bytes)}), sem contar .godot, builds e exportações.`; paintOpts(e); });
    main.append(h('div.histsetup', null,
      h('h3', null, 'Histórico do projeto'),
      h('p', null, 'O Papayotron tira uma "foto" do projeto no início de cada rodada e ao fim de cada resposta da IA. Aqui você vê o que mudou em cada foto, arquivo por arquivo, e pode voltar o projeto para qualquer uma delas.'),
      h('p.dim', null, 'Fica num git separado em .papayotron/historico.git: o git do projeto, se houver, não é tocado. As fotos seguintes só guardam o que mudou. Arquivos acima do limite não entram (a pasta .godot, builds e o que o .gitignore do projeto ignora também não) e não voltam numa restauração.'),
      est, opts,
      h('div.row', { style: { marginTop: '12px' } }, h('button.btn.primary', { onclick: async (ev) => {
        ev.target.disabled = true; ev.target.textContent = 'Tirando a primeira foto…';
        cfg = { ativo: true, modo };
        await call('write_text', { path: cfgPath(p.path), content: JSON.stringify(cfg, null, 2) });
        try { await call('hist_snapshot', { project: p.path, message: 'Primeira foto (histórico ativado)' }); } catch (e) { toast(String(e), 'bad'); }
        paint();
      } }, 'Ativar histórico'))));
  }

  async function paint() {
    if (!cfg.ativo) return setup();
    log = await call('hist_log', { project: p.path }).catch(e => { toast(String(e), 'bad'); return []; });
    clear(side).append(
      h('div.row', { style: { padding: '0 8px 8px', gap: '6px' } },
        h('button.btn.small', { onclick: async () => { const r = await call('hist_snapshot', { project: p.path, message: 'Foto manual' }).catch(e => toast(String(e), 'bad')); if (r?.nochange) toast('Nada mudou desde a última foto.'); paint(); } }, icon('plus', 13), 'Tirar foto'),
        h('select', { title: 'O que entra nas próximas fotos', onchange: async (e) => { cfg.modo = e.target.value; await call('write_text', { path: cfgPath(p.path), content: JSON.stringify(cfg, null, 2) }); toast('Vale a partir da próxima foto.'); } },
          [['texto', 'Só texto'], ['5', 'Até 5 MB'], ['20', 'Até 20 MB']].map(([v, l]) => h('option', { value: v, selected: (cfg.modo || '5') === v }, l)))),
      item(null, 'Mudanças desde a última foto', 'ainda não guardadas'),
      ...log.map(c => item(c, c.msg, `${when(c.time)} · ${c.files} arquivo(s) · +${c.ins} −${c.del}`)));
    show(sel);
  }
  function item(c, title, sub) {
    const key = c ? c.hash : null;
    return h('div.histitem' + ((sel?.hash ?? null) === key ? '.on' : ''), { onclick: () => { sel = c; paint(); } }, h('b', null, title), h('span.dim', null, sub));
  }

  async function show(c) {
    clear(main);
    const files = await call('hist_changes', { project: p.path, commit: c?.hash || null }).catch(e => { toast(String(e), 'bad'); return []; });
    const head = h('div.docbar', null, h('b', null, c ? c.msg : 'Mudanças desde a última foto'), h('div.grow'));
    if (c) head.append(h('button.btn.small', { onclick: () => restore(c) }, icon('round', 14), 'Voltar o projeto para esta foto'));
    const detail = h('div.histdiff');
    const list = h('div.histfiles', null, files.length ? files.map(f => h('div.histfile', {
      onclick: (e) => { list.querySelectorAll('.on').forEach(x => x.classList.remove('on')); e.currentTarget.classList.add('on'); diff(c, f, detail); },
    }, h('span.hs.' + f.status, null, { A: 'novo', M: 'mudou', D: 'apagado' }[f.status] || f.status), h('span.hp', null, f.path),
      h('span.dim', null, f.bin ? 'binário' : `+${f.ins} −${f.del}`))) : h('p.dim', { style: { padding: '12px' } }, c ? 'Nenhum arquivo.' : 'Nada mudou desde a última foto.'));
    main.append(head, h('div.histbody', null, list, detail));
  }

  async function diff(c, f, box) {
    clear(box).append(h('p.dim', null, 'Carregando…'));
    if (IMG.test(f.path)) {
      // Imagem: antes × depois lado a lado.
      const tmp = join(p.path, '.papayotron', 'historico-tmp');
      const stamp = Date.now();
      const before = join(tmp, `${stamp}-antes-${f.path.split('/').pop()}`), after = join(tmp, `${stamp}-depois-${f.path.split('/').pop()}`);
      const hasB = f.status !== 'A' && await call('hist_blob', { project: p.path, rev: c ? c.hash + '^' : 'HEAD', path: f.path, out: before }).catch(() => false);
      let afterSrc = null;
      if (f.status !== 'D') {
        if (c) afterSrc = await call('hist_blob', { project: p.path, rev: c.hash, path: f.path, out: after }).catch(() => false) ? after : null;
        else afterSrc = join(p.path, f.path);
      }
      const fig = (src, cap) => h('figure', null, src ? h('img', { src: fileUrl(src) + '?' + stamp }) : h('div.dim', null, '—'), h('figcaption', null, cap));
      clear(box).append(h('div.histimgs', null, fig(hasB ? before : null, 'antes'), fig(afterSrc, 'depois')));
      return;
    }
    if (f.bin) return clear(box).append(h('p.dim', null, 'Arquivo binário: sem comparação linha a linha.'));
    const t = await call('hist_diff', { project: p.path, commit: c?.hash || null, path: f.path }).catch(e => String(e));
    const pre = h('pre.diff');
    for (const line of t.split('\n')) {
      if (/^(diff --git|index |--- |\+\+\+ )/.test(line)) continue;
      const cls = line.startsWith('@@') ? 'hunk' : line.startsWith('+') ? 'add' : line.startsWith('-') ? 'del' : '';
      pre.append(h('span' + (cls ? '.' + cls : ''), null, line.replace(/\r$/, '') || ' '));
    }
    clear(box).append(pre);
  }

  function restore(c) {
    const s = st(p.path);
    if (s.running) return toast('A IA está trabalhando neste projeto. Espere ou interrompa antes de restaurar.', 'bad');
    modal('Voltar o projeto para esta foto', h('div', null,
      h('p', null, h('b', null, c.msg), h('br'), when(c.time)),
      h('p', null, 'Os arquivos guardados no histórico voltam a ficar como estavam nesta foto. Arquivos criados depois dela (e que estão no histórico) são apagados.'),
      h('p.dim', null, 'Antes de restaurar, o app tira uma foto do estado atual: dá para desfazer voltando para ela. Arquivos fora do histórico (acima do limite, .godot, builds) não mudam. A conversa da IA deste projeto é fechada.')),
      [{ label: 'Voltar para esta foto', primary: true, run: async () => {
        await call('claude_stop', { project: p.path }).catch(() => { });
        try { await call('hist_restore', { project: p.path, commit: c.hash, label: `${c.msg} (${when(c.time)})` }); toast('Projeto restaurado. A foto de antes ficou no histórico.', 'ok'); sel = null; paint(); }
        catch (e) { toast(String(e), 'bad'); return false; }
      } }]);
  }

  await paint();
  return root;
}
