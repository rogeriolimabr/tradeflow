// T64a — recurso kubuka_documentos (réplica de Documento): validade obrigatória e não anterior à emissão, viatura da empresa.
import test from 'node:test';
import assert from 'node:assert/strict';
import { kubukaDocumentos } from '../src/modulos/kubuka/recursos/documentos.ts';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('trava: tipo e validade obrigatórios, validade depois da emissão', () => {
  const t = ambiente();
  try {
    const v = t.registros.criar(t.gestor1, 'kubuka_viaturas', { matricula: 'LD-11-22-AA', estado: 'OPERACIONAL' });
    const d = t.registros.criar(t.gestor1, 'kubuka_documentos', { viatura_id: v.id, tipo: 'SEGURO', data_emissao: '2026-01-01', data_validade: '2027-01-01' });
    assert.equal(d.estado, 'VALIDO');
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'kubuka_documentos', { viatura_id: v.id, tipo: 'SEGURO' })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'kubuka_documentos', { viatura_id: v.id, data_validade: '2027-01-01' })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'kubuka_documentos', { viatura_id: v.id, tipo: 'LIVRETE', data_emissao: '2026-05-01', data_validade: '2026-04-01' })).status >= 400);
  } finally { t.fechar(); }
});

test('trava: a viatura de outra empresa não se liga', () => {
  const t = ambiente();
  try {
    const gestor2 = { id: 'u-g2', nome: 'Gestor 2', papel: 'gestor', ativo: true, empresa_id: t.emp2.id };
    const v2 = t.registros.criar(gestor2, 'kubuka_viaturas', { matricula: 'LD-88-88-ZZ', estado: 'OPERACIONAL' });
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'kubuka_documentos', { viatura_id: v2.id, tipo: 'SEGURO', data_validade: '2027-01-01' })).status >= 400);
  } finally { t.fechar(); }
});

test('pendência: documento com validade passada é "vencido"; arquivado não conta', () => {
  const pend = kubukaDocumentos.pendencias?.find((p) => p.chave === 'vencido');
  assert.ok(pend);
  assert.equal(pend.teste({ id: 'x', estado: 'VALIDO', data_validade: '2020-01-01' }), true);
  assert.equal(pend.teste({ id: 'x', estado: 'ARQUIVADO', data_validade: '2020-01-01' }), false);
  assert.equal(pend.teste({ id: 'x', estado: 'VALIDO', data_validade: '2999-01-01' }), false);
});
