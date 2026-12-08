// T63a — recurso kubuka_rastreadores (réplica de Rastreador): IMEI único, bateria 0–100, uma viatura por rastreador.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes?: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('trava: IMEI único, bateria entre 0 e 100 e uma viatura só tem um rastreador', () => {
  const t = ambiente();
  try {
    const v = t.registros.criar(t.gestor1, 'kubuka_viaturas', { matricula: 'LD-10-20-AA', estado: 'OPERACIONAL' });
    const a = t.registros.criar(t.gestor1, 'kubuka_rastreadores', { imei: '860000000000001', modelo: 'GT06', viatura_id: v.id, bateria: 80, operadora: 'UNITEL' });
    assert.equal(a.estado, 'ONLINE');
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'kubuka_rastreadores', { imei: '860000000000001', modelo: 'GT06' })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'kubuka_rastreadores', { imei: '860000000000002', modelo: 'GT06', bateria: 101 })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'kubuka_rastreadores', { imei: '860000000000003', modelo: 'GT06', viatura_id: v.id })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'kubuka_rastreadores', { imei: '860000000000004' })).status >= 400);
  } finally { t.fechar(); }
});

test('trava: a viatura de outra empresa não se liga', () => {
  const t = ambiente();
  try {
    const gestor2 = { id: 'u-g2', nome: 'Gestor 2', papel: 'gestor', ativo: true, empresa_id: t.emp2.id };
    const v2 = t.registros.criar(gestor2, 'kubuka_viaturas', { matricula: 'LD-99-99-ZZ', estado: 'OPERACIONAL' });
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'kubuka_rastreadores', { imei: '860000000000010', modelo: 'GT06', viatura_id: v2.id })).status >= 400);
    t.registros.criar(t.gestor1, 'kubuka_rastreadores', { imei: '860000000000011', modelo: 'GT06' });
    assert.equal(t.registros.listar(t.gestor1, 'kubuka_rastreadores').itens.length, 1);
    assert.equal(t.registros.listar(gestor2, 'kubuka_rastreadores').itens.length, 0);
  } finally { t.fechar(); }
});
