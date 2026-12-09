// Inscrição pública na ação (status_inscricao e inscrever de gerirLinksAcao): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decidirInscricao, emailDeInscricao, erroDeInscricao, estadoDaInscricao } from '../src/modulos/campo/links-acao.ts';

test('trava: nome e e-mail válidos obrigatórios; e-mail normalizado em minúsculas', () => {
  assert.equal(emailDeInscricao('  Ana@X.AO '), 'ana@x.ao');
  assert.equal(emailDeInscricao('sem-arroba'), '');
  assert.ok(erroDeInscricao({ nome: '', email: 'a@b.c' }));
  assert.ok(erroDeInscricao({ nome: 'Ana', email: 'x' }));
  assert.equal(erroDeInscricao({ nome: 'Ana', email: 'a@b.c' }), null);
});

test('trava: estado da inscrição — liberado só com vínculo ATIVA, ficha ativa e acesso não bloqueado', () => {
  assert.deepEqual(estadoDaInscricao(null, []), { inscrito: false, liberado: false });
  assert.deepEqual(estadoDaInscricao({ status: 'pendente' }, [{ status: 'RESERVA' }]), { inscrito: true, liberado: false });
  assert.deepEqual(estadoDaInscricao({ status: 'ativa' }, [{ status: 'ENCERRADA' }]), { inscrito: false, liberado: false });
  assert.deepEqual(estadoDaInscricao({ status: 'ativa', status_acesso: 'LIBERADO' }, [{ status: 'ATIVA' }]), { inscrito: true, liberado: true });
  assert.equal(estadoDaInscricao({ status: 'ativa', status_acesso: 'BLOQUEADO' }, [{ status: 'ATIVA' }]).liberado, false);
  assert.equal(estadoDaInscricao({ status: 'ativa', status_acesso: 'INATIVO' }, [{ status: 'ATIVA' }]).liberado, false);
});

test('trava: telefone de outra ficha (e-mail diferente) = 409 duplicada', () => {
  const d = decidirInscricao('novo@x.ao', { email: 'velho@x.ao' }, [], []);
  assert.equal(d.tipo, 'RECUSAR');
  assert.equal(d.httpCode, 409);
});

test('trava: um vínculo de cada vez — vínculo noutra ação recusa e nomeia a ação', () => {
  const d = decidirInscricao('a@x.ao', { email: 'a@x.ao' }, [], [{ acao_nome: 'Natal Kero' }]);
  assert.equal(d.tipo, 'RECUSAR');
  assert.match(d.tipo === 'RECUSAR' ? d.erro : '', /Natal Kero/);
  const d2 = decidirInscricao('a@x.ao', null, [{ status: 'ENCERRADA' }], [{}]);
  assert.match(d2.tipo === 'RECUSAR' ? d2.erro : '', /outra ação/);
});

test('trava: sem vínculo cria RESERVA pendente; vínculo existente mantém e liberta só se ATIVA', () => {
  const novo = decidirInscricao('a@x.ao', null, [], []);
  assert.equal(novo.tipo, 'CRIAR_RESERVA');
  assert.equal('liberado' in novo && novo.liberado, false);
  const reserva = decidirInscricao('a@x.ao', { email: 'a@x.ao' }, [{ status: 'RESERVA' }], []);
  assert.equal(reserva.tipo, 'MANTER');
  assert.equal('liberado' in reserva && reserva.liberado, false);
  const ativa = decidirInscricao('a@x.ao', { email: 'a@x.ao' }, [{ status: 'ATIVA' }], []);
  assert.equal(ativa.tipo !== 'RECUSAR' && ativa.liberado, true);
});
