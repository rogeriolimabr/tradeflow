// Razão de cupões (MovimentoCupao / cupoesCampo do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { dataDeLuanda } from '../src/modulos/campo/regras.js';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function cenario() {
  const t = ambiente();
  const loja = t.registros.criar(t.gestor1, 'lojas', { nome: 'Kero Kilamba' });
  const produto = t.registros.criar(t.gestor1, 'produtos', { nome: 'Óleo Fula 1L', ean: '5601234567894' });
  const periodo = { status: 'ativa', data_inicio: '2020-01-01', data_fim: '2099-12-31' };
  const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero', ...periodo, lojas_ids: JSON.stringify([loja.id]) });
  const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
  const promotor = { ...t.promotor1, colaborador_id: String(ana.id) };
  const entrega = (qtd = 100, ini = '50001', fim = '50100') => t.registros.criar(t.gestor1, 'movimentos_cupao', { acao_id: acao.id, tipo: 'ENTREGA_PROMOTORA', promotora_id: ana.id, loja_nome: 'Kero Kilamba', quantidade: qtd, serie_inicial: ini, serie_final: fim });
  const venda = (lojaId: string = String(loja.id)) => t.registros.criar(t.gestor1, 'vendas', { loja_id: lojaId, produto_id: produto.id, quantidade: 1, preco_unitario_kz: 100 });
  return { t, acao, ana, promotor, entrega, venda, periodo };
}

test('entrega: só a supervisão; número, efeito, saldo, autor e dia vêm do servidor', () => {
  const { t, acao, ana, promotor, entrega } = cenario();
  assert.ok(erroDe(() => t.registros.criar(promotor, 'movimentos_cupao', { acao_id: acao.id, tipo: 'ENTREGA_PROMOTORA', promotora_id: ana.id, loja_nome: 'K', quantidade: 5 })).detalhes?.erros?.tipo);
  const e = entrega(100);
  assert.equal(e.numero_registro, `CUP-${dataDeLuanda().slice(0, 4)}-0001`);
  assert.equal(e.saldo_delta, 100); assert.equal(e.saldo_apos, 100); assert.equal(e.promotora_nome, 'Ana'); assert.equal(e.autor_nome, 'Gestor 1'); assert.equal(e.entregue_por_nome, 'Gestor 1');
  assert.equal(String(entrega(10, '50101', '50110').numero_registro).endsWith('0002'), true);
  const forjado = t.registros.criar(t.gestor1, 'movimentos_cupao', { acao_id: acao.id, tipo: 'ENTREGA_PROMOTORA', promotora_id: ana.id, loja_nome: 'K', quantidade: 3, saldo_delta: 999, numero_registro: 'X', autor_nome: 'Outro' });
  assert.equal(forjado.saldo_delta, 3); assert.notEqual(forjado.numero_registro, 'X'); assert.equal(forjado.autor_nome, 'Gestor 1');
});

test('entrega: loja e quantidade > 0 obrigatórias; série inválida recusada', () => {
  const { t, acao, ana } = cenario();
  const base = { acao_id: acao.id, tipo: 'ENTREGA_PROMOTORA', promotora_id: ana.id };
  assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'movimentos_cupao', { ...base, quantidade: 5 })).detalhes?.erros?.loja_nome);
  assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'movimentos_cupao', { ...base, loja_nome: 'K', quantidade: 0 })).detalhes?.erros?.quantidade);
  assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'movimentos_cupao', { ...base, loja_nome: 'K', quantidade: 5, serie_inicial: '50100', serie_final: '50001' })).detalhes?.erros?.serie_final);
});

test('troca ao consumidor: exige venda da ação, número livre no bloco e saldo; abate e não repete', () => {
  const { t, acao, promotor, entrega, venda, periodo } = cenario();
  entrega(2, '50001', '50002');
  const v = venda();
  const troca = (n: string, vid: string | null = String(v.id)) => t.registros.criar(promotor, 'movimentos_cupao', { acao_id: acao.id, tipo: 'ENTREGA_CONSUMIDOR', loja_nome: 'Kero Kilamba', cupao_numero: n, venda_id: vid });
  assert.ok(erroDe(() => troca('50001', null)).detalhes?.erros?.venda_id);
  const lojaB = t.registros.criar(t.gestor1, 'lojas', { nome: 'Shoprite Belas' });
  t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Outra', ...periodo, lojas_ids: JSON.stringify([lojaB.id]) });
  const vOutra = venda(String(lojaB.id));
  assert.ok(erroDe(() => troca('50001', String(vOutra.id))).detalhes?.erros?.venda_id);
  assert.ok(erroDe(() => troca('90001')).detalhes?.erros?.cupao_numero); // fora de todos os blocos
  assert.ok(erroDe(() => troca('5000')).detalhes?.erros?.cupao_numero); // incompleto
  const ok = troca('50001');
  assert.equal(ok.saldo_delta, -1); assert.equal(ok.saldo_apos, 1);
  assert.match(String(erroDe(() => troca('50001')).detalhes?.erros?.cupao_numero), /já foi usado/);
  troca('50002');
  assert.match(String(erroDe(() => troca('50002')).detalhes?.erros?.cupao_numero), /usado|SALDO/);
});

