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

// ---- Serviço (liga as regras puras ao armazenamento) ----
import { ambiente } from './ajuda.js';

type Insc = (p: { token: string; nome?: string; email?: string; telefone?: string }) => { httpCode: number; resultado: string | null; liberado: boolean };
type Serv = { campo: { inscreverAcao: Insc; estadoInscricaoAcao: (p: { token: string; email?: string; telefone?: string }) => { httpCode: number; inscrito: boolean; liberado: boolean } } };
// tipo-unknown: o serviço é lido do ambiente de teste sem tipos
const serv = (t: object) => (t as unknown as Serv).campo;

test('serviço: inscrição cria ficha e vínculo RESERVA; repetir não duplica; token de outro tipo = 401', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const link = t.registros.criar(t.gestor1, 'links_acao', { acao_id: acao.id, tipo: 'INSCRICAO' });
    const campo = t.registros.criar(t.gestor1, 'links_acao', { acao_id: acao.id, tipo: 'CAMPO' });
    const pedido = { token: String(link.token), nome: 'Ana', email: 'Ana@X.ao', telefone: '923456789' };
    assert.equal(serv(t).inscreverAcao({ ...pedido, token: String(campo.token) }).httpCode, 401);
    assert.equal(serv(t).inscreverAcao({ ...pedido, nome: '' }).httpCode, 400);
    assert.equal(t.store.todos('alocacoes_acao').length, 0);
    const r = serv(t).inscreverAcao(pedido);
    assert.equal(r.httpCode, 200);
    assert.equal(r.liberado, false);
    assert.equal(t.store.todos('alocacoes_acao').length, 1);
    assert.equal(t.store.todos('alocacoes_acao')[0]?.status, 'RESERVA');
    assert.equal(serv(t).inscreverAcao(pedido).httpCode, 200);
    assert.equal(t.store.todos('alocacoes_acao').length, 1);
    assert.equal(t.store.todos('colaboradores').length, 1);
    assert.deepEqual(serv(t).estadoInscricaoAcao({ token: String(link.token), email: 'ana@x.ao', telefone: '923456789' }), { httpCode: 200, motivo: null, mensagem: '', acao: { id: String(acao.id), nome: 'Natal Kero' }, inscrito: true, liberado: false });
  } finally { t.fechar(); }
});

test('serviço: telefone de outra ficha e vínculo noutra ação = 409 sem criar nada', () => {
  const t = ambiente();
  try {
    const a1 = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Ação 1' });
    const a2 = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Ação 2' });
    const l1 = t.registros.criar(t.gestor1, 'links_acao', { acao_id: a1.id, tipo: 'INSCRICAO' });
    const l2 = t.registros.criar(t.gestor1, 'links_acao', { acao_id: a2.id, tipo: 'INSCRICAO' });
    assert.equal(serv(t).inscreverAcao({ token: String(l1.token), nome: 'Ana', email: 'a@x.ao', telefone: '923456789' }).httpCode, 200);
    assert.equal(serv(t).inscreverAcao({ token: String(l2.token), nome: 'Ana', email: 'a@x.ao', telefone: '923456789' }).httpCode, 409);
    assert.equal(serv(t).inscreverAcao({ token: String(l1.token), nome: 'Outra', email: 'b@x.ao', telefone: '923456789' }).httpCode, 409);
    assert.equal(t.store.todos('alocacoes_acao').length, 1);
    assert.equal(t.store.todos('colaboradores').length, 1);
  } finally { t.fechar(); }
});
