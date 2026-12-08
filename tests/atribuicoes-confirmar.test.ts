// Atribuições a confirmar (gerirAtribuicoesLojas do Base44): atribuir só a loja ativa da empresa.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('trava: atribuir a loja à pessoa exige loja ativa; ativa atribui e a decisão é única', () => {
  const t = ambiente();
  try {
    const p = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const loja = t.registros.criar(t.gestor1, 'lojas', { nome: 'Kero Talatona' });
    const inativa = t.registros.criar(t.gestor1, 'lojas', { nome: 'Loja Parada', status: 'INATIVA' });
    const a = t.registros.criar(t.gestor1, 'atribuicoes_confirmar', {}, { porServico: true, definir: { loja_id: inativa.id, loja_nome: 'Loja Parada', colaborador_id: p.id, modulo: 'CHECKIN', registro_id: 'r1', data: '2026-12-08' } });
    const e = erroDe(() => t.registros.atualizar(t.gestor1, 'atribuicoes_confirmar', String(a.id), { acao_tomada: 'ATRIBUIR_LOJA_PESSOA' }));
    assert.ok(e.status >= 400);
    assert.equal(t.registros.obter(t.gestor1, 'atribuicoes_confirmar', String(a.id)).status, 'PENDENTE');
    const b = t.registros.criar(t.gestor1, 'atribuicoes_confirmar', {}, { porServico: true, definir: { loja_id: loja.id, loja_nome: 'L', colaborador_id: p.id, modulo: 'CHECKIN', registro_id: 'r2', data: '2026-12-08' } });
    const d = t.registros.atualizar(t.gestor1, 'atribuicoes_confirmar', String(b.id), { acao_tomada: 'ATRIBUIR_LOJA_PESSOA' });
    assert.equal(d.status, 'CONFIRMADA');
  } finally { t.fechar(); }
});
