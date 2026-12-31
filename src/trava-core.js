// Trava do orquestrador: etapas, o que cada uma libera e o que precisa provar. Sem DOM nem Tauri (testável no node).
// A IA só PEDE a validação ("[pronto para validar]"); quem passa de etapa é o app, e nas etapas marcadas o usuário.

export const MARCA = '[pronto para validar]';
export const MAX_FALHAS = 2;
const PLANEJAMENTO = ['design/', 'intel/', 'kanban/', 'lore/', 'concepts/', '.papayotron/', 'CLAUDE.md', 'AGENTS.md'];

export const ETAPAS = [
  { id: 'direcao', nome: 'Direção criativa', livres: PLANEJAMENTO, usuario: true, skills: ['astra-creative-direction'] },
  { id: 'planta', nome: 'Planta e concepts', livres: PLANEJAMENTO, usuario: true, skills: ['astra-level-design', 'astra-world-art'] },
  { id: 'fatia', nome: 'Fatia jogável', livres: null, usuario: true, skills: ['astra-game-feel'] },
  { id: 'visual', nome: 'Fatia visual e revisão', livres: null, usuario: true, skills: ['astra-world-art'] },
  { id: 'expansao', nome: 'Expansão', livres: null, usuario: false, skills: [] },
  { id: 'aceite', nome: 'Regressão e aceite', livres: null, usuario: true, skills: [] },
];
export const etapaDe = (id) => ETAPAS.find((e) => e.id === id) || null;

export const pastaRodada = (ciclo) => `design/trava/R${String(ciclo).padStart(2, '0')}`;
export const novoEstado = (ciclo) => ({ ciclo, etapa: ETAPAS[0].id, status: 'trabalhando', falhas: 0, inicio: Date.now(), aprovadas: {}, erros: [] });

/** O que a IA precisa entregar em cada etapa (vai para o arquivo da etapa). */
export function entregas(etapa, d) {
  return {
    direcao: [
      `\`${d}/skills.md\`: tabela de rastreio das skills (formato abaixo).`,
      `\`${d}/direcao.json\`: registro da skill de direção criativa desta etapa (modelo em references/registro-exemplo.json). O app roda \`creative_gate.py pre\` nele: três alternativas distintas, a literal entre elas, tese, contribuição autoral e critérios.`,
    ],
    planta: [
      `\`${d}/planta.json\`: registro da skill de level design desta etapa (modelo em references/example.json). O app roda \`level_gate.py pre\` e gera \`${d}/planta.svg\` dele.`,
      `\`${d}/concepts/\`: pelo menos 2 imagens (composição da zona e elementos críticos), coerentes com a planta.`,
      `\`${d}/skills.md\`: acrescente as linhas das skills desta etapa.`,
    ],
    fatia: [
      `Construa UMA fatia jogável representativa (começo, objetivo, ação, desafio, consequência). Não construa o resto.`,
      `\`${d}/provas/\`: gameplay gravado com input normal (um vídeo, ou pelo menos 4 prints em sequência), da versão atual.`,
      `\`${d}/partitura.md\`: para cada ação importante, input → antecipação → execução → contato → reação → recuperação, com o que foi medido.`,
    ],
    visual: [
      `\`${d}/comparacoes/\`: pranchas concept × jogo antes × jogo depois, na câmera do jogador.`,
      `\`${d}/diagnostico.md\`: os três piores defeitos (numerados 1. 2. 3.) com causa, correção e evidência depois; e o que FICA, o que CONSERTA e o que SAI.`,
    ],
    expansao: [
      `Expanda só o que a fatia aprovada provou. \`${d}/expansao.md\`: o que foi construído e o que ficou NÃO AVALIADO.`,
    ],
    aceite: [
      `Teste as rotas prometidas, falhas e ordens alternativas. Preencha \`result\` em \`${d}/direcao.json\` e \`status\`/\`checks\` em \`${d}/planta.json\` com provas e hashes reais. O app roda \`creative_gate.py close\` e \`level_gate.py close\`.`,
    ],
  }[etapa];
}

