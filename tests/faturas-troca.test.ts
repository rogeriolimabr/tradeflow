// Fatura de troca de vouchers (FaturaTroca do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { decidirFatura, erroConferirFatura, errosFatura, normalizarNumeroFatura, numeroMatchFatura } from '../src/modulos/campo/fatura-troca.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
const H1 = 'a'.repeat(64);
const base = { numero_original: '00123', loja_nome: 'Kero Talatona', data_fatura: '2026-12-10', valor_kz: 5000 };

test('regras puras: número normalizado e chave, validação, duplicidade e conferência', () => {
  assert.equal(normalizarNumeroFatura(' ab-12/3.4 '), 'AB1234');
  assert.equal(numeroMatchFatura('00123'), '123');
  assert.equal(numeroMatchFatura('12-3'), '123');
  assert.equal(numeroMatchFatura('000'), '0');
  assert.equal(numeroMatchFatura(''), '');
  assert.ok(errosFatura({ numero: '', loja: 'x', valorKz: 1, fotoHash: null, dataFatura: null }).numero_original);
  assert.ok(errosFatura({ numero: '1', loja: ' ', valorKz: 1, fotoHash: null, dataFatura: null }).loja_nome);
  assert.ok(errosFatura({ numero: '1', loja: 'x', valorKz: -1, fotoHash: null, dataFatura: null }).valor_kz);
  assert.ok(errosFatura({ numero: '1', loja: 'x', valorKz: 1, fotoHash: 'abc', dataFatura: null }).foto_hash);
  assert.ok(errosFatura({ numero: '1', loja: 'x', valorKz: 1, fotoHash: null, dataFatura: '10/12' }).data_fatura);
  assert.deepEqual(errosFatura({ numero: '1', loja: 'x', valorKz: 0, fotoHash: H1, dataFatura: '2026-12-10' }), {});
  const ant = [{ id: '1', estado: 'VALIDA', numero_match: '123', loja_nome: 'Kero', data_fatura: '2026-12-10', foto_hash: H1 }];
  assert.deepEqual(decidirFatura({ numeroMatch: '123', loja: 'Outra', dataFatura: '2026-12-10', fotoHash: H1 }, ant), { fotoReutilizada: false }); // outra loja: não recusa (Base44)
  assert.deepEqual(decidirFatura({ numeroMatch: '123', loja: 'Kero', dataFatura: '2026-12-11', fotoHash: null }, ant), { fotoReutilizada: false }); // outro dia: não recusa
  assert.deepEqual(decidirFatura({ numeroMatch: '123', loja: ' KERO ', dataFatura: '2026-12-10', fotoHash: H1 }, ant), { fotoReutilizada: true });
  assert.deepEqual(decidirFatura({ numeroMatch: '123', loja: 'Kero', dataFatura: '2026-12-10', fotoHash: 'b'.repeat(64) }, ant), { fotoReutilizada: false });
  assert.deepEqual(decidirFatura({ numeroMatch: '123', loja: 'Outra', dataFatura: '2026-12-10', fotoHash: null }, [{ ...ant[0]!, estado: 'ANULADA' }]), { fotoReutilizada: false });
  assert.equal(erroConferirFatura({ veEquipa: false, estado: 'EM_REVISAO', anular: false, motivo: null })?.status, 403);
  assert.equal(erroConferirFatura({ veEquipa: true, estado: 'VALIDA', anular: false, motivo: null })?.status, 409);
  assert.equal(erroConferirFatura({ veEquipa: true, estado: 'EM_REVISAO', anular: true, motivo: 'x' })?.status, 422);
  assert.equal(erroConferirFatura({ veEquipa: true, estado: 'EM_REVISAO', anular: true, motivo: 'foto falsa' }), null);
});

test('trava: nasce EM_REVISAO com dados do servidor, em nome da promotora; duplicidade e marca da foto repetida', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const outra = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Rita', funcao: 'PROMOTOR' });
    const promotor = { ...t.promotor1, colaborador_id: String(ana.id) };
    const f = t.registros.criar(promotor, 'faturas_troca', { ...base, acao_id: acao.id, colaborador_id: outra.id, estado: 'VALIDA', foto_hash: H1.toUpperCase(), numero_match: 'x', conferido_por_nome: 'y' });
    assert.equal(f.estado, 'EM_REVISAO');
    assert.equal(f.colaborador_id, ana.id);
    assert.equal(f.promotora_nome, 'Ana');
    assert.equal(f.acao_nome, 'Natal Kero');
    assert.equal(f.numero_match, '123');
    assert.equal(f.numero_normalizado, '00123');
    assert.equal(f.foto_hash, H1);
    assert.equal(f.conferido_por_nome, null);
    assert.ok(f.data && f.hora);
    const g = t.registros.criar(promotor, 'faturas_troca', { ...base, numero_original: '123', acao_id: acao.id, foto_hash: H1 }); // mesma compra, mesma foto
    assert.equal(g.foto_reutilizada_mesma_fatura, true);
    const o = t.registros.criar(promotor, 'faturas_troca', { ...base, loja_nome: 'Outra', acao_id: acao.id, foto_hash: H1 }); // mesmo número noutra loja: aceita, fica em revisão (Base44 nunca recusa por número repetido)
    assert.equal(o.estado, 'EM_REVISAO');
    assert.equal(o.foto_reutilizada_mesma_fatura, false);
    assert.ok(erroDe(() => t.registros.criar(promotor, 'faturas_troca', { ...base, numero_original: '', acao_id: acao.id })).detalhes?.erros?.numero_original);
    assert.ok(erroDe(() => t.registros.criar(promotor, 'faturas_troca', { ...base, numero_original: '9', acao_id: 'nao-existe' })).detalhes?.erros?.acao_id);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'faturas_troca', String(f.id))).status >= 400);
  } finally { t.fechar(); }
});

test('trava: só a supervisão confere ou anula, uma só vez, e a fatura não se edita', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const promotor = { ...t.promotor1, colaborador_id: String(ana.id) };
    const f = t.registros.criar(promotor, 'faturas_troca', { ...base, acao_id: acao.id });
    assert.ok(erroDe(() => t.registros.executarAcao(promotor, 'faturas_troca', String(f.id), 'conferir')).status >= 400);
    assert.ok(erroDe(() => t.registros.atualizar(promotor, 'faturas_troca', String(f.id), { valor_kz: 1 })).status >= 400);
    assert.equal(t.registros.atualizar(t.gestor1, 'faturas_troca', String(f.id), { valor_kz: 1 }).valor_kz, 5000);
    assert.ok(erroDe(() => t.registros.executarAcao(t.gestor1, 'faturas_troca', String(f.id), 'anular')).status >= 400); // sem motivo
    t.registros.atualizar(t.gestor1, 'faturas_troca', String(f.id), { motivo_revisao: 'foto de outra compra' });
    const r = t.registros.executarAcao(t.gestor1, 'faturas_troca', String(f.id), 'anular') as { estado?: string; conferido_por_id?: string };
    assert.equal(r.estado, 'ANULADA');
    assert.ok(r.conferido_por_id);
    assert.ok(erroDe(() => t.registros.executarAcao(t.gestor1, 'faturas_troca', String(f.id), 'conferir')).status >= 400);
  } finally { t.fechar(); }
});
