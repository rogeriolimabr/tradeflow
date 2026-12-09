import test from 'node:test';
import assert from 'node:assert/strict';
import { blocosDaLoja, type Bloco, livresDoBloco, numeroUsadoComAncora, numerosUsados, parseNumerosCupoes, proximosNumerosBloco, saldoPorBloco, saldoPromotora, ultimoContiguoBloco, validarListaCupoes, verificarCupoesTroca, type MovimentoCupao } from '../src/modulos/campo/cupoes.ts';

const ent = (id: string, si: number, sf: number, criado_em: string, extra: Partial<MovimentoCupao> = {}): MovimentoCupao => ({ id, tipo: 'ENTREGA_PROMOTORA', loja: 'L', serie_inicial: si, serie_final: sf, quantidade: sf - si + 1, criado_em, ...extra });

test('parse: separadores, faixas com hífen e «a», «e» como conjunção', () => {
  assert.deepEqual(parseNumerosCupoes('51201, 51202;51203'), ['51201', '51202', '51203']);
  assert.deepEqual(parseNumerosCupoes('51201-51204'), ['51201', '51202', '51203', '51204']);
  assert.deepEqual(parseNumerosCupoes('50401 a 50403'), ['50401', '50402', '50403']);
  assert.deepEqual(parseNumerosCupoes('50401 e 50402'), ['50401', '50402']);
  assert.deepEqual(parseNumerosCupoes(''), []);
});

test('validarListaCupoes: quantidade, 5 dígitos, repetidos', () => {
  assert.deepEqual(validarListaCupoes('51201 51202', 2), { numeros: ['51201', '51202'] });
  assert.equal((validarListaCupoes('51201', 2) as { codigo: string }).codigo, 'QUANTIDADE_NUMEROS_INVALIDA');
  assert.equal((validarListaCupoes('5120 51202', 2) as { codigo: string }).codigo, 'NUMERO_BILHETE_INCOMPLETO');
  assert.equal((validarListaCupoes('51201 51201', 2) as { codigo: string }).codigo, 'CUPOM_REPETIDO');
});

test('usados: consumos válidos contam, quantidade 0 e transferências não', () => {
  const u = numerosUsados([
    { id: '1', tipo: 'ENTREGA_CONSUMIDOR', loja: 'L', cupao_numero: '50001', quantidade: 1 },
    { id: '2', tipo: 'ENTREGA_CONSUMIDOR', loja: 'L', cupao_numero: '50002', quantidade: 0 },
    { id: '3', tipo: 'TRANSFERENCIA', loja: 'L', cupao_numero: '50401-50500', quantidade: 100 },
  ], ['50003']);
  assert.deepEqual([...u].sort(), ['50001', '50003']);
});

test('blocos: entrega mais recente é a ativa; âncora passa à frente; declaração qt0 sem consumos fica fora', () => {
  const sem = new Set<string>();
  const b = blocosDaLoja([ent('a', 53001, 53099, '2026-12-01'), ent('b', 52801, 52900, '2026-12-06'), ent('z', 51001, 51100, '2026-12-08', { quantidade: 0 })], sem);
  assert.deepEqual(b.map((x) => x.si), [52801, 53001]);
  const anc = blocosDaLoja([ent('a', 53001, 53099, '2026-12-01', { talao_ultimo_usado: 53010 }), ent('b', 52801, 52900, '2026-12-06')], sem);
  assert.equal(anc[0]?.si, 53001);
});

test('blocos: a mesma série repete-se uma vez, ganha a que tem âncora; qt0 com consumos na série entra', () => {
  const b = blocosDaLoja([ent('a', 51001, 51100, '2026-12-01'), ent('b', 51001, 51100, '2026-12-08', { quantidade: 0, talao_ultimo_usado: 51005 })], new Set());
  assert.equal(b.length, 1); assert.equal(b[0]?.talao_ultimo_usado, 51005);
  const q0 = blocosDaLoja([ent('c', 50201, 50300, '2026-12-02', { quantidade: 0 })], new Set(['50210']));
  assert.equal(q0.length, 1);
});

test('âncora: último contíguo, usado até à âncora, livres só depois dela', () => {
  const b = blocosDaLoja([ent('a', 53101, 53200, '2026-12-01', { talao_ultimo_usado: 53179 })], new Set())[0] as Bloco;
  assert.equal(ultimoContiguoBloco(b, new Set()), 53179);
  assert.equal(numeroUsadoComAncora('53108', [b], new Set()), true);
  assert.equal(numeroUsadoComAncora('53180', [b], new Set()), false);
  assert.equal(livresDoBloco(b, new Set()).length, 21);
  const s = blocosDaLoja([ent('a', 100, 110, '2026-12-01')], new Set())[0] as Bloco;
  assert.equal(ultimoContiguoBloco(s, new Set(['103', '105', '200'])), 105);
});

