// Pedido de correção de número de cupão (PedidoCorrecaoCupao / campanhaVouchers do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { aplicarPedidoNaTroca, erroDecidirCorrecao, errosPedidoCorrecao, lojaAtribuida, normLoja } from '../src/modulos/campo/correcao-cupao.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
const base = { loja_nome: 'Kero Talatona', numero_anterior: '12345', numero_novo: '12346', motivo: 'NUMERO_ILEGIVEL' };

function cenario() {
  const t = ambiente();
  const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
  const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
  t.registros.criar(t.gestor1, 'alocacoes_acao', { acao_id: acao.id, pessoa_id: ana.id, pessoa_tipo: 'PROMOTORA', ponto_principal: 'Kero Talatona' });
  const promotor = { ...t.promotor1, colaborador_id: String(ana.id) };
  return { t, acao, ana, promotor };
}

test('regras puras: números de 5 dígitos, motivo (OUTRO exige detalhe), loja e decisão', () => {
  const ok = { motivo: 'engano_copiar', detalhe: null, numeroAnterior: '12345', numeroNovo: '', loja: 'Kero' };
  assert.deepEqual(errosPedidoCorrecao(ok), {});
  assert.ok(errosPedidoCorrecao({ ...ok, numeroAnterior: '123' }).numero_anterior);
  assert.ok(errosPedidoCorrecao({ ...ok, numeroNovo: '12a45' }).numero_novo);
  assert.ok(errosPedidoCorrecao({ ...ok, motivo: '' }).motivo);
  assert.ok(errosPedidoCorrecao({ ...ok, motivo: 'X' }).motivo);
  assert.ok(errosPedidoCorrecao({ ...ok, motivo: 'OUTRO' }).detalhe);
  assert.deepEqual(errosPedidoCorrecao({ ...ok, motivo: 'OUTRO', detalhe: 'rasgado' }), {});
  assert.ok(errosPedidoCorrecao({ ...ok, loja: ' ' }).loja_nome);
  assert.equal(normLoja('  Kero  TALATÓNA '), 'kero talatona');
  assert.equal(lojaAtribuida('KERO talatona', ['Kero Talatona']), true);
  assert.equal(lojaAtribuida('Outra', ['Kero Talatona', null]), false);
  assert.equal(erroDecidirCorrecao({ veEquipa: false, estado: 'PENDENTE' })?.status, 403);
  assert.equal(erroDecidirCorrecao({ veEquipa: true, estado: 'APROVADO' })?.status, 409);
  assert.equal(erroDecidirCorrecao({ veEquipa: true, estado: 'PENDENTE' }), null);
});

test('trava: nasce PENDENTE, com estado, dia e nomes do servidor; só em seu nome e em loja atribuída; sem duplicado', () => {
  const { t, acao, ana, promotor } = cenario();
  try {
    const outra = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Rita', funcao: 'PROMOTOR' });
    const p = t.registros.criar(promotor, 'pedidos_correcao_cupao', { ...base, acao_id: acao.id, colaborador_id: outra.id, status: 'APROVADO', decidido_por_nome: 'x', acao_nome: 'Y', data: '2020-01-01' });
    assert.equal(p.status, 'PENDENTE');
    assert.equal(p.colaborador_id, ana.id);
    assert.equal(p.colaborador_nome, 'Ana');
    assert.equal(p.acao_nome, 'Natal Kero');
    assert.equal(p.decidido_por_nome, null);
    assert.notEqual(p.data, '2020-01-01');
    assert.ok(p.solicitado_em);
    assert.ok(erroDe(() => t.registros.criar(promotor, 'pedidos_correcao_cupao', { ...base, acao_id: acao.id })).detalhes?.erros?.numero_anterior); // duplicado
    assert.ok(erroDe(() => t.registros.criar(promotor, 'pedidos_correcao_cupao', { ...base, acao_id: acao.id, loja_nome: 'Outra loja', numero_novo: '55555' })).detalhes?.erros?.loja_nome);
    assert.ok(erroDe(() => t.registros.criar(promotor, 'pedidos_correcao_cupao', { ...base, acao_id: 'nao-existe', numero_novo: '55556' })).detalhes?.erros?.acao_id);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'pedidos_correcao_cupao', String(p.id))).status >= 400);
  } finally { t.fechar(); }
});

