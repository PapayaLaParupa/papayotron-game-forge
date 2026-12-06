// Aba "Ajustes" do projeto: orçamento por ferramenta (texto livre: "5 USD", "200 créditos"…). Vale só para este
// projeto. Vira .papayotron/orcamento-ferramentas.md, que o app põe no prompt de sistema das sessões do projeto.
import { call, join } from '../api.js';
import { h, clear, toast } from '../ui.js';
import { app } from '../main.js';
import { CATALOGO } from '../ferramentas.js';

const TODOS = CATALOGO.flatMap((c) => c.itens);
const arqJson = (p) => join(p.path, '.papayotron', 'orcamento-ferramentas.json');
const arqMd = (p) => join(p.path, '.papayotron', 'orcamento-ferramentas.md');
const arqGastos = (p) => join(p.path, '.papayotron', 'gastos-ferramentas.md');

/** Ferramentas que o usuário tem (Ajustes › Ferramentas): [{id, nome}] */
function ferramentasDoUsuario() {
  const s = app.settings;
  const marc = TODOS.filter((t) => (s.ferramentas || []).includes(t.id)).map((t) => ({ id: t.id, nome: t.nome }));
  const proprias = (s.ferramentas_proprias || []).filter((t) => t?.nome).map((t) => ({ id: 'own:' + t.nome, nome: t.nome }));
  return [...marc, ...proprias];
}

function docOrcamento(orc, lista) {
  const linhas = lista.filter((t) => orc[t.id]?.trim()).map((t) => `- **${t.nome}:** ${orc[t.id].trim()}`);
  if (!linhas.length) return '';
  return ['## Orçamento por ferramenta neste projeto (definido pelo usuário)',
    'Limite total de gasto neste projeto em cada ferramenta abaixo (vale para todas as rodadas, somando o que já foi gasto). Ferramenta sem linha aqui segue as regras normais.',
    '- Antes de cada geração paga, estime o custo (cotação, saldo antes/depois ou preço da tabela) e some ao que já está em `.papayotron/gastos-ferramentas.md`.',
    '- Se a geração passar do limite, não gere: avise no chat quanto falta e o que pretendia gerar, e siga com outra coisa até o usuário responder.',
    '- Depois de cada geração, acrescente uma linha em `.papayotron/gastos-ferramentas.md`: data, ferramenta, quanto gastou (na unidade do limite), o quê, e o total acumulado da ferramenta.',
    '', ...linhas].join('\n') + '\n';
}

export async function projectSettingsView(p) {
  let orc = {};
  try { orc = JSON.parse(await call('read_text', { path: arqJson(p) })) || {}; } catch { }
  const lista = ferramentasDoUsuario();
  const status = h('span.dim', null, '');
  const salvar = async () => {
    await call('write_text', { path: arqJson(p), content: JSON.stringify(orc, null, 2) });
    await call('write_text', { path: arqMd(p), content: docOrcamento(orc, lista) });
    status.textContent = 'Salvo. Vale para as sessões que começarem depois (Nova rodada ou Nova conversa).';
  };
  const gastos = h('pre.orcgastos', null, 'carregando…');
  call('read_text', { path: arqGastos(p) }).then((t) => { gastos.textContent = t.trim() || 'Nada registrado ainda.'; }).catch(() => { gastos.textContent = 'Nada registrado ainda.'; });
  const corpo = h('div');
  const pintar = () => clear(corpo).append(
    lista.length ? h('div.orcgrid', null, ...lista.flatMap((t) => [
      h('label', { for: 'orc-' + t.id }, t.nome),
      h('input', { id: 'orc-' + t.id, value: orc[t.id] || '', placeholder: 'sem limite (ex.: 5 USD, 200 créditos, 30 Anlas por imagem…)',
        onchange: (e) => { const v = e.target.value.trim(); v ? (orc[t.id] = v) : delete orc[t.id]; salvar(); } }),
    ])) : h('p.dim', null, 'Nenhuma ferramenta marcada. Marque as que você tem em Ajustes › Ferramentas.'));
  pintar();
  return h('div.lib', null, h('div', { style: { maxWidth: '820px' } },
    h('h3', { style: { marginTop: 0 } }, 'Orçamento por ferramenta'),
    h('p.dim', null, 'Quanto a IA pode gastar em cada ferramenta neste projeto, escrito do seu jeito (5 USD, 200 créditos, 1000 Anlas…). Vazio = sem limite. Ela confere antes de cada geração paga, para quando o próximo gasto passaria do limite e anota cada gasto. As ferramentas da lista são as marcadas em Ajustes › Ferramentas.'),
    corpo, h('div', { style: { margin: '8px 0 18px' } }, status),
    h('h4', null, 'Gastos anotados pela IA'),
    h('p.dim', { style: { fontSize: '12.5px' } }, 'Arquivo .papayotron/gastos-ferramentas.md do projeto.'),
    gastos));
}
