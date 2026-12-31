import test from 'node:test'; import assert from 'node:assert';
import { novoEstado, avancar, conferirRastreio, conferirArquivos, docEtapa, MARCA } from '../src/trava-core.js';

test('rastreio exige trecho que existe na skill', () => {
  const textos = { s: 'Antes de editar, leia brief, feedback recente, referências e implementação atual.' };
  const linha = (t) => `| Skill | Trecho | Decisão | Arquivo | Teste |\n| --- | --- | --- | --- | --- |\n| s | ${t} | planta nova | planta.json | rota a pé |`;
  assert.deepEqual(conferirRastreio(linha('leia brief, feedback recente, referências e implementação atual'), ['s'], textos), []);
  assert.equal(conferirRastreio(linha('eu li a skill inteira e vou aplicar tudo direitinho'), ['s'], textos).length, 1);
  assert.equal(conferirRastreio('', ['s'], textos).length, 1);
});

test('prova antiga não vale e diagnóstico precisa estar completo', async () => {
  const e = { ...novoEstado(1), inicio: 1_000_000 };
  const arq = (rel, modified) => ({ rel, modified, size: 10 });
  const sem = await conferirArquivos('planta', e, [arq('concepts/a.png', 10), arq('concepts/b.png', 10)], async () => '');
  assert.equal(sem.length, 1);
  assert.deepEqual(await conferirArquivos('planta', e, [arq('concepts/a.png', 2000), arq('concepts/b.png', 2000)], async () => ''), []);
  const ruim = await conferirArquivos('visual', e, [arq('comparacoes/p.png', 2000)], async () => 'FICA tudo');
  assert.ok(ruim.length >= 3);
  assert.deepEqual(await conferirArquivos('visual', e, [arq('comparacoes/p.png', 2000)], async () => '1. a\n2. b\n3. c\nFICA x CONSERTA y SAI z'), []);
});

test('etapas em ordem, exceção registrada e fim', () => {
  const e = novoEstado(2);
  avancar(e, { por: 'usuario' }); assert.equal(e.etapa, 'planta');
  e.aprovadas.visual = { pulada: true };
  avancar(e, { por: 'usuario', pulada: true }); assert.equal(e.etapa, 'fatia');
  avancar(e, {}); assert.equal(e.etapa, 'expansao');
  avancar(e, {}); avancar(e, {}); assert.equal(e.status, 'concluido');
  assert.ok(docEtapa(novoEstado(1), ['s'], () => 'x').includes(MARCA));
});
