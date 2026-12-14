// Importação de salões sem duplicar (T62a): uma verificação por regra do Base44.
import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizarTelefone, normalizarTexto, encontrarDuplicado, patchParcial, decidirImportacao } from '../src/modulos/crm/importacao-salao.ts';

test('telefone: ignora símbolos e prefixo 244', () => {
  assert.equal(normalizarTelefone('+244 926 209 205'), '926209205');
  assert.equal(normalizarTelefone('926 209 205'), '926209205');
  assert.equal(normalizarTelefone(null), '');
});

test('nome: ignora caixa e espaços', () => {
  assert.equal(normalizarTexto(' Salão  DUQUESA'), normalizarTexto('salo duquesa'));
});

test('duplicado por telefone, ou por nome + bairro; só nome não basta', () => {
  const ex = [{ nome: 'Salao Duquesa', bairro: 'Maianga', telefone: '926209205' }];
  assert.ok(encontrarDuplicado(ex, { nome: 'Outro', telefone: '+244 926 209 205' }));
  assert.ok(encontrarDuplicado(ex, { nome: 'SALAO DUQUESA', bairro: 'maianga' }));
  assert.equal(encontrarDuplicado(ex, { nome: 'Salao Duquesa' }), undefined);
  assert.equal(encontrarDuplicado(ex, { nome: 'Salao Duquesa', bairro: 'Talatona' }), undefined);
  assert.equal(encontrarDuplicado([{ nome: 'X', telefone: '' }], { nome: 'Y', telefone: '' }), undefined);
});

test('patch: só campos vazios, com limites; produtos vai para potencial_comercial', () => {
  const p = patchParcial({ telefone: '111', bairro: '' }, { telefone: '222', bairro: 'Maianga', produtos: 'x'.repeat(400), instagram: '@s' });
  assert.deepEqual(Object.keys(p).sort(), ['bairro', 'instagram', 'potencial_comercial']);
  assert.equal(p.potencial_comercial?.length, 300);
});

test('decidir: sem duplicado cria; com duplicado atualiza só o que faltava', () => {
  assert.equal(decidirImportacao([], { nome: 'A', bairro: 'B' }).acao, 'criar');
  const r = decidirImportacao([{ nome: 'A', bairro: 'B' }], { nome: 'a', bairro: 'b', whatsapp: '9' });
  assert.equal(r.acao, 'atualizar');
  if (r.acao === 'atualizar') assert.deepEqual(r.patch, { whatsapp: '9' });
});

// T62d — importação ligada ao servidor (crm.importarSalao).
import { ambiente, erroDe } from './ajuda.js';

// tipo-unknown: o serviço é lido do ambiente de teste, que não declara tipos
type Imp = (u: object, e: object) => { acao: string; cliente: Record<string, unknown> };
// tipo-unknown: o serviço é lido do ambiente de teste, que não declara tipos
const importar = (t: object): Imp => (t as unknown as { crm: { importarSalao: Imp } }).crm.importarSalao;

test('importar: cria PROSPECT do tipo salão com origem IMPORTACAO; reenvio com o mesmo telefone não duplica', () => {
  const t = ambiente();
  try {
    const imp = importar(t);
    const a = imp(t.admin, { empresa_id: t.emp1.id, nome: 'Salao Duquesa', telefone: '926209205', bairro: 'Maianga', produtos: 'x' });
    assert.equal(a.acao, 'criado');
    assert.equal(a.cliente.status, 'PROSPECT'); assert.equal(a.cliente.tipo, 'SALAO_BELEZA'); assert.equal(a.cliente.origem, 'IMPORTACAO');
    const b = imp(t.admin, { empresa_id: t.emp1.id, nome: 'Outro nome', telefone: '+244 926 209 205' });
    assert.equal(b.acao, 'igual'); assert.equal(b.cliente.id, a.cliente.id);
    assert.equal(t.store.todos('crm_clientes').filter((c) => c.empresa_id === t.emp1.id).length, 1);
  } finally { t.fechar(); }
});

test('importar: duplicado só recebe os campos vazios, nunca sobrepõe; outra empresa não conta como duplicado', () => {
  const t = ambiente();
  try {
    const imp = importar(t);
    imp(t.admin, { empresa_id: t.emp1.id, nome: 'Salao Sol', telefone: '911111111', bairro: 'Maianga' });
    const r = imp(t.admin, { empresa_id: t.emp1.id, nome: 'SALAO SOL', bairro: 'maianga', telefone: '922222222', instagram: '@sol', endereco: 'Rua 1' });
    assert.equal(r.acao, 'atualizado');
    assert.equal(String(r.cliente.telefone).replace(/\D/g, ''), '244911111111'); assert.equal(r.cliente.instagram, '@sol'); assert.equal(r.cliente.endereco, 'Rua 1');
    assert.equal(imp(t.admin, { empresa_id: t.emp2.id, nome: 'Salao Sol', telefone: '911111111' }).acao, 'criado');
  } finally { t.fechar(); }
});

test('importar: sem nome nem telefone é 422; sem empresa (admin) é 422; duplicado arquivado é 409; sem permissão é recusado', () => {
  const t = ambiente();
  try {
    const imp = importar(t);
    assert.equal((erroDe(() => imp(t.admin, { empresa_id: t.emp1.id, bairro: 'X' })) as { status: number }).status, 422);
    assert.equal((erroDe(() => imp(t.admin, { nome: 'Sem empresa' })) as { status: number }).status, 422);
    assert.equal((erroDe(() => imp(t.admin, { empresa_id: t.emp1.id, telefone: '933333333' })) as { status: number }).status, 422); // sem nome não cria
    const c = imp(t.admin, { empresa_id: t.emp1.id, nome: 'Arq', telefone: '944444444' }).cliente;
    t.registros.arquivar(t.admin, 'crm_clientes', String(c.id));
    assert.equal((erroDe(() => imp(t.admin, { empresa_id: t.emp1.id, nome: 'Arq', telefone: '944444444' })) as { status: number }).status, 409);
    assert.ok([401, 403].includes((erroDe(() => imp({ id: 'u-c', nome: 'Consulta', papel: 'consulta', ativo: true, empresa_id: t.emp1.id }, { nome: 'Salao Z', telefone: '955555555' })) as { status: number }).status));
  } finally { t.fechar(); }
});

test('importar (#244): consulta não recebe cliente existente (igual nem arquivado) e o resultado passa por publico', () => {
  const t = ambiente();
  try {
    const imp = importar(t);
    const consulta = { id: 'u-c', nome: 'Consulta', papel: 'consulta', ativo: true, empresa_id: t.emp1.id };
    const c = imp(t.admin, { empresa_id: t.emp1.id, nome: 'Salao Real', telefone: '966666666' }).cliente;
    assert.ok([401, 403].includes((erroDe(() => imp(consulta, { telefone: '966666666' })) as { status: number }).status));
    t.registros.arquivar(t.admin, 'crm_clientes', String(c.id));
    assert.ok([401, 403].includes((erroDe(() => imp(consulta, { nome: 'Salao Real', telefone: '966666666' })) as { status: number }).status));
    assert.equal(imp(t.admin, { empresa_id: t.emp1.id, nome: 'Outro', telefone: '977777777' }).acao, 'criado');
    assert.equal(imp(t.admin, { empresa_id: t.emp1.id, nome: 'Outro', telefone: '977777777' }).acao, 'igual');
  } finally { t.fechar(); }
});
