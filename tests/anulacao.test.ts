// T55c — regras da anulação manual (réplica de anularOlive): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { preverAnulacao, podeAnular, validarExecucaoAnulacao, ErroAnulacao } from '../src/modulos/quero/anulacao.ts';

// tipo-unknown: qualquer função de teste pode ser executada
const estado = (fn: () => unknown): number | undefined => { try { fn(); } catch (e) { return e instanceof ErroAnulacao ? e.status : -1; } return undefined; };
const base = { perfil: 'gestor', pedido: { status: 'CONFIRMADO' } };

test('só admin e gestor anulam (403 para os outros perfis)', () => {
  assert.equal(estado(() => preverAnulacao({ ...base, perfil: 'coordenador' })), 403);
  assert.equal(estado(() => preverAnulacao({ ...base, perfil: 'vendedor' })), 403);
  assert.equal(estado(() => preverAnulacao({ ...base, perfil: 'admin' })), undefined);
});

test('âmbito: pedido de outra conta contratante (403); ambiente teste/real só atravessa o admin', () => {
  assert.equal(estado(() => podeAnular('gestor', { conta_contratante_id: 'c2' }, { contaPerfil: 'c1' })), 403);
  assert.equal(estado(() => podeAnular('gestor', { ambiente_teste: true }, { perfilTeste: false })), 403);
  assert.equal(estado(() => podeAnular('admin', { ambiente_teste: true }, { perfilTeste: false })), undefined);
});

test('sem venda e sem entrega feita: sem_expedicao; entrega planeada não bloqueia', () => {
  const p = preverAnulacao({ ...base, entregas: [{ status: 'PLANEADA' }] });
  assert.equal(p.cenario, 'sem_expedicao');
  assert.deepEqual(p.bloqueios, []);
});

test('pedido faturado ou entrega fechada sem venda confirmada: faturado_sem_venda (venda já anulada não pesa)', () => {
  assert.equal(preverAnulacao({ ...base, pedido: { status: 'FATURADO' }, vendas: [{ status: 'CANCELADA' }] }).cenario, 'faturado_sem_venda');
  assert.equal(preverAnulacao({ ...base, entregas: [{ status: 'ENTREGUE' }] }).cenario, 'faturado_sem_venda');
});

test('venda confirmada sem pagamentos por estornar: venda_sem_pagamento; estornados não contam', () => {
  const p = preverAnulacao({ ...base, vendas: [{ status: 'CONFIRMADA' }], pagamentos: [{ status: 'ESTORNADO', valor: 500 }] });
  assert.equal(p.cenario, 'venda_sem_pagamento');
  assert.deepEqual(p.pendencias, []);
});

test('venda confirmada com recebimento: venda_com_pagamento e pendência de reembolso = recebido validado (registado não conta)', () => {
  const p = preverAnulacao({ ...base, vendas: [{ status: 'CONFIRMADA' }], pagamentos: [{ status: 'VALIDADO', valor: 7000 }, { status: 'REGISTADO', valor: 300 }, { status: 'ESTORNADO', valor: 900 }] });
  assert.equal(p.cenario, 'venda_com_pagamento');
  assert.equal(p.recebidoValidado, 7000);
  assert.equal(p.pendencias.length, 1);
  assert.equal(p.pendencias[0]?.valor, 7000);
});

test('entrega em trânsito bloqueia: sem libertação a mensagem diz que não está disponível; em teste pede concluir como recusada', () => {
  const sem = preverAnulacao({ ...base, vendas: [{ status: 'CONFIRMADA' }], entregas: [{ status: 'EM_ROTA' }] });
  assert.equal(sem.cenario, null);
  assert.match(sem.bloqueios[0] ?? '', /não está disponível/);
  const teste = preverAnulacao({ perfil: 'gestor', pedido: { status: 'CONFIRMADO', ambiente_teste: true }, perfilTeste: true, entregas: [{ status: 'PARCIAL' }] });
  assert.match(teste.bloqueios[0] ?? '', /RECUSADA na porta/);
  const conta = preverAnulacao({ ...base, entregas: [{ status: 'EM_ROTA' }], recusadaDisponivel: true });
  assert.match(conta.bloqueios[0] ?? '', /RECUSADA na porta/);
});

test('devolução pendente de receção bloqueia a anulação', () => {
  const p = preverAnulacao({ ...base, entregas: [{ status: 'ENTREGUE', devolucao_pendente: true }] });
  assert.equal(p.cenario, null);
  assert.match(p.bloqueios.join(' '), /devolução pendente/i);
});

test('executar: motivo ≥ 5 e request_id obrigatórios (400); bloqueio recusa com 409', () => {
  const ok = preverAnulacao(base);
  assert.equal(estado(() => validarExecucaoAnulacao({ motivo: 'abc', request_id: 'r1' }, ok)), 400);
  assert.equal(estado(() => validarExecucaoAnulacao({ motivo: 'pedido duplicado', request_id: ' ' }, ok)), 400);
  const bloqueado = preverAnulacao({ ...base, entregas: [{ status: 'EM_ROTA' }] });
  assert.equal(estado(() => validarExecucaoAnulacao({ motivo: 'pedido duplicado', request_id: 'r1' }, bloqueado)), 409);
  assert.deepEqual(validarExecucaoAnulacao({ motivo: '  pedido duplicado ', request_id: 'r1' }, ok), { motivo: 'pedido duplicado', cenario: 'sem_expedicao' });
});