test('troca: sem entrega à promotora não há bloco; a promotora só mexe nos seus movimentos', () => {
  const { t, acao, promotor, venda } = cenario();
  const v = venda();
  assert.ok(erroDe(() => t.registros.criar(promotor, 'movimentos_cupao', { acao_id: acao.id, tipo: 'ENTREGA_CONSUMIDOR', loja_nome: 'K', cupao_numero: '50001', venda_id: v.id })).detalhes?.erros?.cupao_numero);
  const outra = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Bia', funcao: 'PROMOTOR' });
  const r = t.registros.criar(promotor, 'movimentos_cupao', { acao_id: acao.id, tipo: 'DEVOLUCAO', promotora_id: outra.id, quantidade: 1, motivo: 'sobrou' });
  assert.equal(r.promotora_nome, 'Ana'); // ignora o id forjado
});

test('devolução: motivo e quantidade; sobe o saldo', () => {
  const { t, acao, promotor, entrega } = cenario();
  entrega(10);
  const base = { acao_id: acao.id, tipo: 'DEVOLUCAO', quantidade: 4 };
  assert.ok(erroDe(() => t.registros.criar(promotor, 'movimentos_cupao', base)).detalhes?.erros?.motivo);
  assert.ok(erroDe(() => t.registros.criar(promotor, 'movimentos_cupao', { ...base, quantidade: 0, motivo: 'x' })).detalhes?.erros?.quantidade);
  const d = t.registros.criar(promotor, 'movimentos_cupao', { ...base, motivo: 'sobraram' });
  assert.equal(d.saldo_delta, 4); assert.equal(d.saldo_apos, 14);
});

test('perda: motivo e saldo suficiente; baixa o saldo', () => {
  const { t, acao, promotor, entrega } = cenario();
  entrega(10);
  const base = { acao_id: acao.id, tipo: 'PERDA', quantidade: 3 };
  assert.ok(erroDe(() => t.registros.criar(promotor, 'movimentos_cupao', base)).detalhes?.erros?.motivo);
  assert.match(String(erroDe(() => t.registros.criar(promotor, 'movimentos_cupao', { ...base, quantidade: 11, motivo: 'molhados' })).detalhes?.erros?.quantidade), /SALDO_INSUFICIENTE/);
  const p = t.registros.criar(promotor, 'movimentos_cupao', { ...base, motivo: 'molhados' });
  assert.equal(p.saldo_delta, -3); assert.equal(p.saldo_apos, 7);
});

test('anulação: só supervisão, motivo, não anula anulação nem duas vezes; reverte o efeito sem apagar o original', () => {
  const { t, acao, promotor, entrega } = cenario();
  const e = entrega(10);
  const anular = (alvo: string, motivo = 'erro de digitação') => t.registros.criar(t.gestor1, 'movimentos_cupao', { acao_id: acao.id, tipo: 'ANULACAO', anula_movimento_id: alvo, motivo });
  assert.ok(erroDe(() => t.registros.criar(promotor, 'movimentos_cupao', { acao_id: acao.id, tipo: 'ANULACAO', anula_movimento_id: e.id, motivo: 'x' })).detalhes?.erros?.tipo);
  assert.ok(erroDe(() => anular(String(e.id), '')).detalhes?.erros?.motivo);
  assert.ok(erroDe(() => anular('nao-existe')).detalhes?.erros?.anula_movimento_id);
  const a = anular(String(e.id));
  assert.equal(a.saldo_delta, -10); assert.equal(a.saldo_apos, 0); assert.equal(a.anula_registro, e.numero_registro); assert.equal(a.autorizado_por_nome, 'Gestor 1');
  assert.ok(erroDe(() => anular(String(a.id))).detalhes?.erros?.anula_movimento_id); // anulação
  assert.ok(erroDe(() => anular(String(e.id))).detalhes?.erros?.anula_movimento_id); // já anulado
  assert.equal(t.registros.obter(t.gestor1, 'movimentos_cupao', String(e.id)).id, e.id); // o original continua
});

