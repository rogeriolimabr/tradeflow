import { test } from 'node:test';
import assert from 'node:assert/strict';
import { montarDevolucao, resumoDevolucao } from '../src/modulos/quero/devolucao-ecra.ts';

const base = { pedido_id: 'p1', motivo: 'cliente recusou', recebedor_user_id: 'u1', request_id: 'DEVCLI:abc123' };
const linha = (produto_id: string, quantidade: string) => ({ produto_id, quantidade, condicao: 'CONFORME' as const });

test('devolução: exige pedido, motivo de 5 letras, recebedor e uma linha', () => {
  assert.equal(montarDevolucao({ ...base, pedido_id: '', linhas: [linha('a', '1')] }).ok, false);
  assert.equal(montarDevolucao({ ...base, motivo: ' abc ', linhas: [linha('a', '1')] }).ok, false);
  assert.equal(montarDevolucao({ ...base, recebedor_user_id: '', linhas: [linha('a', '1')] }).ok, false);
  assert.equal(montarDevolucao({ ...base, linhas: [{ produto_id: '', quantidade: '', condicao: 'CONFORME' }] }).ok, false);
});

test('devolução: quantidade > 0, produto não repetido, corpo com o mesmo request_id', () => {
  assert.equal(montarDevolucao({ ...base, linhas: [linha('a', '0')] }).ok, false);
  assert.equal(montarDevolucao({ ...base, linhas: [linha('a', '')] }).ok, false);
  assert.equal(montarDevolucao({ ...base, linhas: [linha('a', '1'), linha('a', '2')] }).ok, false);
  assert.equal(montarDevolucao({ ...base, linhas: [linha('', '2')] }).ok, false);
  const r = montarDevolucao({ ...base, motivo: '  cliente recusou ', linhas: [linha('a', '1,5'), { produto_id: 'b', quantidade: '2', condicao: 'DANIFICADA' }] });
  assert.ok(r.ok);
  if (r.ok) assert.deepEqual(r.corpo, { request_id: 'DEVCLI:abc123', pedido_id: 'p1', motivo: 'cliente recusou', recebedor_user_id: 'u1', itens: [{ produto_id: 'a', quantidade: 1.5, condicao: 'CONFORME' }, { produto_id: 'b', quantidade: 2, condicao: 'DANIFICADA' }] });
});

test('devolução: resumo conta o conforme, o abate e o reenvio', () => {
  const d = [{ condicao: 'CONFORME', valor_abatido: 1000 }, { condicao: 'DANIFICADA', valor_abatido: 0 }];
  assert.match(resumoDevolucao({ devolucoes: d }), /^2 linha\(s\) registada\(s\), 1 reposta\(s\) em stock, 1\D?000 Kz abatidos à venda\.$/);
  assert.match(resumoDevolucao({ devolucoes: d, _repetido: true }), /^Já estava registada: 2 linha\(s\)/);
  assert.equal(resumoDevolucao({}), '0 linha(s) registada(s), 0 reposta(s) em stock.');
});
