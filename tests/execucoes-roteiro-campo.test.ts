// Execução do roteiro da ação (ExecucaoRoteiroCampo do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('trava: passo único por pessoa, horas e nome do servidor, concluído só a supervisão corrige com motivo', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const item = (titulo: string) => String(t.registros.criar(t.gestor1, 'itens_roteiro_acao', { acao_id: acao.id, titulo, pontos: 3 }).id);
    const [i1, i2, i9] = [item('Montar expositor'), item('Fotografar'), item('Limpar')];
    const base = { acao_id: acao.id, colaborador_id: ana.id, roteiro_item_id: i1 };
    const e = t.registros.criar(t.gestor1, 'execucoes_roteiro_campo', { ...base, request_id: 'r1', resposta: 'ok', pessoa_nome: 'X', pontos_ganhos: 99, concluido_em: '2020-01-01T00:00:00Z' });
    assert.equal(e.pessoa_nome, 'Ana');
    assert.equal(e.roteiro_titulo, 'Montar expositor');
    assert.equal(e.pontos_ganhos, 0);
    assert.ok(e.iniciado_em);
    assert.ok(!e.concluido_em);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'execucoes_roteiro_campo', { ...base, request_id: 'r1' })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'execucoes_roteiro_campo', { ...base, request_id: 'r2' })).detalhes?.erros?.roteiro_item_id);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'execucoes_roteiro_campo', { ...base, roteiro_item_id: i2, request_id: 'r3', acao_id: 'nao-existe' })).detalhes?.erros?.acao_id);
    const c = t.registros.atualizar(t.gestor1, 'execucoes_roteiro_campo', String(e.id), { concluido: true });
    assert.ok(c.concluido_em);
    assert.equal(c.pontos_ganhos, 3);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'execucoes_roteiro_campo', String(e.id), { resposta: 'novo' })).detalhes?.erros?.motivo_correcao);
    const f = t.registros.atualizar(t.gestor1, 'execucoes_roteiro_campo', String(e.id), { resposta: 'novo', motivo_correcao: 'Erro de digitação' });
    assert.equal(f.corrigido, true);
    assert.ok(String(f.valor_anterior).includes('ok'));
    // a promotora não corrige o seu passo concluído
    const pr = { ...t.promotor1, colaborador_id: String(ana.id) };
    const meu = t.registros.criar(pr, 'execucoes_roteiro_campo', { acao_id: acao.id, roteiro_item_id: i9, request_id: 'r9', concluido: true });
    assert.equal(meu.colaborador_id, ana.id);
    assert.equal(meu.pontos_ganhos, 3);
    const e2 = erroDe(() => t.registros.atualizar(pr, 'execucoes_roteiro_campo', String(meu.id), { resposta: 'outra', motivo_correcao: 'Quero mudar' }));
    assert.equal(e2.status, 422);
    assert.ok(e2.detalhes?.erros?.motivo_correcao);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'execucoes_roteiro_campo', String(e.id))).status >= 400);
  } finally { t.fechar(); }
});