test('razão imutável: não se edita nem se arquiva; a promotora não regista transferência', () => {
  const { t, acao, ana, entrega } = cenario();
  const e = entrega(10);
  assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'movimentos_cupao', String(e.id), { quantidade: 99 })));
  assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'movimentos_cupao', String(e.id))));
  assert.ok(erroDe(() => t.registros.criar({ ...t.promotor1, colaborador_id: String(ana.id) }, 'movimentos_cupao', { acao_id: acao.id, tipo: 'TRANSFERENCIA', quantidade: 1 })).detalhes?.erros?.tipo);
});

test('o número de registo não repete entre ações da mesma empresa', () => {
  const { t, acao, ana, entrega, periodo } = cenario();
  const e1 = entrega(5);
  const outra = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Outra', ...periodo });
  const e2 = t.registros.criar(t.gestor1, 'movimentos_cupao', { acao_id: outra.id, tipo: 'ENTREGA_PROMOTORA', promotora_id: ana.id, loja_nome: 'K', quantidade: 5 });
  assert.notEqual(e1.numero_registro, e2.numero_registro);
  assert.equal(acao.id === outra.id, false);
});

test('ajuste de contagem: âncora do talão no bloco ativo, acima do último usado, sem mexer no saldo', () => {
  const { t, acao, ana, promotor, entrega, venda } = cenario();
  // tipo-unknown: campos livres de teste
  const ajuste = (extra: Record<string, unknown>, quem = t.gestor1) => t.registros.criar(quem, 'movimentos_cupao', { acao_id: acao.id, tipo: 'AJUSTE_CONTAGEM', promotora_id: ana.id, loja_nome: 'Kero Kilamba', ...extra });
  assert.ok(erroDe(() => ajuste({ talao_ultimo_usado: 50009 })).detalhes?.erros?.loja_nome); // sem bloco
  entrega(100);
  assert.ok(erroDe(() => ajuste({ talao_ultimo_usado: 49999 })).detalhes?.erros?.talao_ultimo_usado); // fora do bloco
  assert.ok(erroDe(() => ajuste({ talao_ultimo_usado: 50100 })).detalhes?.erros?.talao_ultimo_usado); // próximo 50101 fora
  const a = ajuste({ talao_ultimo_usado: 50009, saldo_delta: 77 });
  assert.equal(a.saldo_delta, 0); assert.equal(a.quantidade, 0); assert.equal(a.serie_inicial, '50001'); assert.equal(a.serie_final, '50100'); assert.equal(a.saldo_apos, 100);
  assert.ok(erroDe(() => ajuste({ talao_ultimo_usado: 50005 })).detalhes?.erros?.talao_ultimo_usado); // abaixo do último
  // a promotora também confirma o seu talão
  const b = ajuste({ talao_ultimo_usado: 50019 }, promotor);
  assert.equal(b.promotora_id, ana.id);
  // a troca passa a exigir número depois da âncora
  const v = venda();
  assert.ok(erroDe(() => t.registros.criar(promotor, 'movimentos_cupao', { acao_id: acao.id, tipo: 'ENTREGA_CONSUMIDOR', loja_nome: 'Kero Kilamba', venda_id: v.id, cupao_numero: '50010', quantidade: 1 })).detalhes?.erros?.cupao_numero);
  const ok = t.registros.criar(promotor, 'movimentos_cupao', { acao_id: acao.id, tipo: 'ENTREGA_CONSUMIDOR', loja_nome: 'Kero Kilamba', venda_id: v.id, cupao_numero: '50020', quantidade: 1 });
  assert.equal(ok.saldo_apos, 99);
});

