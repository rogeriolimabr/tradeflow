// T64a — recurso kubuka_documentos (réplica de Documento): validade obrigatória, estado só do servidor, arquivar só pela ação.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { estadoPorValidade } from '../src/modulos/kubuka/recursos/documentos.ts';

type ErroApi = { status: number };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
const somaDias = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

test('regra pura: vencido, a expirar (≤ 30 dias) e válido', () => {
  assert.equal(estadoPorValidade('2026-01-01', '2026-01-02'), 'VENCIDO');
  assert.equal(estadoPorValidade('2026-01-02', '2026-01-02'), 'A_EXPIRAR');
  assert.equal(estadoPorValidade('2026-02-01', '2026-01-02'), 'A_EXPIRAR');
  assert.equal(estadoPorValidade('2026-02-02', '2026-01-02'), 'VALIDO');
});

test('trava: viatura, tipo e validade obrigatórios; o estado calcula-se e não se escolhe', () => {
  const t = ambiente();
  try {
    const v = t.registros.criar(t.gestor1, 'kubuka_viaturas', { matricula: 'LD-11-22-BB', estado: 'OPERACIONAL' });
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'kubuka_documentos', { viatura_id: v.id, tipo: 'SEGURO' })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'kubuka_documentos', { tipo: 'SEGURO', data_validade: somaDias(100) })).status >= 400);
    const d = t.registros.criar(t.gestor1, 'kubuka_documentos', { viatura_id: v.id, tipo: 'SEGURO', data_validade: somaDias(100), estado: 'VENCIDO' });
    assert.equal(d.estado, 'VALIDO');
    assert.equal(t.registros.criar(t.gestor1, 'kubuka_documentos', { viatura_id: v.id, tipo: 'LIVRETE', data_validade: somaDias(10) }).estado, 'A_EXPIRAR');
    assert.equal(t.registros.criar(t.gestor1, 'kubuka_documentos', { viatura_id: v.id, tipo: 'OUTRO', data_validade: somaDias(-1) }).estado, 'VENCIDO');
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'kubuka_documentos', { viatura_id: v.id, tipo: 'OUTRO', data_emissao: somaDias(5), data_validade: somaDias(1) })).status >= 400);
    const r = t.registros.atualizar(t.gestor1, 'kubuka_documentos', String(d.id), { data_validade: somaDias(-3) });
    assert.equal(r.estado, 'VENCIDO');
  } finally { t.fechar(); }
});

test('trava: arquivar só pela ação, fica arquivado e a viatura de outra empresa não se liga', () => {
  const t = ambiente();
  try {
    const v = t.registros.criar(t.gestor1, 'kubuka_viaturas', { matricula: 'LD-33-44-CC', estado: 'OPERACIONAL' });
    const d = t.registros.criar(t.gestor1, 'kubuka_documentos', { viatura_id: v.id, tipo: 'SEGURO', data_validade: somaDias(100) });
    assert.equal(erroDe(() => t.registros.arquivar(t.admin, 'kubuka_documentos', String(d.id))).status, 422);
    t.registros.executarAcao(t.gestor1, 'kubuka_documentos', String(d.id), 'arquivar_documento');
    assert.equal(t.registros.atualizar(t.gestor1, 'kubuka_documentos', String(d.id), { data_validade: somaDias(-9) }).estado, 'ARQUIVADO');
    const gestor2 = { id: 'u-g2', nome: 'Gestor 2', papel: 'gestor', ativo: true, empresa_id: t.emp2.id };
    const v2 = t.registros.criar(gestor2, 'kubuka_viaturas', { matricula: 'LD-55-66-DD', estado: 'OPERACIONAL' });
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'kubuka_documentos', { viatura_id: v2.id, tipo: 'SEGURO', data_validade: somaDias(100) })).status >= 400);
  } finally { t.fechar(); }
});