test('trava: ao concluir, o passo tem de existir na ação, cumprir a resposta, a dependência e a evidência; pontos do passo', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const outra = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Verão' });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    // tipo-unknown: dados de teste livres
    const novo = (d: Record<string, unknown>) => String(t.registros.criar(t.gestor1, 'itens_roteiro_acao', { acao_id: acao.id, ...d }).id);
    const a = novo({ titulo: 'Escolher', campo_tipo: 'OPCAO', opcoes: '["Sim","Não"]', obrigatorio: true, pontos: 4 });
    const b = novo({ titulo: 'Depois', depende_de_id: a, pontos: 2 });
    const f = novo({ titulo: 'Foto', evidencia_obrigatoria: true });
    const so = novo({ titulo: 'Só supervisão', publico: '["SUPERVISOR"]' });
    // tipo-unknown: dados de teste livres
    const cria = (n: number, d: Record<string, unknown>) => t.registros.criar(t.gestor1, 'execucoes_roteiro_campo', { acao_id: acao.id, colaborador_id: ana.id, request_id: `q${n}`, concluido: true, ...d });
    assert.ok(erroDe(() => cria(1, { roteiro_item_id: 'nao-existe' })).detalhes?.erros?.roteiro_item_id);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'execucoes_roteiro_campo', { acao_id: outra.id, colaborador_id: ana.id, request_id: 'qo', roteiro_item_id: a })).detalhes?.erros?.roteiro_item_id);
    assert.ok(erroDe(() => cria(2, { roteiro_item_id: so })).detalhes?.erros?.roteiro_item_id);
    assert.ok(erroDe(() => cria(3, { roteiro_item_id: a })).detalhes?.erros?.resposta);
    assert.ok(erroDe(() => cria(4, { roteiro_item_id: a, resposta_opcao: 'Talvez' })).detalhes?.erros?.resposta);
    assert.ok(erroDe(() => cria(5, { roteiro_item_id: b })).detalhes?.erros?.roteiro_item_id);
    assert.ok(erroDe(() => cria(6, { roteiro_item_id: f })).detalhes?.erros?.evidencia_foto_id);
    const pend = cria(7, { roteiro_item_id: f, evidencia_pendente: 'SEM_FOTO_DECLARADA' });
    assert.equal(pend.pontos_ganhos, 2); // item sem pontos: vale pontos_atividade da regra (padrão 2)
    const ok = cria(8, { roteiro_item_id: a, resposta_opcao: 'Sim' });
    assert.equal(ok.pontos_ganhos, 4);
    assert.equal(ok.resposta, 'Sim');
    assert.equal(cria(9, { roteiro_item_id: b }).pontos_ganhos, 2);
    // passo por concluir: concluir mais tarde também valida e pontua
    const rascunho = t.registros.criar(t.gestor1, 'execucoes_roteiro_campo', { acao_id: acao.id, colaborador_id: ana.id, request_id: 'q10', roteiro_item_id: novo({ titulo: 'Tarde', obrigatorio: true, campo_tipo: 'TEXTO', pontos: 6 }) });
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'execucoes_roteiro_campo', String(rascunho.id), { concluido: true })).detalhes?.erros?.resposta);
    const fim = t.registros.atualizar(t.gestor1, 'execucoes_roteiro_campo', String(rascunho.id), { concluido: true, resposta: 'feito' });
    assert.equal(fim.pontos_ganhos, 6);
  } finally { t.fechar(); }
});

test('trava: pontos no razão — atividade e bónus do roteiro completo, uma só vez por pessoa', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const i1 = String(t.registros.criar(t.gestor1, 'itens_roteiro_acao', { acao_id: acao.id, titulo: 'A', pontos: 3 }).id);
    const i2 = String(t.registros.criar(t.gestor1, 'itens_roteiro_acao', { acao_id: acao.id, titulo: 'B', pontos: 2 }).id);
    const eventos = () => t.registros.listar(t.gestor1, 'eventos_performance_campo', {}).itens.map((e) => ({ tipo: String(e.tipo), pontos: Number(e.pontos) }));
    const passo = (item: string, rid: string) => t.registros.criar(t.gestor1, 'execucoes_roteiro_campo', { acao_id: acao.id, colaborador_id: ana.id, roteiro_item_id: item, request_id: rid, concluido: true });
    passo(i1, 'p1');
    assert.deepEqual(eventos().map((e) => [e.tipo, e.pontos]), [['PASSO_ROTEIRO', 3]]);
    const e2 = passo(i2, 'p2');
    assert.deepEqual(eventos().map((e) => e.tipo).sort(), ['OPERACAO_ROTEIRO_COMPLETO', 'PASSO_ROTEIRO', 'PASSO_ROTEIRO']);
    assert.equal(eventos().find((e) => e.tipo === 'OPERACAO_ROTEIRO_COMPLETO')?.pontos, 10);
    t.registros.atualizar(t.gestor1, 'execucoes_roteiro_campo', String(e2.id), { resposta: 'x', motivo_correcao: 'Correção' });
    assert.equal(eventos().length, 3);
  } finally { t.fechar(); }
});

