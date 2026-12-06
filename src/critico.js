// Crítico visual: quando prints novos entram na galeria, um segundo modelo compara com o moodboard e a
// especificação e abre cartões no kanban (tipo: critica). O modelo é escolhido nos Ajustes:
// Gemini pelo Antigravity (cota do Google) ou Claude (cota do Claude).
import { call, join, basename } from './api.js';
import { app } from './main.js';

export const CRITICO_MODELOS = [
  ['gemini-4-hydrogen-low', 'Gemini 4 Hydrogen baixo (rápido, cota do Google)'],
  ['gemini-4-carbon-medium', 'Gemini 4 Carbon médio (cota do Google)'],
  ['gemini-4-neon-high', 'Gemini 4 Neon alto (mais exigente, cota do Google)'],
  ['claude-haiku-5-5', 'Claude Haiku 5.5 (cota do Claude)'],
  ['claude-sonnet-5-5', 'Claude Sonnet 5.5 (cota do Claude)'],
  ['claude-opus-5-5', 'Claude Opus 5.5 (cota do Claude)'],
  ['claude-fable-5-2', 'Claude Fable 5.2 (cota do Claude)'],
];
const IMG = /\.(png|jpe?g|webp)$/i;
const pend = new Map(); // projeto -> { imgs:Set, timer }
const P = (p, rel) => join(p, '.papayotron', rel);

/** Chamado quando um print novo entra na galeria. Junta os que chegarem em 90 s e critica de uma vez (até 4). */
export function criticoFila(project, img, ctx) {
  if (!app.settings.critico_on) return;
  const q = pend.get(project) || { imgs: new Set(), timer: null };
  q.imgs.add(img); q.ctx = ctx; pend.set(project, q);
  clearTimeout(q.timer);
  q.timer = setTimeout(() => { pend.delete(project); criticar(project, [...q.imgs].slice(-4), q.ctx).catch(e => q.ctx?.onErro?.(String(e))); }, 90e3);
}

async function moodboard(project) {
  const out = [];
  try {
    for (const e of await call('list_dir', { path: join(project, 'lore', 'moodboard'), recursive: true }) || [])
      if (!e.is_dir && IMG.test(e.name)) out.push(e.path);
  } catch { }
  return out.slice(0, 3);
}
const ler = async (p, max) => { try { return (await call('read_text', { path: p })).slice(0, max); } catch { return ''; } };

/** Roda o crítico e devolve { cartoes, texto, modelo }. ctx: { rodada, onCartoes(n, resumo), onErro(msg) } */
export async function criticar(project, imgs, ctx = {}) {
  const modelo = app.settings.critico_modelo || 'gemini-4-hydrogen-low';
  const meta = JSON.parse(await ler(P(project, 'projeto.json'), 20000) || '{}');
  const spec = await ler(P(project, 'spec.md'), 2500);
  const mood = await moodboard(project);
  const prompt = [
    `Você é o diretor de arte e QA visual do jogo "${meta.titulo || basename(project)}". ${meta.descricao || ''}`,
    spec ? `Especificação (trecho):\n${spec}` : '',
    mood.length ? `Referências do moodboard (o visual que o jogo quer alcançar):\n${mood.map(m => '- ' + m).join('\n')}` : 'Não há moodboard; julgue pela especificação e pelo bom senso de um jogo profissional.',
    `Prints novos da rodada ${ctx.rodada || '?'} (abra e olhe cada um):\n${imgs.map(m => '- ' + m).join('\n')}`,
    'Aponte só problemas VISÍVEIS nos prints que valem uma tarefa: direção de arte fora do moodboard, iluminação chapada, leitura ruim do jogador/inimigos/caminho, escala errada, objetos atravessando (clipping), mãos/armas segurando errado, cara de "primitivas" (Roblox), UI ilegível ou cortada, textura esticada, chão ou céu vazio. Não invente o que não dá para ver.',
    'Responda em português. Primeiro um parágrafo curto com a avaliação geral. Depois, entre <json> e </json>, uma lista JSON (no máximo 5 itens, vazia se estiver tudo bem) no formato:',
    '[{"titulo":"até 60 caracteres","prioridade":"P1|P2|P3","problema":"o que está errado e onde no print","sugestao":"o que fazer","imagem":"caminho do print"}]',
  ].filter(Boolean).join('\n\n');
  const qfile = P(project, `critica\\pergunta-${Date.now()}.md`);
  await call('write_text', { path: qfile, content: prompt });
  let texto = '';
  if (modelo.startsWith('gemini')) {
    if (!app.settings.gemini_enabled) throw 'O crítico está no Gemini, mas o Gemini está desligado nos Ajustes.';
    const r = await call('gemini', { args: ['ver', '--modelo', modelo, '--pergunta', qfile, '--pasta', project] });
    if (!r.ok) throw 'Crítico (Gemini): ' + (r.error || 'falhou');
    texto = r.resposta;
  } else texto = await call('claude_oneshot', { cwd: project, model: modelo, prompt });
  let itens = [];
  const m = /<json>([\s\S]*?)<\/json>/i.exec(texto) || /(\[\s*\{[\s\S]*\}\s*\])/.exec(texto);
  if (m) { try { itens = JSON.parse(m[1].trim().replace(/^```(json)?|```$/g, '')); } catch { itens = []; } }
  const geral = texto.replace(/<json>[\s\S]*?<\/json>/i, '').trim();
  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const rel = (x) => String(x || '').replace(project + '\\', '').replace(/\\/g, '/');
  await call('write_text', { path: P(project, `critica\\${stamp}.md`), content: `# Crítica ${stamp} · R${ctx.rodada || '?'} · ${modelo}\n\n${geral}\n\n${imgs.map(i => `![](${rel(i)})`).join('\n')}\n\n` + itens.map(i => `- **${i.prioridade || 'P2'} ${i.titulo}**: ${i.problema} → ${i.sugestao}`).join('\n') + '\n' });
  let n = 0;
  for (const [k, it] of (Array.isArray(itens) ? itens : []).slice(0, 5).entries()) {
    if (!it?.titulo) continue;
    const pr = /^P[123]$/.test(it.prioridade) ? it.prioridade : 'P2';
    const img = rel(it.imagem && imgs.find(x => x.endsWith(basename(it.imagem))) || imgs[0]);
    const fm = ['---', `titulo: ${JSON.stringify('Visual: ' + String(it.titulo).slice(0, 60))}`, `prioridade: ${pr}`, 'status: proxima', 'autor: ia', 'tipo: critica',
      ctx.rodada ? `rodada: ${ctx.rodada}` : null, `print: ${img}`, `critico: ${modelo}`, '---'].filter(Boolean).join('\n');
    await call('write_text', { path: join(project, 'kanban', `critica-${stamp}-${k + 1}.md`), content: `${fm}\n${it.problema || ''}\n\n**Sugestão:** ${it.sugestao || ''}\n` });
    n++;
  }
  ctx.onCartoes?.(n, geral.split('\n')[0].slice(0, 240), itens);
  return { cartoes: n, texto: geral, modelo };
}
