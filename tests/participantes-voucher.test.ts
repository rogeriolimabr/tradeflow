// Participante da troca de vouchers (ParticipanteVoucher do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import type { Valor } from '../src/nucleo/tipos.ts';
import { aplicarCorrecaoTroca, calcularTroca, erroDecidirParticipante, erroLimites, erroNumerosCupoes, estadoPelaFatura, normalizarTelefone, provaDaFoto } from '../src/modulos/campo/participante-voucher.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
const lista = (...i: { tipo: string; qtd: number }[]) => JSON.stringify(i);

test('regras puras: telefone, cálculo, estado pela fatura, limites e decisão', () => {
  assert.equal(normalizarTelefone('+244 923-456-789'), '244923456789');
  assert.equal(normalizarTelefone('12345'), null);
  const c = calcularTroca(lista({ tipo: '350g', qtd: 2 }, { tipo: '12g', qtd: 40 }));
  assert.ok(!('erro' in c) && c.vouchers === 6 && c.embalagens === 42);
  assert.ok('erro' in calcularTroca('não é json'));
  assert.ok('erro' in calcularTroca(lista({ tipo: 'xyz', qtd: 1 })));
  assert.ok('erro' in calcularTroca(lista({ tipo: '12g', qtd: 10 })));
  assert.deepEqual(estadoPelaFatura('VALIDA'), { estado: 'VALIDA' });
  assert.deepEqual(estadoPelaFatura('EM_REVISAO'), { estado: 'EM_REVISAO' });
  assert.ok('erro' in estadoPelaFatura('ANULADA'));
  assert.equal(erroLimites({ novos: 5, jaDoParticipante: 0, jaDoDia: 0, limiteParticipante: 0, maxPorDia: 0 }), null);
  assert.ok(erroLimites({ novos: 3, jaDoParticipante: 3, jaDoDia: 0, limiteParticipante: 5, maxPorDia: 0 }));
  assert.ok(erroLimites({ novos: 3, jaDoParticipante: 0, jaDoDia: 8, limiteParticipante: 0, maxPorDia: 10 }));
  const d = { veEquipa: true, estado: 'EM_REVISAO', anular: false, motivo: null, estadoFatura: 'VALIDA' };
  assert.equal(erroDecidirParticipante({ ...d, veEquipa: false })?.status, 403);
  assert.equal(erroDecidirParticipante({ ...d, estadoFatura: 'EM_REVISAO' })?.status, 409);
  assert.equal(erroDecidirParticipante({ ...d, estado: 'VALIDA' })?.status, 409);
  assert.equal(erroDecidirParticipante(d), null);
  assert.equal(erroDecidirParticipante({ ...d, anular: true, motivo: 'x' })?.status, 422);
  assert.equal(erroDecidirParticipante({ ...d, anular: true, estado: 'ANULADA', motivo: 'duplicada' })?.status, 409);
});