test('transferência: só supervisão, origem≠destino, saldo; cria o par (−q na origem, +q no destino) com o mesmo id', () => {
  const { t, acao, ana, promotor, entrega } = cenario();
  const rui = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Rui', funcao: 'PROMOTOR' });
  entrega(10);
  // tipo-unknown: campos livres de teste
  const transf = (extra: Record<string, unknown>, quem = t.gestor1) => t.registros.criar(quem, 'movimentos_cupao', { acao_id: acao.id, tipo: 'TRANSFERENCIA', promotora_id: ana.id, destino_promotora_id: rui.id, loja_nome: 'Kero Kilamba', quantidade: 4, ...extra });
  assert.ok(erroDe(() => transf({}, promotor)).detalhes?.erros?.tipo);
  assert.ok(erroDe(() => transf({ destino_promotora_id: ana.id })).detalhes?.erros?.destino_promotora_id);
  assert.ok(erroDe(() => transf({ destino_promotora_id: null })).detalhes?.erros?.destino_promotora_id);
  assert.ok(erroDe(() => transf({ quantidade: 0 })).detalhes?.erros?.quantidade);
  assert.ok(erroDe(() => transf({ quantidade: 11 })).detalhes?.erros?.quantidade); // sem saldo
  const o = transf({ transferencia_par_id: 'x', saldo_delta: 99 });
  assert.equal(o.saldo_delta, -4); assert.equal(o.saldo_apos, 6); assert.equal(o.motivo, 'Transferência autorizada'); assert.equal(o.autorizado_por_nome, 'Gestor 1');
  // tipo-unknown: resposta genérica da listagem
  const lista = (t.registros.listar(t.gestor1, 'movimentos_cupao', {}) as unknown as { itens: Record<string, unknown>[] }).itens;
  const par = lista.find((r) => r.transferencia_id === o.transferencia_id && r.id !== o.id);
  assert.ok(par); assert.equal(par.promotora_id, rui.id); assert.equal(par.saldo_delta, 4); assert.equal(par.saldo_apos, 4); assert.equal(par.transferencia_id, o.transferencia_id); assert.equal(par.transferencia_par_id, o.id);
  // simulação não grava o par; anular uma metade é recusado
  const antes = lista.length;
  t.registros.criar(t.gestor1, 'movimentos_cupao', { acao_id: acao.id, tipo: 'TRANSFERENCIA', promotora_id: ana.id, destino_promotora_id: rui.id, loja_nome: 'Kero Kilamba', quantidade: 1 }, { simular: true });
  // tipo-unknown: resposta genérica da listagem
  assert.equal((t.registros.listar(t.gestor1, 'movimentos_cupao', {}) as unknown as { itens: unknown[] }).itens.length, antes);
  assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'movimentos_cupao', { acao_id: acao.id, tipo: 'ANULACAO', anula_movimento_id: o.id, motivo: 'engano' })).detalhes?.erros?.anula_movimento_id);
  // o saldo do destino já permite devolver/perder
  const perda = t.registros.criar(t.gestor1, 'movimentos_cupao', { acao_id: acao.id, tipo: 'PERDA', promotora_id: rui.id, loja_nome: 'Kero Kilamba', quantidade: 4, motivo: 'danificado' });
  assert.equal(perda.saldo_apos, 0);
});

