// Matriz de permissões (oliveMatrizPermissoes): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACOES, FUNCOES, exigirAcao, matriz, pode, type AcaoEquipa } from '../src/modulos/organizacao/matriz-permissoes.ts';

test('sem função: 403; ação desconhecida: 400', () => {
  assert.deepEqual(exigirAcao(undefined, 'criar_pedido'), { ok: false, erro: 'Sessão sem função atribuída: acesso não autorizado.', estado: 403 });
  const r = exigirAcao('ADMIN', 'inventada');
  assert.equal(r.ok ? 0 : r.estado, 400);
  assert.equal(pode('ADMIN', 'toString'), false);
});

test('coordenadora conduz a operação mas não altera o guardado, não cancela, não estorna, não gere acessos', () => {
  for (const a of ['criar_cliente', 'criar_rota', 'atribuir_rota', 'executar_rota', 'criar_pedido', 'submeter_pedido', 'aprovar_pedido', 'criar_entrega', 'faturar_pedido'])
    assert.equal(pode('COORDENADORA', a), true, a);
  for (const a of ['editar_cliente', 'editar_rota', 'rejeitar_pedido', 'cancelar_pedido', 'estornar', 'editar_fatura', 'apagar_registo', 'gerir_acessos', 'consultar_portal'])
    assert.equal(exigirAcao('COORDENADORA', a).ok, false, a);
});

test('vendedor cria e edita na carteira, cancela; não atribui, não aprova, não estorna, não gere acessos', () => {
  for (const a of ['consultar_operacao', 'criar_cliente', 'criar_rota', 'criar_pedido', 'editar_rota', 'cancelar_pedido']) assert.equal(pode('VENDEDOR', a), true, a);
  for (const a of ['atribuir_rota', 'aprovar_pedido', 'rejeitar_pedido', 'estornar', 'gerir_acessos', 'editar_fatura']) assert.equal(pode('VENDEDOR', a), false, a);
});

test('supervisor aprova, rejeita, cancela e atribui; não estorna nem gere acessos', () => {
  for (const a of ['aprovar_pedido', 'rejeitar_pedido', 'cancelar_pedido', 'atribuir_rota']) assert.equal(pode('SUPERVISOR', a), true, a);
  for (const a of ['gerir_acessos', 'estornar']) assert.equal(pode('SUPERVISOR', a), false, a);
});

test('financeiro estorna e fatura; não aprova nem cria pedidos', () => {
  assert.equal(pode('FINANCEIRO', 'estornar'), true);
  assert.equal(pode('FINANCEIRO', 'faturar_pedido'), true);
  assert.equal(pode('FINANCEIRO', 'aprovar_pedido'), false);
  assert.equal(pode('FINANCEIRO', 'criar_pedido'), false);
});

test('cliente só consulta o portal; motorista só consulta a operação; entrega só admin/gestão/coordenação/armazém', () => {
  for (const a of Object.keys(ACOES)) assert.equal(pode('CLIENTE', a), a === 'consultar_portal', a);
  assert.equal(pode('MOTORISTA', 'consultar_operacao'), true);
  assert.equal(pode('MOTORISTA', 'criar_pedido'), false);
  for (const f of FUNCOES) assert.equal(pode(f, 'criar_entrega'), ['ADMIN', 'GESTOR', 'COORDENADORA', 'ARMAZEM'].includes(f), f);
});

test('só a administração gere acessos, edita fatura e apaga; a matriz lista permite e recusa', () => {
  for (const a of ['gerir_acessos', 'editar_fatura', 'apagar_registo'] as AcaoEquipa[]) assert.deepEqual([...ACOES[a]], ['ADMIN']);
  for (const l of matriz()) assert.equal(l.permite.length + l.recusa.length, FUNCOES.length);
});