test('trava: vouchers e dados da fatura do servidor, limites, idempotência, confirmar e anular', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const outraAcao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Outra' });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const rita = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Rita', funcao: 'PROMOTOR' });
    t.registros.criar(t.gestor1, 'mecanicas_voucher', { acao_id: acao.id, limite_vouchers_por_participante: 6, voucher_max_por_dia: 8 });
    const promotor = { ...t.promotor1, colaborador_id: String(ana.id) };
    const fat = (num: string, quem = promotor) => t.registros.criar(quem, 'faturas_troca', { acao_id: acao.id, numero_original: num, loja_nome: 'Kero Talatona', data_fatura: '2026-12-10', valor_kz: 5000 });
    const f1 = fat('100'); const f2 = fat('200'); const f3 = fat('300');
    const novo = (f: { id: Valor }, extra: Record<string, Valor> = {}) => ({ acao_id: acao.id, troca_id: f.id, nome_completo: 'João Silva', telefone: '923 456 789',
      embalagens_lista: lista({ tipo: '350g', qtd: 2 }), request_id: `r-${Math.random()}`, ...extra });
    const p = t.registros.criar(promotor, 'participantes_voucher', novo(f1, { qtd_vouchers: 99, estado_troca: 'VALIDA', loja_nome: 'x', colaborador_id: rita.id }));
    assert.equal(p.qtd_vouchers, 4);
    assert.equal(p.qtd_embalagens, 2);
    assert.equal(p.estado_troca, 'EM_REVISAO'); // fatura ainda em revisão
    assert.equal(p.telefone, '923456789');
    assert.equal(p.loja_nome, 'Kero Talatona');
    assert.equal(p.numero_factura, '100');
    assert.equal(p.troca_id, f1.id);
    assert.equal(p.colaborador_id, ana.id);
    assert.equal(p.promotora_nome, 'Ana');
    assert.ok(p.data && p.hora);
    const rid = 'repetido-1';
    t.registros.criar(promotor, 'participantes_voucher', novo(f2, { telefone: '911111111', request_id: rid }));
    assert.ok(erroDe(() => t.registros.criar(promotor, 'participantes_voucher', novo(f2, { telefone: '911111111', request_id: rid }))).status >= 400);
    assert.equal(erroDe(() => t.registros.criar(promotor, 'participantes_voucher', novo(f3))).status, 409); // mesmo telefone: 4 + 4 > 6
    assert.equal(erroDe(() => t.registros.criar(promotor, 'participantes_voucher', novo(f3, { telefone: '922222222' }))).status, 409); // dia: 8 + 4 > 8
    assert.ok(erroDe(() => t.registros.criar(promotor, 'participantes_voucher', novo(f3, { telefone: '123' }))).detalhes?.erros?.telefone);
    assert.ok(erroDe(() => t.registros.criar(promotor, 'participantes_voucher', novo(f3, { embalagens_lista: lista({ tipo: '12g', qtd: 5 }) }))).detalhes?.erros?.embalagens_lista);
    assert.ok(erroDe(() => t.registros.criar(promotor, 'participantes_voucher', { ...novo(f3), acao_id: outraAcao.id })).detalhes?.erros?.troca_id);
    const fRita = t.registros.criar({ ...t.promotor1, colaborador_id: String(rita.id) }, 'faturas_troca', { acao_id: acao.id, numero_original: '900', loja_nome: 'Kero', data_fatura: '2026-12-10' });
    assert.ok(erroDe(() => t.registros.criar(promotor, 'participantes_voucher', novo(fRita, { telefone: '933333333' }))).detalhes?.erros?.troca_id);
    // confirmar: só com a fatura válida e só a supervisão
    assert.equal(erroDe(() => t.registros.executarAcao(t.gestor1, 'participantes_voucher', String(p.id), 'confirmar')).status, 409);
    t.registros.executarAcao(t.gestor1, 'faturas_troca', String(f1.id), 'conferir');
    assert.equal(erroDe(() => t.registros.executarAcao(promotor, 'participantes_voucher', String(p.id), 'confirmar')).status, 403);
    assert.equal((t.registros.executarAcao(t.gestor1, 'participantes_voucher', String(p.id), 'confirmar') as { estado_troca?: string }).estado_troca, 'VALIDA');
    assert.ok(erroDe(() => t.registros.executarAcao(t.gestor1, 'participantes_voucher', String(p.id), 'confirmar')).status >= 400);
    // anular exige motivo; anulada liberta o limite e a fatura anulada recusa nova troca
    assert.equal(erroDe(() => t.registros.executarAcao(t.gestor1, 'participantes_voucher', String(p.id), 'anular')).status, 422);
    t.registros.atualizar(t.gestor1, 'participantes_voucher', String(p.id), { motivo_anulacao: 'participante duplicado' });
    const an = t.registros.executarAcao(t.gestor1, 'participantes_voucher', String(p.id), 'anular') as { estado_troca?: string; anulado_por_nome?: string };
    assert.equal(an.estado_troca, 'ANULADA');
    assert.equal(an.anulado_por_nome, t.gestor1.nome);
    t.registros.criar(promotor, 'participantes_voucher', novo(f3, { telefone: '922222222' })); // cabe de novo
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'participantes_voucher', String(p.id))).status >= 400);
    const nome = t.registros.atualizar(t.gestor1, 'participantes_voucher', String(p.id), { nome_completo: 'Outro Nome' });
    assert.equal(nome.nome_completo, 'João Silva');
  } finally { t.fechar(); }
});

