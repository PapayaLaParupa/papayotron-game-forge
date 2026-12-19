// Estrutura da rodada: brief com seções, rastreio de cada pedido do usuário e regra de parada.
// Tudo é configurável em Ajustes › Modelos › Estrutura da rodada (settings.modelos.estrutura) e pode ser
// desligado por inteiro, por parte ou por perfil. O app só gera arquivos e confere; quem decide é a IA.
// Nada aqui força um modelo a um papel: a separação de revisão vale com o mesmo modelo em contexto novo.
import { app } from './main.js';

export const SECOES_PADRAO = [
  'Tese (a frase que decide os conflitos)',
  'Rastreio (cada pedido → onde entra → como verificar)',
  'Medidas e fontes dos números',
  'Causa antes da correção',
  'O que não muda',
  'Donos de arquivo, ordem e checkpoints',
  'Ordem de corte e o que não se corta',
  'Critérios da revisão final',
];
export const DIRETRIZ_PADRAO = [
  'Escreva o brief descendo ao concreto (metros, arquivo e linha, enquadramento, quem faz o quê), nunca subindo para frases que não dá para reprovar ("dar escala humana", "concentrar calor").',
  '- **Tese:** uma frase que decide um conflito concreto entre dois pedidos. Se não decide, é slogan; reescreva. Tire-a das referências e das palavras do usuário, citando a fonte.',
  '- **Rastreio:** cada pedido do usuário (kanban e feedback) é uma linha com onde entra e como verificar. Nada some: o que fica fora é "fora: motivo".',
  '- **Números com fonte:** todo valor diz de onde veio (código, medida na referência, palavras do usuário, métrica anterior). Sem fonte, marque SUPOSIÇÃO. Meça a referência antes de pedir.',
  '- **Causa antes da correção:** em bug, a hipótese lida no código e o experimento que separa as hipóteses.',
  '- **Pronto verificável:** cada item com problema, por que importa, como corrigir e como verificar (um número, um enquadramento fixo ou um teste), conferível por quem não leu a conversa.',
  '- **O que não muda:** o que fica como está, o que está congelado e o que não se corta.',
  '- **Rodada montada:** donos de arquivo sem sobreposição, ordem e dependências, checkpoints com o que cada um trava, o que fazer enquanto espera, ordem de corte.',
  '- **Prove um quadro antes de estender:** no que depende do gosto do usuário (mapa, look, personagem), uma fatia com a referência ao lado antes da metade do orçamento.',
  '- **Objeção antes de fechar:** se a equipe tiver um papel de debate ou contestador, passe o brief por ele ("ache a objeção mais forte, com número") antes de executar; sem esse papel, faça você essa passada.',
  '- **Revisão contra o gabarito:** a revisão final usa os critérios do brief e o rastreio, linha por linha, com a nota de aderência aos pedidos separada da nota técnica. Confira onde cada número foi medido. Quem revisa não revisa o próprio trabalho: outro papel, ou um subagente com contexto novo (pode ser o mesmo modelo).',
  '- **Parada:** a rodada só termina com toda linha do rastreio feita, "NÃO AVALIADO: motivo" ou "fora: motivo", ou com o orçamento esgotado. "Achei suficiente" não vale.',
].join('\n');
const NIVEIS_ORDEM = ['Normal', 'Médio', 'Alto', 'Máximo', 'Máximo+', 'Máximo++', 'Máximo+++', 'Legendary', 'Master', 'Master+', 'Studio'];
export const ESTRUTURA_PADRAO = { ligada: true, aPartirDe: 'Alto', rastreio: true, brief: true, parada: true, cobrancas: 2, secoes: null, diretriz: null, skill: 'brief-de-rodada' };

/** Configuração efetiva (o que o usuário mudou por cima do padrão). */
export function estruturaCfg() {
  const m = (app.settings.modelos ||= {});
  const e = (m.estrutura ||= {});
  const c = { ...ESTRUTURA_PADRAO, ...e };
  c.secoesLista = (c.secoes == null ? SECOES_PADRAO : String(c.secoes).split('\n')).map((x) => x.trim()).filter(Boolean);
  c.diretrizTexto = c.diretriz == null ? DIRETRIZ_PADRAO : String(c.diretriz);
  return c;
}
/** A estrutura vale para esta rodada? nivel = nível (ou o base do perfil); perfil pode desligar. */
export function estruturaVale(nivel, perfil) {
  const c = estruturaCfg();
  if (!c.ligada || perfil?.estrutura === false) return false;
  if (perfil?.estrutura === true) return true;
  return NIVEIS_ORDEM.indexOf(nivel) >= NIVEIS_ORDEM.indexOf(c.aPartirDe || 'Normal');
}
export const nomeRastreio = (n) => `R${String(n).padStart(2, '0')}_RASTREIO.md`;
export const nomeBrief = (n) => `R${String(n).padStart(2, '0')}_BRIEF.md`;

const celula = (t) => String(t || '').replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
/** Tabela de rastreio inicial: uma linha por cartão aberto do kanban (os do usuário primeiro), uma por feedback
 *  novo (a IA desmembra em F1, F2…) e as observações da rodada. */