test('livres: retira usados e reservados, com buracos', () => {
  const b = blocosDaLoja([ent('a', 50001, 50005, '2026-12-01')], new Set())[0] as Bloco;
  assert.deepEqual(livresDoBloco(b, new Set(['50002']), new Set(['50004'])), ['50001', '50003', '50005']);
});

test('proposta: passa ao bloco seguinte e avisa; blocos sobrepostos não repetem números; esgotado', () => {
  const blocos = blocosDaLoja([ent('a', 50001, 50003, '2026-12-06'), ent('b', 50101, 50105, '2026-12-01')], new Set());
  const p = proximosNumerosBloco(blocos, new Set(['50001']), new Set(), 4);
  assert.deepEqual(p.numeros, ['50002', '50003', '50101', '50102']);
  assert.deepEqual(p.passou_bloco, { de: '50001-50003', para: '50101-50105' });
  assert.equal(p.restantes, 7); assert.equal(p.bloco_esgotado, false);
  const sobrepostos = blocosDaLoja([ent('a', 53101, 53200, '2026-12-01', { talao_ultimo_usado: 53179 }), ent('b', 53180, 53200, '2026-12-02')], new Set());
  const q = proximosNumerosBloco(sobrepostos, new Set(), new Set(), 2);
  assert.deepEqual(q.numeros, ['53180', '53181']); assert.equal(q.restantes, 21);
  const e = proximosNumerosBloco(blocos, new Set(), new Set(), 50);
  assert.equal(e.bloco_esgotado, true);
  assert.equal(proximosNumerosBloco([], new Set(), new Set(), 1).bloco, null);
});

test('troca: fora de todos os blocos, usado e bloco antigo aceite', () => {
  const blocos = blocosDaLoja([ent('a', 50001, 50100, '2026-12-06'), ent('b', 49001, 49100, '2026-12-01')], new Set());
  const r = verificarCupoesTroca(blocos, new Set(['50010']), ['50010', '49050', '60000']);
  assert.deepEqual(r.map((x) => [x.usado, x.fora_bloco]), [[true, false], [false, false], [false, true]]);
});

test('saldo da pessoa: soma por todos os ids, transferências anulam-se, sem contar outros', () => {
  const movs: MovimentoCupao[] = [
    { id: '1', tipo: 'ENTREGA_PROMOTORA', loja: 'L', promotora_id: 'u1', saldo_delta: 100 },
    { id: '2', tipo: 'TRANSFERENCIA', loja: 'L', promotora_id: 'u1', saldo_delta: -100 },
    { id: '3', tipo: 'TRANSFERENCIA', loja: 'L', promotora_id: 'p1', saldo_delta: 100 },
    { id: '4', tipo: 'ENTREGA_CONSUMIDOR', loja: 'L', promotora_id: 'p1', saldo_delta: -2.5 },
    { id: '5', tipo: 'ENTREGA_PROMOTORA', loja: 'L', promotora_id: 'outra', saldo_delta: 999 },
  ];
  assert.equal(saldoPromotora(movs, ['u1', 'p1']), 97.5);
  assert.equal(saldoPromotora(movs, []), 0);
});

test('saldo por bloco: não soma blocos, devolução a favor, anulado fora', () => {
  const movs: MovimentoCupao[] = [
    ent('e1', 50701, 50800, '2026-12-01'), ent('e2', 52201, 52300, '2026-12-02'),
    { id: 'c1', tipo: 'ENTREGA_CONSUMIDOR', loja: 'L', cupao_numero: '50701 50702' },
    { id: 'c2', tipo: 'PERDA', loja: 'L', cupao_numero: '52201' },
    { id: 'd1', tipo: 'DEVOLUCAO', loja: 'L', cupao_numero: '50702' },
    { id: 'c3', tipo: 'ENTREGA_CONSUMIDOR', loja: 'L', cupao_numero: '52202' },
    { id: 'an', tipo: 'ANULACAO', loja: 'L', anula_movimento_id: 'c3' },
  ];
  const s = saldoPorBloco(movs);
  assert.deepEqual(s.map((x) => [x.serie_inicial, x.entregue, x.consumido, x.saldo]), [['50701', 100, 1, 99], ['52201', 100, 1, 99]]);
});