test('regras puras: prova da foto de entrega e números dos cupões', () => {
  assert.deepEqual(provaDaFoto('camara_direta', 'u'), { origem: 'CAMARA_DIRETA', prova_entrega: true, prova_parcial: false });
  assert.deepEqual(provaDaFoto('CAMARA_SISTEMA', 'u'), { origem: 'CAMARA_SISTEMA', prova_entrega: true, prova_parcial: true });
  assert.equal(provaDaFoto('OFFLINE', 'u').prova_entrega, true);
  assert.equal(provaDaFoto('GALERIA', 'u').prova_entrega, false);
  assert.equal(provaDaFoto('SEM_FOTO', null).prova_entrega, false);
  assert.equal(provaDaFoto('CAMARA_DIRETA', '').prova_entrega, false); // sem ficheiro não há prova
  assert.equal(provaDaFoto('', null).origem, 'GALERIA');
  assert.deepEqual(erroNumerosCupoes({ entrada: '51201 51202', vouchers: 2, usadosNaAcao: [] }), { numeros: ['51201', '51202'] });
  assert.equal((erroNumerosCupoes({ entrada: '51201', vouchers: 2, usadosNaAcao: [] }) as { status: number }).status, 422);
  assert.equal((erroNumerosCupoes({ entrada: '51201 51201', vouchers: 2, usadosNaAcao: [] }) as { status: number }).status, 422);
  assert.equal((erroNumerosCupoes({ entrada: '51201 51202', vouchers: 2, usadosNaAcao: ['51202'] }) as { status: number }).status, 409);
});

test('trava: foto de entrega derivada pelo servidor e números dos cupões únicos na ação', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const promotor = { ...t.promotor1, colaborador_id: String(ana.id) };
    const f = (n: string) => t.registros.criar(promotor, 'faturas_troca', { acao_id: acao.id, numero_original: n, loja_nome: 'Kero', data_fatura: '2026-12-10' });
    const novo = (fat: { id: Valor }, extra: Record<string, Valor>) => ({ acao_id: acao.id, troca_id: fat.id, nome_completo: 'João Silva', telefone: '923456789',
      embalagens_lista: lista({ tipo: '350g', qtd: 1 }), request_id: `r-${Math.random()}`, ...extra }); // 350g: 2 vouchers
    const a = t.registros.criar(promotor, 'participantes_voucher', novo(f('1'), { origem_cupom: 'CAMARA_SISTEMA', foto_cupom_uri: 'uri://f1', prova_entrega: false, voucher_numero: '51201 51202' }));
    assert.equal(a.prova_entrega, true);
    assert.equal(a.prova_parcial, true);
    assert.equal(a.voucher_numero, '51201,51202');
    assert.ok(a.foto_cupom_em);
    const g = t.registros.criar(promotor, 'participantes_voucher', novo(f('2'), { origem_cupom: 'GALERIA', foto_cupom_uri: 'uri://f2', prova_entrega: true }));
    assert.equal(g.prova_entrega, false);
    const s = t.registros.criar(promotor, 'participantes_voucher', novo(f('3'), {}));
    assert.equal(s.origem_cupom, 'GALERIA');
    assert.equal(s.prova_entrega, false);
    assert.ok(erroDe(() => t.registros.criar(promotor, 'participantes_voucher', novo(f('4'), { voucher_numero: '51301' }))).detalhes?.erros?.voucher_numero); // 1 número para 2 vouchers
    assert.equal(erroDe(() => t.registros.criar(promotor, 'participantes_voucher', novo(f('5'), { voucher_numero: '51202 51203' }))).status, 409); // 51202 já usado
    t.registros.executarAcao(t.gestor1, 'faturas_troca', String(f('6').id), 'conferir');
    t.registros.atualizar(t.gestor1, 'participantes_voucher', String(a.id), { motivo_anulacao: 'engano de registo' });
    t.registros.executarAcao(t.gestor1, 'participantes_voucher', String(a.id), 'anular');
    t.registros.criar(promotor, 'participantes_voucher', novo(f('7'), { voucher_numero: '51202 51203' })); // anulada liberta os números
  } finally { t.fechar(); }
});

