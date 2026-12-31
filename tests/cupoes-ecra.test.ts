// T43n — regras puras do ecrã de Cupões.
import test from 'node:test';
import assert from 'node:assert/strict';
import { idsAnulados, resumoDeCupoes, saldosPorPessoa, ultimosMovimentos, type MovimentoEcra } from '../src/modulos/campo/cupoes-ecra.ts';

const m = (id: string, o: Partial<MovimentoEcra>): MovimentoEcra => ({ id, tipo: 'ENTREGA_PROMOTORA', loja: 'L', ...o });
const base: MovimentoEcra[] = [
  m('1', { promotora_id: 'p1', promotora_nome: 'Ana', saldo_delta: 50, data: '2026-12-10', hora: '09:00' }),
  m('2', { promotora_id: 'p1', promotora_nome: 'Ana', tipo: 'ENTREGA_CONSUMIDOR', saldo_delta: -20, quantidade: 20, data: '2026-12-11', hora: '10:00' }),
  m('3', { promotora_id: 'p2', promotora_nome: 'Bia', saldo_delta: 10, data: '2026-12-11', hora: '08:00' }),
  m('4', { promotora_id: 'p2', promotora_nome: 'Bia', tipo: 'PERDA', saldo_delta: -15, quantidade: 15, data: '2026-12-12', hora: '08:00' }),
];

test('saldos por pessoa: mais alto primeiro, nome do servidor', () => {
  const s = saldosPorPessoa(base);
  assert.deepEqual(s.map((x) => [x.nome, x.saldo, x.movimentos]), [['Ana', 30, 2], ['Bia', -5, 2]]);
});

test('resumo: em mãos, negativos e perdas; perda anulada não conta', () => {
  assert.deepEqual(resumoDeCupoes(base), { emMaos: 30, negativos: 1, perdas: 15 });
  const comAnulacao = [...base, m('5', { tipo: 'ANULACAO', anula_movimento_id: '4', promotora_id: 'p2', saldo_delta: 15 })];
  assert.deepEqual([...idsAnulados(comAnulacao)], ['4']);
  assert.equal(resumoDeCupoes(comAnulacao).perdas, 0);
});

test('últimos movimentos: mais recente primeiro e respeita o limite', () => {
  assert.deepEqual(ultimosMovimentos(base, 2).map((x) => x.id), ['4', '2']);
  assert.deepEqual(ultimosMovimentos(base, 0), []);
});

test('relatório por loja: entregas, perdas e devoluções; anulados fora; mais entregas primeiro', async () => {
  const { resumoPorLoja } = await import('../src/modulos/campo/cupoes-ecra.ts');
  const mv: MovimentoEcra[] = [
    m('a', { loja: '', loja_nome: 'Loja Um', tipo: 'ENTREGA_CONSUMIDOR', quantidade: 20 }),
    m('b', { loja: '', loja_nome: 'Loja Um', tipo: 'PERDA', quantidade: 3 }),
    m('c', { loja: '', loja_nome: 'Loja Dois', tipo: 'ENTREGA_CONSUMIDOR', quantidade: 50 }),
    m('d', { loja: '', loja_nome: 'Loja Dois', tipo: 'ENTREGA_CONSUMIDOR', quantidade: 10 }),
    m('e', { loja: '', tipo: 'ANULACAO', anula_movimento_id: 'd', quantidade: 10 }),
    m('f', { loja: '', loja_nome: ' loja um ', tipo: 'DEVOLUCAO', quantidade: 4 }),
  ];
  assert.deepEqual(resumoPorLoja(mv).map((x) => [x.nome, x.entregues, x.perdidos, x.devolvidos, x.movimentos]), [['Loja Dois', 50, 0, 0, 1], ['Loja Um', 20, 3, 4, 3]]);
  assert.deepEqual(resumoPorLoja([]), []);
});