test('trava: só a supervisão decide, uma só vez; a promotora não decide nem muda o pedido', () => {
  const { t, acao, promotor } = cenario();
  try {
    const p = t.registros.criar(promotor, 'pedidos_correcao_cupao', { ...base, acao_id: acao.id });
    assert.ok(erroDe(() => t.registros.executarAcao(promotor, 'pedidos_correcao_cupao', String(p.id), 'aprovar')).status >= 400);
    assert.ok(erroDe(() => t.registros.atualizar(promotor, 'pedidos_correcao_cupao', String(p.id), { numero_novo: '99999' })).status >= 400); // a promotora não edita
    const ed = t.registros.atualizar(t.gestor1, 'pedidos_correcao_cupao', String(p.id), { numero_novo: '99999' });
    assert.equal(ed.numero_novo, '12346'); // nem a supervisão muda o que foi pedido
    const r = t.registros.executarAcao(t.gestor1, 'pedidos_correcao_cupao', String(p.id), 'recusar');
    assert.equal((r as { status?: string }).status, 'RECUSADO');
    assert.ok(erroDe(() => t.registros.executarAcao(t.gestor1, 'pedidos_correcao_cupao', String(p.id), 'aprovar')).status >= 400); // já decidido: a ação deixa de estar disponível
  } finally { t.fechar(); }
});

test('regras puras: aplicar o pedido aprovado na troca (número anterior presente, novo válido e livre)', () => {
  const b = { estadoTroca: 'VALIDA', numerosAtuais: '11111,22222', numeroAnterior: '22222', numeroNovo: '33333', usadosPorOutros: ['44444'], motivo: 'NUMERO_ILEGIVEL', por: 'Sup', em: '2026-12-26T10:00:00Z' };
  const ok = aplicarPedidoNaTroca(b);
  assert.ok(!('erro' in ok) && ok.numeros === '11111,33333' && ok.historico.de === '11111,22222' && ok.historico.para === '11111,33333');
  assert.equal((aplicarPedidoNaTroca({ ...b, estadoTroca: 'ANULADA' }) as { status: number }).status, 409);
  assert.equal((aplicarPedidoNaTroca({ ...b, numeroAnterior: '99999' }) as { status: number }).status, 409); // já corrigido
  assert.equal((aplicarPedidoNaTroca({ ...b, numeroNovo: '' }) as { status: number }).status, 422);
  assert.equal((aplicarPedidoNaTroca({ ...b, numeroNovo: '44444' }) as { status: number }).status, 409); // de outra troca
  assert.equal((aplicarPedidoNaTroca({ ...b, numeroNovo: '11111' }) as { status: number }).status, 409); // repetido na própria troca
});