test('regras puras: correção da troca pela supervisão com histórico', () => {
  const b = { veEquipa: true, estado: 'VALIDA', vouchers: 2, motivo: 'número ilegível', numerosAtuais: '51201,51202', numerosNovos: '51203 51204', lojaAtual: 'Kero', lojaNova: null, usadosPorOutros: [] as string[], por: 'Sup', em: '2026-12-14T10:00:00Z' };
  const ok = aplicarCorrecaoTroca(b);
  assert.ok(!('erro' in ok) && ok.numeros === '51203,51204' && ok.historico.length === 1 && ok.historico[0]?.de === '51201,51202' && ok.historico[0]?.para === '51203,51204');
  assert.equal((aplicarCorrecaoTroca({ ...b, veEquipa: false }) as { status: number }).status, 403);
  assert.equal((aplicarCorrecaoTroca({ ...b, estado: 'ANULADA' }) as { status: number }).status, 409);
  assert.equal((aplicarCorrecaoTroca({ ...b, motivo: ' ' }) as { status: number }).status, 422);
  assert.equal((aplicarCorrecaoTroca({ ...b, numerosNovos: '51203' }) as { status: number }).status, 422);
  assert.equal((aplicarCorrecaoTroca({ ...b, usadosPorOutros: ['51204'] }) as { status: number }).status, 409);
  assert.equal((aplicarCorrecaoTroca({ ...b, numerosNovos: null }) as { status: number }).status, 422); // nada a mudar
  const loja = aplicarCorrecaoTroca({ ...b, numerosNovos: null, lojaNova: 'Shoprite' });
  assert.ok(!('erro' in loja) && loja.loja === 'Shoprite' && loja.numeros === '51201,51202' && loja.historico[0]?.campo === 'loja_nome');
});

test('trava: corrigir troca só pela supervisão, motivo obrigatório, histórico e sem repetir números', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const promotor = { ...t.promotor1, colaborador_id: String(ana.id) };
    const mk = (n: string, nums: string) => {
      const f = t.registros.criar(promotor, 'faturas_troca', { acao_id: acao.id, numero_original: n, loja_nome: 'Kero', data_fatura: '2026-12-10' });
      return t.registros.criar(promotor, 'participantes_voucher', { acao_id: acao.id, troca_id: f.id, nome_completo: 'João Silva', telefone: '9234567' + n, embalagens_lista: lista({ tipo: '350g', qtd: 1 }), voucher_numero: nums, request_id: `c-${n}` });
    };
    const a = mk('11', '51201 51202'); const b = mk('22', '51203 51204');
    const corrigir = (quem: typeof t.gestor1, id: Valor) => t.registros.executarAcao(quem, 'participantes_voucher', String(id), 'corrigir') as { voucher_numero?: string; loja_nome?: string; editado_supervisor?: boolean; correcoes_historico?: string };
    assert.ok(erroDe(() => t.registros.atualizar(promotor, 'participantes_voucher', String(a.id), { correcao_motivo: 'x' })).status >= 400); // promotor não escreve
    assert.equal(erroDe(() => corrigir(promotor, a.id)).status, 403);
    t.registros.atualizar(t.gestor1, 'participantes_voucher', String(a.id), { correcao_voucher_numero: '51299 51298' });
    assert.equal(erroDe(() => corrigir(t.gestor1, a.id)).status, 422); // sem motivo
    t.registros.atualizar(t.gestor1, 'participantes_voucher', String(a.id), { correcao_motivo: 'número ilegível', correcao_voucher_numero: '51203 51299' });
    assert.equal(erroDe(() => corrigir(t.gestor1, a.id)).status, 409); // 51203 é da outra troca
    t.registros.atualizar(t.gestor1, 'participantes_voucher', String(a.id), { correcao_voucher_numero: '51299 51298', correcao_loja_nome: 'Shoprite' });
    const r = corrigir(t.gestor1, a.id);
    assert.equal(r.voucher_numero, '51299,51298');
    assert.equal(r.loja_nome, 'Shoprite');
    assert.equal(r.editado_supervisor, true);
    assert.equal(JSON.parse(String(r.correcoes_historico)).length, 2);
    assert.equal(b.voucher_numero, '51203,51204');
    t.registros.atualizar(t.gestor1, 'participantes_voucher', String(a.id), { correcao_motivo: 'outra', correcao_loja_nome: 'Kero' });
    assert.equal(JSON.parse(String(corrigir(t.gestor1, a.id).correcoes_historico)).length, 3); // histórico só cresce
  } finally { t.fechar(); }
});

