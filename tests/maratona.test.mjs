// node tests/maratona.test.mjs
import assert from 'node:assert/strict';
import { dentroDaPausa, fimDaPausa, rodadaTerminou, temRelatorio, podeComecar, ultimaRodada } from '../src/maratona-core.js';

const at = (hh, mm) => new Date(2026, 10, 30, hh, mm);
const dia = [{ de: '08:00', ate: '18:00' }];
assert.equal(dentroDaPausa(at(9, 0), dia), true);
assert.equal(dentroDaPausa(at(18, 0), dia), false);
assert.equal(dentroDaPausa(at(7, 59), dia), false);
const noite = [{ de: '23:00', ate: '07:00' }];
assert.equal(dentroDaPausa(at(23, 30), noite), true);
assert.equal(dentroDaPausa(at(3, 0), noite), true);
assert.equal(dentroDaPausa(at(7, 0), noite), false);
assert.equal(dentroDaPausa(at(12, 0), [{ de: '', ate: '10:00' }]), false);
assert.equal(fimDaPausa(at(9, 15), dia).getHours(), 18);
assert.equal(fimDaPausa(at(20, 0), dia), null);
const enc = [{ de: '08:00', ate: '12:00' }, { de: '12:00', ate: '14:30' }];
const f = fimDaPausa(at(9, 0), enc); assert.equal(f.getHours() * 60 + f.getMinutes(), 14 * 60 + 30);
const n2 = fimDaPausa(at(23, 30), noite); assert.equal(n2.getDate(), 1); assert.equal(n2.getHours(), 7);

const base = { temRodada: true, trabalhando: false, pausaPendente: false, relatorio: false, wrapPedido: false, paradaMs: 0 };
assert.equal(rodadaTerminou({ ...base, temRodada: false }), true);
assert.equal(rodadaTerminou({ ...base, relatorio: true }), true);
assert.equal(rodadaTerminou({ ...base, relatorio: true, trabalhando: true }), false);
assert.equal(rodadaTerminou({ ...base, relatorio: true, pausaPendente: true }), false, '"pausado" não é fim');
assert.equal(rodadaTerminou({ ...base }), false, 'result sem relatório (pergunta no meio, interrupção) não é fim');
assert.equal(rodadaTerminou({ ...base, wrapPedido: true, paradaMs: 5 * 60e3 }), false);
assert.equal(rodadaTerminou({ ...base, wrapPedido: true, paradaMs: 11 * 60e3 }), true);

assert.equal(temRelatorio(['R07 - Combate.md', 'R06 - x.md'], 7), true);
assert.equal(temRelatorio(['R17 - x.md'], 7), false);
assert.equal(temRelatorio(['R7.md'], 7), true);
assert.equal(temRelatorio(['R07 - x.pdf'], 7), false);

const ok = { ativa: true, fila: [{}], uso: 40, limite: 80, agora: at(20, 0), pausas: dia };
assert.equal(podeComecar(ok).ok, true);
assert.equal(podeComecar({ ...ok, fila: [] }).fim, true);
assert.equal(podeComecar({ ...ok, uso: 80 }).fim, true);
assert.equal(podeComecar({ ...ok, agora: at(10, 0) }).ok, false);
assert.equal(podeComecar({ ...ok, ativa: false }).ok, false);
// relatório antigo com o mesmo número não conta (a rodada começou depois dele)
const inicio = Date.UTC(2026, 10, 30, 21, 0);
assert.equal(temRelatorio([{ name: 'R01 - velho.md', modified: inicio / 1000 - 86400 }], 1, inicio), false);
assert.equal(temRelatorio([{ name: 'R01 - novo.md', modified: inicio / 1000 + 600 }], 1, inicio), true);
assert.equal(temRelatorio(['R01 - x.md'], 1, inicio), true, 'nome solto (sem data) conta pelo nome');
// rodada anterior à maratona, parada, sem relatório: pode seguir
assert.equal(rodadaTerminou({ ...base, rodadaAntiga: true }), true);
assert.equal(rodadaTerminou({ ...base, rodadaAntiga: true, trabalhando: true }), false);
// numeração: projeto importado já tem R03 nos relatórios e R4 no kanban
assert.equal(ultimaRodada({ rodadas: [], cartoes: ['4', '2'], relatorios: [{ name: 'R03 - Nucleo e testes.md' }, 'R1 - a.md', 'leia.md'] }), 4);
assert.equal(ultimaRodada({}), 0);
// horário de pausa é checado antes do uso (não precisa medir uso durante a pausa)
assert.equal(podeComecar({ ...ok, uso: 95, agora: at(10, 0) }).motivo, 'horário de pausa');
console.log('maratona: ok');