test('trava: pedido ligado a uma troca — aprovar troca o número com histórico; recusar anula a troca em revisão', () => {
  const { t, acao, promotor } = cenario();
  try {
    const fat = (n: string) => t.registros.criar(promotor, 'faturas_troca', { acao_id: acao.id, numero_original: n, loja_nome: 'Kero Talatona', data_fatura: '2026-12-10', valor_kz: 5000 });
    const troca = (n: string, nums: string) => t.registros.criar(promotor, 'participantes_voucher', { acao_id: acao.id, troca_id: fat(n).id, nome_completo: 'João Silva', telefone: `92${n.padStart(7, '0')}`,
      embalagens_lista: JSON.stringify([{ tipo: '350g', qtd: 1 }]), request_id: `r-${n}`, voucher_numero: nums, origem_cupom: 'CAMARA_SISTEMA', foto_cupom_uri: 'uri://f' });
    const a = troca('1', '12345,12346');
    assert.ok(erroDe(() => t.registros.criar(promotor, 'pedidos_correcao_cupao', { ...base, acao_id: acao.id, participante_id: a.id, numero_anterior: '55555' })).detalhes?.erros?.numero_anterior);
    const p = t.registros.criar(promotor, 'pedidos_correcao_cupao', { ...base, acao_id: acao.id, participante_id: a.id, numero_anterior: '12346', numero_novo: '12399' });
    t.registros.executarAcao(t.gestor1, 'pedidos_correcao_cupao', String(p.id), 'aprovar');
    const dep = t.registros.obterNoEscopo(t.gestor1, 'participantes_voucher', String(a.id));
    assert.equal(dep.voucher_numero, '12345,12399');
    assert.equal(dep.editado_supervisor, true);
    assert.match(String(dep.correcoes_historico), /12345,12346/);
    const b = troca('2', '20001,20002'); // EM_REVISAO por defeito? só anula se estiver em revisão
    const q = t.registros.criar(promotor, 'pedidos_correcao_cupao', { ...base, acao_id: acao.id, participante_id: b.id, numero_anterior: '20001', numero_novo: '20003' });
    t.registros.executarAcao(t.gestor1, 'pedidos_correcao_cupao', String(q.id), 'recusar');
    const antes = String(b.estado_troca);
    const depB = t.registros.obterNoEscopo(t.gestor1, 'participantes_voucher', String(b.id));
    assert.equal(depB.estado_troca, antes === 'EM_REVISAO' ? 'ANULADA' : antes);
    assert.equal(depB.voucher_numero, '20001,20002'); // recusar nunca troca o número
    assert.equal(t.registros.obterNoEscopo(t.gestor1, 'faturas_troca', String(b.troca_id)).estado, 'ANULADA'); // a fatura por conferir cai com a troca
    // aprovar uma correção numa troca em revisão com a fatura conferida liberta a troca
    const c = troca('3', '30001,30002');
    t.registros.executarAcao(t.gestor1, 'faturas_troca', String(c.troca_id), 'conferir');
    const r = t.registros.criar(promotor, 'pedidos_correcao_cupao', { ...base, acao_id: acao.id, participante_id: c.id, numero_anterior: '30001', numero_novo: '30009' });
    t.registros.executarAcao(t.gestor1, 'pedidos_correcao_cupao', String(r.id), 'aprovar');
    assert.equal(t.registros.obterNoEscopo(t.gestor1, 'participantes_voucher', String(c.id)).estado_troca, 'VALIDA');
    // com a fatura ainda por conferir, aprovar corrige o número mas a troca espera
    const d = troca('4', '40001,40002');
    const r2 = t.registros.criar(promotor, 'pedidos_correcao_cupao', { ...base, acao_id: acao.id, participante_id: d.id, numero_anterior: '40001', numero_novo: '40009' });
    t.registros.executarAcao(t.gestor1, 'pedidos_correcao_cupao', String(r2.id), 'aprovar');
    assert.equal(t.registros.obterNoEscopo(t.gestor1, 'participantes_voucher', String(d.id)).estado_troca, 'EM_REVISAO');
  } finally { t.fechar(); }
});

test('issue 501: recusar a correção só anula a fatura por conferir se não houver outra troca ativa nela', () => {
  const { t, acao, promotor } = cenario();
  try {
    const f = t.registros.criar(promotor, 'faturas_troca', { acao_id: acao.id, numero_original: '9', loja_nome: 'Kero Talatona', data_fatura: '2026-12-10', valor_kz: 9000 });
    const troca = (tel: string, nums: string, rid: string) => t.registros.criar(promotor, 'participantes_voucher', { acao_id: acao.id, troca_id: f.id, nome_completo: 'João Silva', telefone: tel,
      embalagens_lista: JSON.stringify([{ tipo: '350g', qtd: 1 }]), request_id: rid, voucher_numero: nums, origem_cupom: 'CAMARA_SISTEMA', foto_cupom_uri: 'uri://f' });
    const a = troca('921000001', '60001,60002', 'r-a');
    const b = troca('921000002', '70001,70002', 'r-b');
    const p = t.registros.criar(promotor, 'pedidos_correcao_cupao', { ...base, acao_id: acao.id, participante_id: a.id, numero_anterior: '60001', numero_novo: '60009' });
    t.registros.executarAcao(t.gestor1, 'pedidos_correcao_cupao', String(p.id), 'recusar');
    assert.equal(t.registros.obterNoEscopo(t.gestor1, 'participantes_voucher', String(a.id)).estado_troca, 'ANULADA');
    assert.equal(t.registros.obterNoEscopo(t.gestor1, 'faturas_troca', String(f.id)).estado, 'EM_REVISAO'); // a outra troca ainda precisa dela
    t.registros.executarAcao(t.gestor1, 'faturas_troca', String(f.id), 'conferir'); // a outra troca pode ser confirmada
    t.registros.executarAcao(t.gestor1, 'participantes_voucher', String(b.id), 'confirmar');
    assert.equal(t.registros.obterNoEscopo(t.gestor1, 'participantes_voucher', String(b.id)).estado_troca, 'VALIDA');
  } finally { t.fechar(); }
});
