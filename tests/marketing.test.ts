// Marketing (T59a): uma verificação por trava do Base44 (marketingOlive).
import test from 'node:test';
import assert from 'node:assert/strict';
import { podeMarketing, contextoMarketing, verificarLigado, validarInfluencers, mesmaEmpresa, influencerSchema, campanhaSchema, publicacaoSchema } from '../src/modulos/crm/marketing.ts';

test('só Admin e Marketing (ou permissão explícita)', () => {
  assert.ok(podeMarketing('ADMIN') && podeMarketing('MARKETING') && podeMarketing('VENDEDOR', true));
  assert.ok(!podeMarketing('VENDEDOR'));
});
test('não-admin fica no ambiente do perfil', () => {
  const r = contextoMarketing({ funcao: 'MARKETING', is_teste: false, conta_contratante_id: 'c1' }, { is_teste: true });
  assert.ok(!r.ok && r.status === 403);
  const ok = contextoMarketing({ funcao: 'MARKETING', conta_contratante_id: 'c1' }, {});
  assert.ok(ok.ok && ok.contaId === 'c1' && !ok.teste);
  const adm = contextoMarketing({ funcao: 'ADMIN' }, { is_teste: true });
  assert.ok(adm.ok && adm.teste);
});
test('em teste a conta pedida tem de ser de teste e dentro do âmbito', () => {
  const p = { funcao: 'MARKETING', is_teste: true, conta_contratante_id: 'c1' };
  assert.ok(!contextoMarketing(p, { is_teste: true, conta_contratante_id: 'c2' }, { id: 'c2', is_teste: true }).ok);
  assert.ok(!contextoMarketing(p, { is_teste: true, conta_contratante_id: 'c1' }, { id: 'c1', is_teste: false }).ok);
  const ok = contextoMarketing(p, { is_teste: true, conta_contratante_id: 'c1' }, { id: 'c1', is_teste: true });
  assert.ok(ok.ok && ok.contaId === 'c1');
});
test('campanha/influencer: 404, outro ambiente 400, outra conta 403', () => {
  const ctx = { teste: false, contaId: 'c1' };
  const a = verificarLigado(ctx, null, 'Campanha');
  assert.ok(!a.ok && a.status === 404);
  const b = verificarLigado(ctx, { id: 'x', is_teste: true, conta_contratante_id: 'c1' }, 'Campanha');
  assert.ok(!b.ok && b.status === 400);
  const c = verificarLigado(ctx, { id: 'x', conta_contratante_id: 'c2' }, 'Campanha');
  assert.ok(!c.ok && c.status === 403);
  assert.ok(verificarLigado(ctx, { id: 'x', conta_contratante_id: 'c1' }, 'Campanha').ok);
});
test('influencers da campanha têm de existir no mesmo âmbito', () => {
  const ctx = { teste: false, contaId: 'c1' };
  const ex = [{ id: 'i1', conta_contratante_id: 'c1' }];
  assert.ok(validarInfluencers(ctx, ['i1'], ex).ok);
  assert.ok(!validarInfluencers(ctx, ['i1', 'i9'], ex).ok);
});
test('mesma empresa', () => {
  assert.ok(mesmaEmpresa({ conta_contratante_id: 'a' }, { conta_contratante_id: 'a' }));
  assert.ok(!mesmaEmpresa({ conta_contratante_id: 'a' }, { conta_contratante_id: 'b' }));
});
test('nome obrigatório, Kz inteiro e valores por omissão', () => {
  assert.throws(() => influencerSchema.parse({ nome: '  ' }));
  assert.throws(() => campanhaSchema.parse({ nome: '' }));
  assert.equal(campanhaSchema.parse({ nome: 'X', orcamento_previsto: '1500.6' }).orcamento_previsto, 1501);
  assert.equal(influencerSchema.parse({ nome: 'A' }).status, 'ATIVO');
  assert.equal(campanhaSchema.parse({ nome: 'X' }).status, 'RASCUNHO');
  assert.throws(() => publicacaoSchema.parse({}));
  const p = publicacaoSchema.parse({ campanha_id: 'c' });
  assert.equal(p.canal, 'INSTAGRAM_FEED');
  assert.equal(p.status, 'PLANEADA');
});