test('trava: a regra de pontuação da ação dá os pontos do passo sem pontos e o bónus do roteiro completo', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    t.registros.criar(t.gestor1, 'regras_pontuacao_campo', { nome: 'Natal', acao_id: acao.id, pontos_atividade: 7, bonus_dia_completo: 4 });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const i1 = String(t.registros.criar(t.gestor1, 'itens_roteiro_acao', { acao_id: acao.id, titulo: 'A' }).id);
    const eventos = () => t.registros.listar(t.gestor1, 'eventos_performance_campo', {}).itens.map((e) => [String(e.tipo), Number(e.pontos)]);
    t.registros.criar(t.gestor1, 'execucoes_roteiro_campo', { acao_id: acao.id, colaborador_id: ana.id, roteiro_item_id: i1, request_id: 'r1', concluido: true });
    assert.deepEqual(eventos().sort(), [['OPERACAO_ROTEIRO_COMPLETO', 4], ['PASSO_ROTEIRO', 7]]);
  } finally { t.fechar(); }
});

test('trava: bonus_dia_completo 0 na regra desliga o bónus do roteiro completo', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    t.registros.criar(t.gestor1, 'regras_pontuacao_campo', { nome: 'Sem bónus', acao_id: acao.id, bonus_dia_completo: 0 });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const i1 = String(t.registros.criar(t.gestor1, 'itens_roteiro_acao', { acao_id: acao.id, titulo: 'A', pontos: 3 }).id);
    t.registros.criar(t.gestor1, 'execucoes_roteiro_campo', { acao_id: acao.id, colaborador_id: ana.id, roteiro_item_id: i1, request_id: 'r1', concluido: true });
    const tipos = t.registros.listar(t.gestor1, 'eventos_performance_campo', {}).itens.map((e) => String(e.tipo));
    assert.deepEqual(tipos, ['PASSO_ROTEIRO']);
  } finally { t.fechar(); }
});

test('trava: a regra de pontuação de outra empresa não conta no roteiro (P6, D12)', () => {
  const t = ambiente();
  try {
    // regra geral da empresa 2 (sem ação) com valores muito diferentes: não pode mudar nada na empresa 1
    t.registros.criar(t.admin, 'regras_pontuacao_campo', { nome: 'Outra empresa', empresa_id: t.emp2.id, pontos_atividade: 50, bonus_dia_completo: 99 });
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const i1 = String(t.registros.criar(t.gestor1, 'itens_roteiro_acao', { acao_id: acao.id, titulo: 'A' }).id);
    const e = t.registros.criar(t.gestor1, 'execucoes_roteiro_campo', { acao_id: acao.id, colaborador_id: ana.id, roteiro_item_id: i1, request_id: 'oe1', concluido: true });
    assert.equal(e.pontos_ganhos, 2); // padrão (pontos_atividade 2), não os 50 da outra empresa
    const eventos = t.registros.listar(t.gestor1, 'eventos_performance_campo', {}).itens.map((x) => [String(x.tipo), Number(x.pontos)]);
    assert.deepEqual(eventos.sort(), [['OPERACAO_ROTEIRO_COMPLETO', 10], ['PASSO_ROTEIRO', 2]]); // bónus padrão 10, não 99
  } finally { t.fechar(); }
});

test('trava: ação com pontuação desligada não dá pontos nem bónus de roteiro', () => {
  const t = ambiente();
  try {
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Sem pontos', pontuacao_ativa: false });
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
    const item = t.registros.criar(t.gestor1, 'itens_roteiro_acao', { acao_id: acao.id, titulo: 'Montar', pontos: 5 });
    const e = t.registros.criar(t.gestor1, 'execucoes_roteiro_campo', { acao_id: acao.id, colaborador_id: ana.id, roteiro_item_id: item.id, request_id: 'sp1', concluido: true });
    assert.equal(e.pontos_ganhos, 0);
    assert.equal(t.store.todos('eventos_performance_campo').filter((x) => x.acao_id === acao.id).length, 0);
  } finally { t.fechar(); }
});
