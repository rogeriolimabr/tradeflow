// Razão de cupões (MovimentoCupao / cupoesCampo do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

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
  assert.equal(e.numero_registro, `CUP-${new Date().getFullYear()}-0001`);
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

test('razão imutável: não se edita nem se arquiva; transferência ainda recusada', () => {
  const { t, acao, ana, entrega } = cenario();
  const e = entrega(10);
  assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'movimentos_cupao', String(e.id), { quantidade: 99 })));
  assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'movimentos_cupao', String(e.id))));
  for (const tipo of ['TRANSFERENCIA']) assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'movimentos_cupao', { acao_id: acao.id, tipo, promotora_id: ana.id, quantidade: 1 })).detalhes?.erros?.tipo);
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