test('entrega ao consumidor contra troca registada: cupões = vouchers da troca, loja da troca, uma entrega por troca, anular liberta', () => {
  const { t, acao, promotor, entrega } = cenario();
  entrega(20, '50001', '50020');
  const fatura = t.registros.criar(promotor, 'faturas_troca', { acao_id: acao.id, numero_original: '100', loja_nome: 'Kero Kilamba', data_fatura: '2026-12-10', valor_kz: 5000 });
  const troca = t.registros.criar(promotor, 'participantes_voucher', { acao_id: acao.id, troca_id: fatura.id, nome_completo: 'João Silva', telefone: '923 456 789',
    embalagens_lista: JSON.stringify([{ tipo: '350g', qtd: 2 }]), request_id: 'r-1' });
  const n = Number(troca.qtd_vouchers);
  assert.ok(n >= 1);
  const nums = (ini: number) => Array.from({ length: n }, (_, i) => String(ini + i)).join(' ');
  // tipo-unknown: campos livres do pedido de teste
  const entregar = (extra: Record<string, unknown>, quem = promotor) => t.registros.criar(quem, 'movimentos_cupao', { acao_id: acao.id, tipo: 'ENTREGA_CONSUMIDOR', ...extra } as never);
  assert.ok(erroDe(() => entregar({ troca_id: 'nao-existe', cupao_numero: nums(50001) })).detalhes?.erros?.troca_id); // troca inexistente
  assert.ok(erroDe(() => entregar({ troca_id: troca.id, cupao_numero: `${nums(50001)} 50009` })).detalhes?.erros?.cupao_numero); // quantidade diferente dos vouchers
  const outra = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Bia', funcao: 'PROMOTOR' });
  assert.match(String(erroDe(() => entregar({ troca_id: troca.id, cupao_numero: nums(50001) }, { ...t.promotor1, colaborador_id: String(outra.id) })).detalhes?.erros?.troca_id), /outra pessoa/);
  // troca com números já atribuídos: a entrega tem de usar os mesmos
  const fat2 = t.registros.criar(promotor, 'faturas_troca', { acao_id: acao.id, numero_original: '200', loja_nome: 'Kero Kilamba', data_fatura: '2026-12-10', valor_kz: 5000 });
  const comNumeros = t.registros.criar(promotor, 'participantes_voucher', { acao_id: acao.id, troca_id: fat2.id, nome_completo: 'Rui Dias', telefone: '924 111 222',
    embalagens_lista: JSON.stringify([{ tipo: '350g', qtd: 2 }]), request_id: 'r-2', voucher_numero: nums(50006) });
  assert.match(String(erroDe(() => entregar({ troca_id: comNumeros.id, cupao_numero: nums(50001) })).detalhes?.erros?.cupao_numero), /da troca/);
  // troca anulada
  const fat3 = t.registros.criar(promotor, 'faturas_troca', { acao_id: acao.id, numero_original: '300', loja_nome: 'Kero Kilamba', data_fatura: '2026-12-10', valor_kz: 5000 });
  const anulada = t.registros.criar(promotor, 'participantes_voucher', { acao_id: acao.id, troca_id: fat3.id, nome_completo: 'Eva Cruz', telefone: '925 333 444',
    embalagens_lista: JSON.stringify([{ tipo: '350g', qtd: 2 }]), request_id: 'r-3' });
  t.registros.atualizar(t.gestor1, 'participantes_voucher', String(anulada.id), { motivo_anulacao: 'duplicada' });
  t.registros.executarAcao(t.gestor1, 'participantes_voucher', String(anulada.id), 'anular');
  assert.match(String(erroDe(() => entregar({ troca_id: anulada.id, cupao_numero: nums(50001) })).detalhes?.erros?.troca_id), /anulada/);
  const ok = entregar({ troca_id: troca.id, cupao_numero: nums(50001), loja_nome: 'Outra Loja' });
  assert.equal(ok.saldo_delta, -n); assert.equal(ok.quantidade, n); assert.equal(ok.loja_nome, 'Kero Kilamba'); assert.equal(ok.venda_id, null);
  assert.match(String(erroDe(() => entregar({ troca_id: troca.id, cupao_numero: nums(50005) })).detalhes?.erros?.troca_id), /já tem/); // uma entrega por troca
  t.registros.criar(t.gestor1, 'movimentos_cupao', { acao_id: acao.id, tipo: 'ANULACAO', anula_movimento_id: ok.id, motivo: 'engano' });
  // números atribuídos a outra troca não se entregam a esta; a outra troca entrega os seus
  assert.match(String(erroDe(() => entregar({ troca_id: troca.id, cupao_numero: nums(50006) })).detalhes?.erros?.cupao_numero), /usado/);
  const de_novo = entregar({ troca_id: troca.id, cupao_numero: nums(50011) }); // os números do movimento anulado continuam queimados
  assert.equal(de_novo.saldo_delta, -n);
  const propria = entregar({ troca_id: comNumeros.id, cupao_numero: nums(50006) });
  assert.equal(propria.saldo_delta, -n);
});

