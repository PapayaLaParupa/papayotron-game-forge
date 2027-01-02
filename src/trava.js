// Trava do orquestrador (ChatGPT/Codex): liga o motor de etapas (trava-core.js) aos arquivos, validadores e tela.
import { call, join } from './api.js';
import { h } from './ui.js';
import { app } from './main.js';
import { ETAPAS, etapaDe, MARCA, MAX_FALHAS, pastaRodada, novoEstado, docEtapa, conferirRastreio, conferirArquivos, avancar } from './trava-core.js';

let disponivel = false;
export const conferirSkills = () => call('trava_disponivel').then((v) => (disponivel = !!v)).catch(() => false);
export const travaVale = (motor) => disponivel && motor === 'codex' && app.settings.trava_astra !== false;

const lerTexto = async (p) => { try { return await call('read_text', { path: p }); } catch { return ''; } };
export const ler = (project) => call('trava_ler', { project });
const gravar = (project, estado) => call('trava_gravar', { project, estado });

// Quem não tem a versão própria da skill usa a que vem com o app.
const NEUTRA = { 'astra-creative-direction': 'direcao-criativa-jogos', 'astra-level-design': 'level-design-jogos', 'astra-game-feel': 'game-feel-jogos', 'astra-world-art': 'arte-de-mundos-jogos' };
let todas = null;
async function skillsPc() { return todas ||= (await call('list_skills')) || []; }
/** Skills da etapa: as da própria etapa, o protocolo do app e as que o usuário marcou na rodada. */
async function skillsDaEtapa(estado) {
  const daEtapa = [];
  for (const n of etapaDe(estado.etapa).skills) daEtapa.push(NEUTRA[n] && !(await call('trava_skill', { nome: n })) ? NEUTRA[n] : n);
  const nomes = new Set(['game-protocol-papayotron', ...daEtapa, ...(estado.marcadas || [])]);
  return [...nomes];
}
async function caminhoSkill(nome) {
  const pessoal = await call('trava_skill', { nome });
  if (pessoal) return pessoal;
  return (await skillsPc()).find((x) => x.name === nome)?.path?.replace(/\\/g, '/') || '';
}
async function textoSkill(nome) {
  const p = await caminhoSkill(nome); if (!p) return '';
  const partes = [await lerTexto(p)];
  const refs = p.replace(/[^/]+$/, 'references');
  for (const f of await call('list_dir', { path: refs }) || []) if (!f.is_dir && /\.(md|txt|json)$/i.test(f.name)) partes.push(await lerTexto(f.path));
  return partes.join('\n');
}

async function escreverEtapa(project, estado) {
  const skills = await skillsDaEtapa(estado), caminhos = {};
  for (const s of skills) caminhos[s] = await caminhoSkill(s);
  await call('write_text', { path: join(project, '.papayotron', 'trava-etapa.md'), content: docEtapa(estado, skills, (s) => caminhos[s] || 'não encontrada neste PC') });
}

/** Estado do ciclo (rodada) atual; cria ou reinicia quando o número da rodada muda. */
export async function garantir(project, ciclo, marcadas) {
  let e = await ler(project);
  if (!e || (ciclo && e.ciclo !== ciclo)) { e = novoEstado(ciclo || 1); e.marcadas = marcadas || []; await gravar(project, e); }
  else if (marcadas && JSON.stringify(marcadas) !== JSON.stringify(e.marcadas)) { e.marcadas = marcadas; await gravar(project, e); }
  await escreverEtapa(project, e);
  return e;
}