export function montarRastreio({ n, cartoes = [], feedbacks = [], obs = '' }) {
  const abertos = cartoes.filter((c) => c.status !== 'feito' && c.status !== 'recusado')
    .sort((a, b) => (a.autor === 'user' ? 0 : 1) - (b.autor === 'user' ? 0 : 1) || String(a.prioridade || 'P2').localeCompare(String(b.prioridade || 'P2')));
  const linhas = [];
  abertos.forEach((c, i) => linhas.push(`| K${i + 1} | ${celula(c.titulo || c.file)} (${c.autor === 'user' ? 'cartão seu' : 'cartão da IA'}, ${c.prioridade || 'P2'}, kanban/${c.file}) |  |  | aberto |`));
  for (const f of feedbacks) linhas.push(`| F? | Desmembre os pedidos de ${celula(f)} em linhas F1, F2… (uma por pedido, com as palavras do usuário) |  |  | aberto |`);
  if (obs?.trim()) linhas.push(`| O1 | Observações da rodada: ${celula(obs).slice(0, 300)} |  |  | aberto |`);
  return [`# Rastreio da R${String(n).padStart(2, '0')}`, '',
    'Gerado pelo Papayotron no início da rodada. Uma linha por pedido do usuário; nenhuma some.',
    'O diretor preenche "Onde entra" e "Como verificar" no brief; quem executa e quem revisa atualizam o "Estado".',
    'Estado: `aberto`, `feito`, `NÃO AVALIADO: motivo` ou `fora: motivo`. A rodada só termina com nenhuma linha `aberto` ou com o orçamento esgotado.', '',
    '| ID | Pedido | Onde entra no brief | Como verificar | Estado |', '| --- | --- | --- | --- | --- |',
    ...(linhas.length ? linhas : ['| — | Nenhum cartão aberto nem feedback novo: liste aqui os pedidos desta rodada (observações e mensagens do usuário). |  |  | aberto |']), ''].join('\n');
}
/** Linhas da tabela de rastreio: [{ id, estado, aberta }]. */
export function lerRastreio(md) {
  const out = [];
  for (const l of String(md || '').split('\n')) {
    if (!/^\s*\|/.test(l) || /^\s*\|\s*-{2,}/.test(l)) continue;
    const cel = l.split('|').slice(1, -1).map((x) => x.trim());
    if (cel.length < 2 || /^id$/i.test(cel[0])) continue;
    const estado = cel[cel.length - 1] || '';
    const fechada = /feito|conclu|pronto|n[ãa]o avaliado|^fora|recusad|cortad|adiad/i.test(estado) && !/^aberto/i.test(estado);
    out.push({ id: cel[0], estado, aberta: !fechada || cel[0] === 'F?' });
  }
  return out;
}
const sem = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ');
/** Seções do brief que faltam (procura nos títulos # pela palavra principal de cada seção). */
export function secoesFaltando(md, secoes) {
  const titulos = String(md || '').split('\n').filter((l) => /^\s*#{1,6}\s/.test(l)).map(sem);
  return secoes.filter((s) => {
    const chave = sem(s.split(/[(:—–-]/)[0]).trim().split(/\s+/).filter((w) => w.length > 2).slice(0, 2);
    return !titulos.some((t) => chave.every((w) => t.includes(w)));
  });
}
/** Texto da estrutura para o prompt de sistema e para o arquivo de tarefa do diretor (quando ele roda pela ponte). */
export function docEstrutura(n, perfil) {
  const c = estruturaCfg(), nn = String(n).padStart(2, '0');
  const partes = [`## Estrutura desta rodada (R${nn}), definida pelo usuário no Papayotron`,
    'Vale para quem dirigir a rodada, qualquer que seja o modelo. Quando o diretor rodar pela ponte (Codex, Antigravity, OpenCode), copie esta seção inteira para o arquivo de tarefa dele: ele não carrega skills nem este prompt.'];
  if (c.skill?.trim()) partes.push(`Leia e siga a skill \`${c.skill.trim()}\` ao escrever o brief e a revisão (o texto abaixo é o resumo; na dúvida, vale a skill).`);
  if (c.brief) partes.push('', `**Brief:** antes de executar, escreva \`design/${nomeBrief(n)}\` com estas seções (um título # para cada):`, ...c.secoesLista.map((s) => `- ${s}`));
  if (c.rastreio) partes.push('', `**Rastreio:** \`design/${nomeRastreio(n)}\` já tem uma linha por pedido aberto (cartões do kanban e feedback novo). Desmembre as linhas "F?" em F1, F2… com as palavras do usuário, preencha onde cada uma entra no brief e como verificar, e mantenha a coluna Estado atualizada até o fim.`);
  if (c.parada) partes.push('', `**Parada:** o app só dá a rodada por completa quando o relatório sair e nenhuma linha do rastreio estiver \`aberto\` (ou quando o orçamento acabar). Linha que não der para fazer vira \`NÃO AVALIADO: motivo\` ou \`fora: motivo\`.`);
  if (c.diretrizTexto.trim()) partes.push('', '**Como escrever o brief e a revisão:**', c.diretrizTexto.trim());
  return partes.join('\n') + '\n';
}