test('issue 513: a venda não usa números de uma troca; anular a entrega da troca exige «corrigir» com números novos; troca de outra ação recusada', () => {
  const { t, acao, promotor, entrega, venda, periodo } = cenario();
  entrega(20, '50001', '50020');
  const mk = (n: string, nums: string, a = acao) => {
    const f = t.registros.criar(promotor, 'faturas_troca', { acao_id: a.id, numero_original: n, loja_nome: 'Kero Kilamba', data_fatura: '2026-12-10', valor_kz: 5000 });
    return t.registros.criar(promotor, 'participantes_voucher', { acao_id: a.id, troca_id: f.id, nome_completo: 'Rui Dias', telefone: `924111${n}`, embalagens_lista: JSON.stringify([{ tipo: '350g', qtd: 2 }]), request_id: `r-${n}`, voucher_numero: nums });
  };
  const b = mk('100', '50006 50007 50008 50009');
  const v = venda();
  // tipo-unknown: campos livres do pedido de teste
  const entregar = (extra: Record<string, unknown>) => t.registros.criar(promotor, 'movimentos_cupao', { acao_id: acao.id, tipo: 'ENTREGA_CONSUMIDOR', loja_nome: 'Kero Kilamba', ...extra } as never);
  assert.match(String(erroDe(() => entregar({ venda_id: v.id, cupao_numero: '50006', quantidade: 1 })).detalhes?.erros?.cupao_numero), /usado/); // atribuído à troca B
  assert.ok(entregar({ venda_id: v.id, cupao_numero: '50010', quantidade: 1 })); // livre: continua a poder
  // troca de outra ação
  const outraAcao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Outra', ...periodo });
  const deOutra = mk('200', '50013 50014 50015 50016', outraAcao);
  assert.match(String(erroDe(() => entregar({ troca_id: deOutra.id, cupao_numero: '50013 50014 50015 50016' })).detalhes?.erros?.troca_id), /nesta ação/);
  // entregar a troca B, anular, voltar a entregar: números queimados, mensagem manda corrigir
  const ok = entregar({ troca_id: b.id, cupao_numero: '50006 50007 50008 50009' });
  t.registros.criar(t.gestor1, 'movimentos_cupao', { acao_id: acao.id, tipo: 'ANULACAO', anula_movimento_id: ok.id, motivo: 'engano' });
  assert.match(String(erroDe(() => entregar({ troca_id: b.id, cupao_numero: '50006 50007 50008 50009' })).detalhes?.erros?.cupao_numero), /corrigir/);
  t.registros.atualizar(t.gestor1, 'participantes_voucher', String(b.id), { correcao_motivo: 'cupão queimado', correcao_voucher_numero: '50011 50012 50017 50018' });
  t.registros.executarAcao(t.gestor1, 'participantes_voucher', String(b.id), 'corrigir');
  assert.equal(entregar({ troca_id: b.id, cupao_numero: '50011 50012 50017 50018' }).saldo_delta, -4);
});

test('registo simples: um cupão do bloco, sem venda nem troca; recusa fora do bloco, repetido, vários e sem saldo', () => {
  const { t, acao, promotor, entrega } = cenario();
  entrega(2, '50001', '50002');
  // tipo-unknown: campos livres do pedido de teste
  const simples = (extra: Record<string, unknown>) => t.registros.criar(promotor, 'movimentos_cupao', { acao_id: acao.id, tipo: 'ENTREGA_CONSUMIDOR', registo_simples: true, loja_nome: 'Kero Kilamba', ...extra } as never);
  assert.ok(erroDe(() => t.registros.criar(promotor, 'movimentos_cupao', { acao_id: acao.id, tipo: 'ENTREGA_CONSUMIDOR', cupao_numero: '50001', loja_nome: 'Kero Kilamba' })).detalhes?.erros?.venda_id); // sem a marca continua a exigir venda
  assert.match(String(erroDe(() => simples({ cupao_numero: '59999' })).detalhes?.erros?.cupao_numero), /CUPAO_FORA_DO_BLOCO/);
  assert.ok(erroDe(() => simples({ cupao_numero: '50001 50002' })).detalhes?.erros?.cupao_numero);
  assert.ok(erroDe(() => simples({ cupao_numero: '50001', venda_id: 'x' })).detalhes?.erros?.venda_id);
  const ok = simples({ cupao_numero: '50001' });
  assert.equal(ok.saldo_delta, -1); assert.equal(ok.saldo_apos, 1); assert.equal(ok.venda_id, null);
  assert.match(String(erroDe(() => simples({ cupao_numero: '50001' })).detalhes?.erros?.cupao_numero), /já foi usado/);
  simples({ cupao_numero: '50002' });
  assert.match(String(erroDe(() => simples({ cupao_numero: '50002' })).detalhes?.erros?.cupao_numero), /já foi usado|SALDO/);
});

test('registo simples: loja obrigatória, quantidade 2, número de troca e saldo do bloco', () => {
  const { t, acao, promotor, entrega } = cenario();
  entrega(1, '50001', '50010'); // intervalo de 10 números, mas só 1 cupão em saldo
  // tipo-unknown: campos livres do pedido de teste
  const simples = (extra: Record<string, unknown>) => t.registros.criar(promotor, 'movimentos_cupao', { acao_id: acao.id, tipo: 'ENTREGA_CONSUMIDOR', registo_simples: true, loja_nome: 'Kero Kilamba', ...extra } as never);
  assert.ok(erroDe(() => simples({ cupao_numero: '50001', loja_nome: '' })).detalhes?.erros?.loja_nome);
  assert.ok(erroDe(() => simples({ cupao_numero: '50001 50002', quantidade: 2 })).detalhes?.erros?.cupao_numero);
  const fatura = t.registros.criar(promotor, 'faturas_troca', { acao_id: acao.id, numero_original: '100', loja_nome: 'Kero Kilamba', data_fatura: '2026-12-10', valor_kz: 5000 });
  const troca = t.registros.criar(promotor, 'participantes_voucher', { acao_id: acao.id, troca_id: fatura.id, nome_completo: 'João Silva', telefone: '923 456 789',
    embalagens_lista: JSON.stringify([{ tipo: '350g', qtd: 2 }]), request_id: 'r-1', voucher_numero: '50002 50003 50004 50005' });
  assert.equal(troca.qtd_vouchers, 4);
  assert.match(String(erroDe(() => simples({ cupao_numero: '50002' })).detalhes?.erros?.cupao_numero), /já foi usado/); // atribuído a uma troca
  simples({ cupao_numero: '50001' });
  assert.match(String(erroDe(() => simples({ cupao_numero: '50007' })).detalhes?.erros?.cupao_numero), /SALDO_INSUFICIENTE/);
});