test('relatório por promotora: recebidos, entregas, perdas e devoluções; anulados fora; saldo do razão', async () => {
  const { resumoPorPromotora } = await import('../src/modulos/campo/cupoes-ecra.ts');
  const mv: MovimentoEcra[] = [
    m('a', { promotora_id: 'P1', promotora_nome: 'Ana', tipo: 'ENTREGA_PROMOTORA', quantidade: 100 }),
    m('b', { promotora_id: 'P1', promotora_nome: 'Ana', tipo: 'ENTREGA_CONSUMIDOR', quantidade: 20 }),
    m('c', { promotora_id: 'P1', promotora_nome: 'Ana', tipo: 'PERDA', quantidade: 3 }),
    m('d', { promotora_id: 'P2', promotora_nome: 'Bia', tipo: 'ENTREGA_CONSUMIDOR', quantidade: 50 }),
    m('e', { promotora_id: 'P2', promotora_nome: 'Bia', tipo: 'ENTREGA_CONSUMIDOR', quantidade: 10 }),
    m('f', { promotora_id: 'P2', tipo: 'ANULACAO', anula_movimento_id: 'e', quantidade: 10 }),
  ];
  const r = resumoPorPromotora(mv);
  assert.deepEqual(r.map((x) => [x.nome, x.recebidos, x.entregues, x.perdidos, x.devolvidos]), [['Bia', 0, 50, 0, 0], ['Ana', 100, 20, 3, 0]]);
  assert.equal(r[1]?.saldo, saldosPorPessoa(mv).find((s) => s.promotora_id === 'P1')?.saldo);
  assert.deepEqual(resumoPorPromotora([]), []);
});

test('auditoria de vouchers: números das séries sem entrega ao consumidor; anulados fora; sem série não conta', async () => {
  const { lacunasPorPromotora } = await import('../src/modulos/campo/cupoes-ecra.ts');
  const mv: MovimentoEcra[] = [
    m('a', { promotora_id: 'P1', promotora_nome: 'Ana', tipo: 'ENTREGA_PROMOTORA', quantidade: 5, serie_inicial: '00010', serie_final: '00014' }),
    m('b', { promotora_id: 'P1', promotora_nome: 'Ana', tipo: 'ENTREGA_CONSUMIDOR', quantidade: 1, cupao_numero: '00010' }),
    m('c', { promotora_id: 'P1', promotora_nome: 'Ana', tipo: 'ENTREGA_CONSUMIDOR', quantidade: 1, cupao_numero: '00012' }),
    m('d', { promotora_id: 'P1', promotora_nome: 'Ana', tipo: 'ENTREGA_CONSUMIDOR', quantidade: 1, cupao_numero: '00013' }),
    m('e', { promotora_id: 'P1', tipo: 'ANULACAO', anula_movimento_id: 'd', quantidade: 1 }),
    m('f', { promotora_id: 'P2', promotora_nome: 'Bia', tipo: 'ENTREGA_PROMOTORA', quantidade: 3 }),
    m('g', { promotora_id: 'P2', promotora_nome: 'Bia', tipo: 'ENTREGA_CONSUMIDOR', quantidade: 1, cupao_numero: '77' }),
  ];
  const r = lacunasPorPromotora(mv, { amostra: 2 });
  assert.deepEqual(r.map((x) => [x.nome, x.semSerie, x.entregues, x.consumidos, x.emFalta]), [['Ana', false, 5, 2, 3], ['Bia', true, 3, 1, 0]]);
  assert.deepEqual(r[0]?.primeirosEmFalta, [11, 13]);
  assert.equal(lacunasPorPromotora([m('x', { promotora_id: 'P', tipo: 'ENTREGA_PROMOTORA', serie_inicial: 1, serie_final: 500 })], { maxFaixa: 100 })[0]?.truncado, true);
  assert.deepEqual(lacunasPorPromotora([]), []);
});

test('auditoria de vouchers: entrega com vários números e séries repetidas contam bem', async () => {
  const { lacunasPorPromotora } = await import('../src/modulos/campo/cupoes-ecra.ts');
  const mv: MovimentoEcra[] = [
    m('a', { promotora_id: 'P1', promotora_nome: 'Ana', tipo: 'ENTREGA_PROMOTORA', quantidade: 5, serie_inicial: '50001', serie_final: '50005' }),
    m('a2', { promotora_id: 'P1', promotora_nome: 'Ana', tipo: 'ENTREGA_PROMOTORA', quantidade: 5, serie_inicial: '50001', serie_final: '50005' }),
    m('b', { promotora_id: 'P1', promotora_nome: 'Ana', tipo: 'ENTREGA_CONSUMIDOR', quantidade: 4, cupao_numero: '50001 50002 50003 50004' }),
  ];
  const r = lacunasPorPromotora(mv)[0];
  assert.equal(r?.consumidos, 4);
  assert.equal(r?.emFalta, 1);
  assert.deepEqual(r?.primeirosEmFalta, [50005]);
});