test('trava: números atribuídos automaticamente a partir do bloco da loja', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const promotor = { ...t.promotor1, colaborador_id: String(ana.id) };
    const f = (n: string, loja = 'Kero Kilamba') => t.registros.criar(promotor, 'faturas_troca', { acao_id: acao.id, numero_original: n, loja_nome: loja, data_fatura: '2026-12-10' });
    const novo = (fat: { id: Valor }, extra: Record<string, Valor> = {}) => ({ acao_id: acao.id, troca_id: fat.id, nome_completo: 'João Silva', telefone: '923456789',
      embalagens_lista: lista({ tipo: '350g', qtd: 1 }), request_id: `r-${Math.random()}`, numeros_automaticos: true, ...extra }); // 2 vouchers
    assert.equal(erroDe(() => t.registros.criar(promotor, 'participantes_voucher', novo(f('1')))).status, 422); // sem bloco
    t.registros.criar(t.gestor1, 'movimentos_cupao', { acao_id: acao.id, tipo: 'ENTREGA_PROMOTORA', promotora_id: ana.id, loja_nome: 'Kero Kilamba', quantidade: 5, serie_inicial: '50001', serie_final: '50005' });
    const a = t.registros.criar(promotor, 'participantes_voucher', novo(f('2')));
    assert.equal(a.voucher_numero, '50001,50002');
    assert.equal(a.voucher_numero_auto, '50001,50002');
    const b = t.registros.criar(promotor, 'participantes_voucher', novo(f('3')));
    assert.equal(b.voucher_numero, '50003,50004');
    assert.equal(erroDe(() => t.registros.criar(promotor, 'participantes_voucher', novo(f('4')))).status, 422); // só resta 1: esgotado
    assert.equal(erroDe(() => t.registros.criar(promotor, 'participantes_voucher', novo(f('5', 'Outra Loja')))).status, 422); // outra loja sem bloco
    t.registros.atualizar(t.gestor1, 'participantes_voucher', String(a.id), { motivo_anulacao: 'engano de registo' });
    t.registros.executarAcao(t.gestor1, 'participantes_voucher', String(a.id), 'anular');
    assert.equal(t.registros.criar(promotor, 'participantes_voucher', novo(f('6'))).voucher_numero, '50001,50002'); // anulada liberta os números
    const m = t.registros.criar(promotor, 'participantes_voucher', novo(f('7'), { voucher_numero: '50005 50099' })); // escritos à mão: valem, sem auto
    assert.equal(m.voucher_numero, '50005,50099');
    assert.ok(!m.voucher_numero_auto);
  } finally { t.fechar(); }
});