test('T43: corrigir os números de uma troca VALIDA anula a entrega antiga e lança outra com os números novos (saldo certo, nada se apaga)', () => {
  const { t, acao, promotor, entrega } = cenario();
  entrega(20, '50001', '50020');
  const fatura = t.registros.criar(promotor, 'faturas_troca', { acao_id: acao.id, numero_original: '100', loja_nome: 'Kero Kilamba', data_fatura: '2026-12-10', valor_kz: 5000 });
  t.registros.executarAcao(t.gestor1, 'faturas_troca', String(fatura.id), 'conferir');
  const troca = t.registros.criar(promotor, 'participantes_voucher', { acao_id: acao.id, troca_id: fatura.id, nome_completo: 'João Silva', telefone: '923 456 789',
    embalagens_lista: JSON.stringify([{ tipo: '350g', qtd: 2 }]), request_id: 'r-1' });
  assert.equal(troca.estado_troca, 'VALIDA');
  const n = Number(troca.qtd_vouchers);
  const nums = (ini: number) => Array.from({ length: n }, (_, i) => String(ini + i)).join(' ');
  t.registros.criar(promotor, 'movimentos_cupao', { acao_id: acao.id, tipo: 'ENTREGA_CONSUMIDOR', troca_id: troca.id, cupao_numero: nums(50001) });

  t.registros.atualizar(t.gestor1, 'participantes_voucher', String(troca.id), { correcao_motivo: 'número ilegível', correcao_voucher_numero: nums(50011).split(' ').join(',') });
  t.registros.executarAcao(t.gestor1, 'participantes_voucher', String(troca.id), 'corrigir');
  // tipo-unknown: resposta genérica da listagem
  const lista = (t.registros.listar(t.gestor1, 'movimentos_cupao', {}) as unknown as { itens: Record<string, unknown>[] }).itens;
  const entregas = lista.filter((m) => m.tipo === 'ENTREGA_CONSUMIDOR');
  assert.equal(entregas.length, 2); // a antiga fica no razão
  assert.equal(lista.filter((m) => m.tipo === 'ANULACAO').length, 1);
  const nova = entregas.find((m) => String(m.cupao_numero).startsWith('50011'));
  assert.ok(nova); assert.equal(nova.troca_id, troca.id);
  assert.equal(nova.saldo_apos, 20 - n); // saldo: só uma entrega conta
  // correção parcial: mantém um número e troca os outros (os que ficam não estão «usados» pela entrega anulada da mesma troca)
  const parcial = [String(50011), ...Array.from({ length: n - 1 }, (_, i) => String(50015 + i))].join(',');
  t.registros.atualizar(t.gestor1, 'participantes_voucher', String(troca.id), { correcao_motivo: 'engano', correcao_voucher_numero: parcial });
  t.registros.executarAcao(t.gestor1, 'participantes_voucher', String(troca.id), 'corrigir');
  // tipo-unknown: resposta genérica da listagem
  const lista2 = (t.registros.listar(t.gestor1, 'movimentos_cupao', {}) as unknown as { itens: Record<string, unknown>[] }).itens;
  assert.equal(lista2.filter((m) => m.tipo === 'ENTREGA_CONSUMIDOR').length, 3); assert.equal(lista2.filter((m) => m.tipo === 'ANULACAO').length, 2);
  // com o talão ancorado acima dos números entregues, os que ficam continuam aceites; os de outra troca não
  t.registros.criar(t.gestor1, 'movimentos_cupao', { acao_id: acao.id, tipo: 'AJUSTE_CONTAGEM', promotora_id: troca.colaborador_id, loja_nome: 'Kero Kilamba', talao_ultimo_usado: 50017 });
  const ancorada = [...parcial.split(',').slice(0, n - 1), '50018'].join(',');
  t.registros.atualizar(t.gestor1, 'participantes_voucher', String(troca.id), { correcao_motivo: 'outra', correcao_voucher_numero: ancorada });
  t.registros.executarAcao(t.gestor1, 'participantes_voucher', String(troca.id), 'corrigir');
  assert.equal(lista2.find((m) => m.tipo === 'ENTREGA_CONSUMIDOR' && String(m.cupao_numero).startsWith('50011') && String(m.cupao_numero) !== nova.cupao_numero)?.saldo_apos, 20 - n);
  // issue #524: na correção, um número novo abaixo da âncora que ninguém usa é aceite (só conta quem já o usa)
  const abaixo = [...ancorada.split(',').slice(0, n - 1), '50009'].join(',');
  t.registros.atualizar(t.gestor1, 'participantes_voucher', String(troca.id), { correcao_motivo: 'número mal escrito', correcao_voucher_numero: abaixo });
  t.registros.executarAcao(t.gestor1, 'participantes_voucher', String(troca.id), 'corrigir');
  // tipo-unknown: resposta genérica da listagem
  const lista3 = (t.registros.listar(t.gestor1, 'movimentos_cupao', {}) as unknown as { itens: Record<string, unknown>[] }).itens;
  assert.ok(lista3.some((m) => m.tipo === 'ENTREGA_CONSUMIDOR' && String(m.cupao_numero).split(' ').includes('50009')));
});