test('movimento diário: por dia, anulados fora, dia mais recente primeiro', async () => {
  const { resumoPorDia } = await import('../src/modulos/campo/cupoes-ecra.ts');
  const mv: MovimentoEcra[] = [
    m('a', { tipo: 'ENTREGA_PROMOTORA', quantidade: 100, data: '2026-12-10' }),
    m('b', { tipo: 'ENTREGA_CONSUMIDOR', quantidade: 20, data: '2026-12-11' }),
    m('c', { tipo: 'ENTREGA_CONSUMIDOR', quantidade: 10, data: '2026-12-11' }),
    m('d', { tipo: 'ANULACAO', anula_movimento_id: 'c', quantidade: 10, data: '2026-12-11' }),
    m('e', { tipo: 'PERDA', quantidade: 3, data: '2026-12-11' }),
    m('f', { tipo: 'DEVOLUCAO', quantidade: 4, data: '2026-12-10' }),
    m('g', { tipo: 'PERDA', quantidade: 9 }),
  ];
  assert.deepEqual(resumoPorDia(mv).map((x) => [x.data, x.recebidos, x.entregues, x.perdidos, x.devolvidos]), [['2026-12-11', 0, 20, 3, 0], ['2026-12-10', 100, 0, 0, 4]]);
  assert.deepEqual(resumoPorDia([]), []);
});

test('filtro do relatório: período inclusivo, loja, anulação acompanha o anulado', async () => {
  const { filtrarMovimentos, lojasDosMovimentos, resumoPorDia } = await import('../src/modulos/campo/cupoes-ecra.ts');
  const mv: MovimentoEcra[] = [
    m('a', { tipo: 'ENTREGA_CONSUMIDOR', quantidade: 5, data: '2026-12-10', loja_nome: 'Loja Sol' }),
    m('b', { tipo: 'ENTREGA_CONSUMIDOR', quantidade: 7, data: '2026-12-11', loja_nome: 'loja sol' }),
    m('c', { tipo: 'ANULACAO', anula_movimento_id: 'b', quantidade: 7, data: '2026-12-13', loja_nome: 'Loja Sol' }),
    m('d', { tipo: 'ENTREGA_CONSUMIDOR', quantidade: 9, data: '2026-12-12', loja_nome: 'Loja Mar' }),
    m('e', { tipo: 'PERDA', quantidade: 1, loja_nome: 'Loja Mar' }),
  ];
  assert.deepEqual(lojasDosMovimentos(mv), ['Loja Mar', 'Loja Sol']);
  assert.equal(filtrarMovimentos(mv, {}).length, 5);
  assert.deepEqual(filtrarMovimentos(mv, { de: '2026-12-11', ate: '2026-12-12' }).map((x) => x.id), ['b', 'c', 'd']);
  assert.deepEqual(filtrarMovimentos(mv, { loja: 'LOJA SOL' }).map((x) => x.id), ['a', 'b', 'c']);
  assert.deepEqual(resumoPorDia(filtrarMovimentos(mv, { de: '2026-12-11', ate: '2026-12-11' })), []);
  assert.deepEqual(filtrarMovimentos(mv, { de: '2026-12-13' }).map((x) => x.id), []);
});

test('relatório em CSV: cabeçalho, dias e lojas, aspas e fórmulas neutralizadas', async () => {
  const { relatorioCupoesCsv } = await import('../src/modulos/campo/cupoes-ecra.ts');
  const mv: MovimentoEcra[] = [
    m('a', { tipo: 'ENTREGA_CONSUMIDOR', quantidade: 5, data: '2026-12-10', loja_nome: '=Loja; "X"' }),
    m('b', { tipo: 'PERDA', quantidade: 2, data: '2026-12-10', loja_nome: '=Loja; "X"' }),
  ];
  const linhas = relatorioCupoesCsv(mv).replace('\uFEFF', '').trim().split('\r\n');
  assert.equal(linhas[0], 'Tipo;Nome;Entregues ao consumidor;Recebidos;Perdidos;Devolvidos');
  assert.equal(linhas[1], 'Dia;2026-12-10;5;0;2;0');
  assert.equal(linhas[2], 'Loja;"\'=Loja; ""X""";5;;2;0');
  assert.ok(relatorioCupoesCsv([]).startsWith('\uFEFFTipo;'));
  // Lista parcial: o ficheiro diz que é parcial (issue #570).
  const parcial = relatorioCupoesCsv(mv, 'A mostrar 200 de 450 registos').replace('\uFEFF', '').trim().split('\r\n');
  assert.equal(parcial.at(-1), 'Aviso;A mostrar 200 de 450 registos');
  assert.equal(relatorioCupoesCsv(mv, null), relatorioCupoesCsv(mv));
});
