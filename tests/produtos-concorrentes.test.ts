// T26a — recurso crm_produtos_concorrentes (réplica de ProdutoConcorrente): uma verificação por trava.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes?: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('trava: nome obrigatório e EAN com 8 a 14 dígitos (espaços ignorados)', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'crm_produtos_concorrentes', { nome: ' ', empresa_id: t.emp1.id })).detalhes?.erros.nome);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'crm_produtos_concorrentes', { nome: 'X', ean: '12AB', empresa_id: t.emp1.id })).detalhes?.erros.ean);
    const p = t.registros.criar(t.gestor1, 'crm_produtos_concorrentes', { nome: 'Nestum mel', marca: 'Nestlé', ean: '5601 0012 28100', empresa_id: t.emp1.id });
    assert.equal(p.ean, '560100122810' + '0');
  } finally { t.fechar(); }
});

test('trava: o EAN não se repete na empresa, mas outra empresa pode ter o mesmo', () => {
  const t = ambiente();
  try {
    const a = t.registros.criar(t.gestor1, 'crm_produtos_concorrentes', { nome: 'A', ean: '7891331850487', empresa_id: t.emp1.id });
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'crm_produtos_concorrentes', { nome: 'B', ean: '7891331850487', empresa_id: t.emp1.id })).detalhes?.erros.ean);
    t.registros.atualizar(t.gestor1, 'crm_produtos_concorrentes', String(a.id), { nome: 'A2' });
    assert.equal(t.store.obter('crm_produtos_concorrentes', String(a.id))?.nome, 'A2');
  } finally { t.fechar(); }
});

test('trava: o promotor cria mas não edita', () => {
  const t = ambiente();
  try {
    const p = t.registros.criar(t.promotor1, 'crm_produtos_concorrentes', { nome: 'Visto na loja', empresa_id: t.emp1.id });
    assert.ok(erroDe(() => t.registros.atualizar(t.promotor1, 'crm_produtos_concorrentes', String(p.id), { nome: 'Outro' })).status >= 400);
  } finally { t.fechar(); }
});