test('T43: aprovar um pedido de correção de uma troca com entrega lançada anula a entrega antiga e lança outra com o número novo', () => {
  const { t, acao, ana, promotor, entrega } = cenario();
  entrega(100, '50001', '50100');
  const fatura = t.registros.criar(promotor, 'faturas_troca', { acao_id: acao.id, numero_original: '100', loja_nome: 'Kero Kilamba', data_fatura: '2026-12-10', valor_kz: 5000 });
  t.registros.executarAcao(t.gestor1, 'faturas_troca', String(fatura.id), 'conferir');
  const troca = t.registros.criar(promotor, 'participantes_voucher', { acao_id: acao.id, troca_id: fatura.id, nome_completo: 'João Silva', telefone: '923 456 789',
    embalagens_lista: JSON.stringify([{ tipo: '350g', qtd: 2 }]), request_id: 'r-1' });
  const n = Number(troca.qtd_vouchers);
  const nums = Array.from({ length: n }, (_, i) => String(50001 + i));
  t.registros.atualizar(t.gestor1, 'participantes_voucher', String(troca.id), { correcao_motivo: 'números do talão', correcao_voucher_numero: nums.join(',') });
  t.registros.executarAcao(t.gestor1, 'participantes_voucher', String(troca.id), 'corrigir'); // sem entrega ainda: só grava os números
  t.registros.criar(promotor, 'movimentos_cupao', { acao_id: acao.id, tipo: 'ENTREGA_CONSUMIDOR', troca_id: troca.id, cupao_numero: nums.join(' ') });
  t.registros.criar(t.gestor1, 'alocacoes_acao', { acao_id: acao.id, pessoa_id: ana.id, pessoa_tipo: 'PROMOTORA', ponto_principal: 'Kero Kilamba' });
  const pedido = t.registros.criar(promotor, 'pedidos_correcao_cupao', { acao_id: acao.id, colaborador_id: ana.id, participante_id: troca.id, loja_nome: 'Kero Kilamba',
    numero_anterior: nums[0], numero_novo: '50077', motivo: 'NUMERO_ILEGIVEL' });
  t.registros.executarAcao(t.gestor1, 'pedidos_correcao_cupao', String(pedido.id), 'aprovar');
  // tipo-unknown: resposta genérica da listagem
  const lista = (t.registros.listar(t.gestor1, 'movimentos_cupao', {}) as unknown as { itens: Record<string, unknown>[] }).itens;
  const entregas = lista.filter((m) => m.tipo === 'ENTREGA_CONSUMIDOR');
  assert.equal(entregas.length, 2); // a antiga fica no razão
  assert.equal(lista.filter((m) => m.tipo === 'ANULACAO').length, 1);
  const nova = entregas.find((m) => String(m.cupao_numero).includes('50077'));
  assert.ok(nova); assert.equal(nova.troca_id, troca.id);
  assert.equal(nova.saldo_apos, 100 - n); // só uma entrega conta
  assert.equal(t.registros.obterNoEscopo(t.gestor1, 'participantes_voucher', String(troca.id)).voucher_numero, ['50077', ...nums.slice(1)].join(','));
  t.fechar();
});