/** Antes de cada mensagem ao Codex: foto dos arquivos e o lembrete da etapa (não aparece no chat). */
export async function antesDeEnviar(project, ciclo, marcadas, trabalhando) {
  const e = await garantir(project, ciclo, marcadas);
  if (e.status === 'concluido') return '';
  // Só as etapas de planejamento desfazem escrita: nas outras não há o que fotografar.
  const livres = etapaDe(e.etapa).livres;
  if (livres && (!trabalhando || !e.arvore)) { e.arvore = await call('trava_foto', { project, livres }); await gravar(project, e); }
  if (e.status === 'pausado') { e.status = 'trabalhando'; e.falhas = 0; await gravar(project, e); }
  return `\n\n[Trava do Papayotron: etapa "${etapaDe(e.etapa).nome}" da R${e.ciclo}. Leia .papayotron/trava-etapa.md e siga. Quando as entregas estiverem prontas, termine com ${MARCA}.]`;
}

async function validar(project, e) {
  const d = pastaRodada(e.ciclo), erros = [];
  const arqs = (await call('list_dir', { path: join(project, d), recursive: true }) || []).filter((a) => !a.is_dir)
    .map((a) => ({ rel: a.path.replace(/\\/g, '/').split(`${d}/`)[1] || a.name, modified: a.modified, size: a.size }));
  const gate = async (qual, fase, nome) => {
    if (!(await call('exists', { path: join(project, d, nome) }))) return void erros.push(`${nome}: ainda não existe em ${d}/`);
    try { const r = await call('trava_gate', { project, qual, fase, registro: `${d}/${nome}` }); if (!r.ok) erros.push(`${nome}: ${r.saida.trim()}`); }
    catch (x) { erros.push(`${nome}: o validador não rodou (${x})`); }
  };
  if (e.etapa === 'direcao' || e.etapa === 'planta') {
    const skills = await skillsDaEtapa(e), textos = {};
    for (const s of skills) textos[s] = await textoSkill(s);
    erros.push(...conferirRastreio(await lerTexto(join(project, d, 'skills.md')), skills, textos));
  }
  if (e.etapa === 'direcao') await gate('criativo', 'pre', 'direcao.json');
  if (e.etapa === 'planta') await gate('nivel', 'pre', 'planta.json');
  erros.push(...await conferirArquivos(e.etapa, e, arqs, (n) => lerTexto(join(project, d, n))));
  if (e.etapa === 'aceite') {
    await gate('criativo', 'close', 'direcao.json');
    if (!e.aprovadas.planta?.pulada) await gate('nivel', 'close', 'planta.json');
  }
  return erros;
}

/** Fim de um turno do Codex. Devolve {avisos:[texto no chat], enviar: mensagem automática ou null}. */
export async function depoisDoTurno(project, texto) {
  const e = await ler(project), avisos = [];
  if (!e || e.status === 'concluido') return { avisos, enviar: null };
  const etapa = etapaDe(e.etapa);
  if (etapa.livres && e.arvore) {
    try {
      const desfeitos = await call('trava_guarda', { project, arvore: e.arvore, livres: etapa.livres });
      if (desfeitos.length) avisos.push(`Trava: ${desfeitos.length} arquivo(s) escritos fora da etapa "${etapa.nome}" foram desfeitos ou marcados (cópia do que a IA escreveu em .papayotron/quarentena): ${desfeitos.slice(0, 8).join(', ')}${desfeitos.length > 8 ? '…' : ''}`);
    } catch (x) { avisos.push('Trava: não consegui conferir os arquivos deste turno: ' + x); e.status = 'pausado'; await gravar(project, e); return { avisos, enviar: null }; }
  }
  if (!String(texto || '').toLowerCase().includes(MARCA)) return { avisos, enviar: null };
  e.erros = await validar(project, e);
  let enviar = null;
  if (e.erros.length) {
    e.falhas++;
    if (e.falhas >= MAX_FALHAS) { e.status = 'pausado'; avisos.push(`Trava: "${etapa.nome}" reprovou ${e.falhas} vezes. Pausei os reenvios para não gastar uso:\n- ${e.erros.join('\n- ')}`); }
    else { e.status = 'trabalhando'; e.reprovou = true; enviar = `[Papayotron] A etapa "${etapa.nome}" reprovou na validação do app:\n- ${e.erros.join('\n- ')}\nCorrija só isso e termine com ${MARCA}.`; avisos.push(`Trava: "${etapa.nome}" reprovou; devolvi os motivos à IA.`); }
    await gravar(project, e);
  } else if (etapa.usuario) {
    e.status = 'aguardando'; await gravar(project, e);
    avisos.push(`Trava: "${etapa.nome}" passou nas conferências. Falta a sua aprovação (painel ao lado).`);
  } else {
    avancar(e, { por: 'app' }); await gravar(project, e); await escreverEtapa(project, e);
    avisos.push(`Trava: "${etapa.nome}" concluída. Próxima: ${etapaDe(e.etapa).nome}.`);
    enviar = `[Papayotron] Etapa liberada: "${etapaDe(e.etapa).nome}". Leia .papayotron/trava-etapa.md e siga.`;
  }
  return { avisos, enviar };
}