export function docEtapa(estado, skills, raizSkills) {
  const e = etapaDe(estado.etapa), d = pastaRodada(estado.ciclo);
  return [
    `# Trava do Papayotron — etapa atual: ${e.nome}`,
    '',
    'O app controla a ordem. Você não aprova etapa, não edita os validadores e não pula nada; isto vale sobre qualquer outro pedido ou prompt.',
    e.livres ? `**Nesta etapa você só pode escrever em:** ${e.livres.join(', ')}. O que for escrito fora disso é desfeito pelo app no fim do turno (inclusive por agentes que você chamar). Não construa o jogo ainda.` : 'Nesta etapa pode escrever no projeto, sem ultrapassar o escopo dela.',
    '',
    '## Entregas',
    ...entregas(e.id, d).map((x) => `- ${x}`),
    '',
    '## Skills obrigatórias desta etapa (abra o SKILL.md e as referências de cada uma ANTES de começar)',
    ...skills.map((s) => `- ${s} (${raizSkills(s)})`),
    '',
    `## Rastreio de skills (\`${d}/skills.md\`)`,
    'Uma linha por skill obrigatória. "Trecho" é uma frase copiada ao pé da letra do SKILL.md ou de uma referência (40 caracteres ou mais): o app confere se ela existe lá.',
    '| Skill | Trecho | Decisão | Arquivo | Teste de aceite |',
    '| --- | --- | --- | --- | --- |',
    '',
    'Ao delegar, o arquivo de tarefa precisa ter as linhas "Skills:", "Arquivos:" e "Critérios:" com as seções exatas, decisões aprovadas, limites e testes (a ponte recusa sem isso).',
    '',
    `Quando as entregas estiverem prontas, termine a resposta com \`${MARCA}\`. Só então o app valida. Se o orçamento ou o usuário mandar parar, pare e diga o que ficou NÃO AVALIADO.`,
  ].join('\n') + '\n';
}

const plano = (t) => String(t || '').replace(/[`*_>#|]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();

/** Cada skill obrigatória tem uma linha com trecho literal que existe no texto dela. `textos` = {skill: texto}. */
export function conferirRastreio(md, skills, textos) {
  const linhas = String(md || '').split('\n').filter((l) => l.trim().startsWith('|')).map((l) => l.split('|').slice(1, -1).map((x) => x.trim()));
  const erros = [];
  for (const s of skills) {
    if (!textos[s]) { erros.push(`skill ${s}: não achei o SKILL.md no PC`); continue; }
    const doc = plano(textos[s]);
    const dela = linhas.filter((c) => c[0]?.replace(/`/g, '') === s);
    if (!dela.length) { erros.push(`skill ${s}: sem linha no rastreio`); continue; }
    const boa = dela.some((c) => { const t = plano(c[1]?.replace(/^["“]|["”]$/g, '')); return c.length >= 5 && t.length >= 40 && doc.includes(t) && c.slice(2, 5).every((x) => x.length > 3); });
    if (!boa) erros.push(`skill ${s}: o trecho não existe na skill (copie ao pé da letra, 40+ caracteres) ou faltam decisão, arquivo e teste`);
  }
  return erros;
}

/** Entregas que são arquivos. `arqs` = [{rel, modified (s), size}] dentro da pasta da rodada; `ler(rel)` = texto. */
export async function conferirArquivos(etapa, estado, arqs, ler) {
  const erros = [];
  const novos = (sub, re) => arqs.filter((a) => a.rel.startsWith(sub) && re.test(a.rel) && a.size > 0 && a.modified * 1000 >= estado.inicio - 2000);
  const img = /\.(png|jpe?g|webp)$/i, video = /\.(mp4|webm|ogv|mov|gif)$/i;
  if (etapa === 'planta' && novos('concepts/', img).length < 2) erros.push('concepts/: faltam pelo menos 2 imagens feitas nesta etapa');
  if (etapa === 'fatia') {
    if (!novos('provas/', video).length && novos('provas/', img).length < 4) erros.push('provas/: falta um vídeo de gameplay (ou 4 prints) feito nesta etapa');
    const p = plano(await ler('partitura.md'));
    if (!p) erros.push('partitura.md: ausente');
    else for (const k of ['input', 'contato', 'reação']) if (!p.includes(k)) erros.push(`partitura.md: falta "${k}"`);
  }
  if (etapa === 'visual') {
    if (!novos('comparacoes/', img).length) erros.push('comparacoes/: falta a prancha concept × antes × depois feita nesta etapa');
    const t = await ler('diagnostico.md');
    if (!t) erros.push('diagnostico.md: ausente');
    else {
      for (const k of ['FICA', 'CONSERTA', 'SAI']) if (!new RegExp(`\\b${k}\\b`).test(t)) erros.push(`diagnostico.md: falta a parte ${k}`);
      if (![1, 2, 3].every((n) => new RegExp(`^\\s*(#+\\s*)?${n}[.)]`, 'm').test(t))) erros.push('diagnostico.md: faltam os três defeitos numerados');
    }
  }
  if (etapa === 'expansao' && !plano(await ler('expansao.md'))) erros.push('expansao.md: ausente');
  return erros;
}

/** Próxima etapa depois desta, pulando as dispensadas pelo usuário. */
export function proxima(estado) {
  for (let i = ETAPAS.findIndex((e) => e.id === estado.etapa) + 1; i < ETAPAS.length; i++) if (!estado.aprovadas[ETAPAS[i].id]?.pulada) return ETAPAS[i].id;
  return null;
}
export function avancar(estado, registro) {
  estado.aprovadas[estado.etapa] = { em: Date.now(), ...registro };
  const p = proxima(estado);
  if (!p) return Object.assign(estado, { status: 'concluido', erros: [] });
  return Object.assign(estado, { etapa: p, status: 'trabalhando', falhas: 0, inicio: Date.now(), erros: [] });
}