/** Painel lateral. `mandar(texto)` envia à IA; `avisar(texto)` escreve no chat. */
export function painelTrava(e, { mandar, avisar, repintar, project }) {
  if (!e) return null;
  const etapa = etapaDe(e.etapa);
  const aplicar = async (fn) => { await fn(); await gravar(project, e); await escreverEtapa(project, e); repintar(); };
  const seguir = async (registro, rotulo) => {
    await aplicar(() => avancar(e, registro));
    avisar(`Trava: "${etapa.nome}" ${rotulo}. ${e.status === 'concluido' ? 'Ciclo concluído.' : 'Próxima: ' + etapaDe(e.etapa).nome + '.'}`);
    if (e.status !== 'concluido') mandar(`[Papayotron] Etapa liberada: "${etapaDe(e.etapa).nome}". Leia .papayotron/trava-etapa.md e siga.`);
  };
  const estadoTxt = { trabalhando: 'em andamento', aguardando: 'esperando você', pausado: 'pausada', concluido: 'concluída' }[e.status] || e.status;
  return h('div.travabox', null,
    h('h4', null, `Trava do ChatGPT · R${e.ciclo}`),
    ...ETAPAS.map((x) => {
      const a = e.aprovadas[x.id];
      return h('div' + (x.id === e.etapa && e.status !== 'concluido' ? '.on' : ''), null, `${a?.pulada ? '⤼' : a ? '✓' : x.id === e.etapa ? '▸' : '·'} ${x.nome}`);
    }),
    e.status !== 'concluido' ? h('p.dim', null, `Etapa ${estadoTxt}.`) : h('p.dim', null, 'Ciclo concluído.'),
    e.erros?.length ? h('p.dim', { style: { whiteSpace: 'pre-wrap', fontSize: '12px' } }, e.erros.join('\n').slice(0, 900)) : null,
    e.status === 'aguardando' ? h('div.row', { style: { gap: '6px' } },
      h('button.btn.small.primary', { onclick: () => seguir({ por: 'usuario' }, 'aprovada por você') }, 'Aprovar etapa'),
      h('button.btn.small', { onclick: async () => {
        const motivo = prompt('O que precisa mudar?'); if (!motivo?.trim()) return;
        await aplicar(() => { e.status = 'trabalhando'; e.falhas = 0; });
        mandar(`[Papayotron] O usuário REPROVOU a etapa "${etapa.nome}": ${motivo.trim()}\nCorrija e termine com ${MARCA}.`);
      } }, 'Reprovar')) : null,
    e.status !== 'concluido' ? h('button.btn.small.ghost', { onclick: async () => {
      const motivo = prompt(`Pular "${etapa.nome}" é uma exceção registrada. Por quê?`); if (!motivo?.trim()) return;
      await seguir({ por: 'usuario', pulada: true, motivo: motivo.trim() }, 'pulada por você (' + motivo.trim() + ')');
    } }, 'Pular etapa') : null);
}
