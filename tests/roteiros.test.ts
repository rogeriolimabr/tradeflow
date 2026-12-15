// Roteiro (réplica de Roteiro.jsx do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { cumprimentoDoDia, diaDaSemanaDeData, diasFolgaColetiva, diasDeFolgasEmpresa, duplicarDia, ehFolgaDoColaborador, estadoDoDia, estadoDaLoja, gerarRoteirosDiarios, pedirRoteiro, progressoDoRoteiro, planearLoteSupervisor, equipaDoLote, arquivarRota, historicoDeRotas } from '../src/modulos/campo/roteiros.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function cenario() {
  const t = ambiente();
  const { registros: r, gestor1 } = t;
  const p = r.criar(gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
  const loja = r.criar(gestor1, 'lojas', { nome: 'Kero Talatona' });
  const sup = { id: 'u-s1', nome: 'Sup', papel: 'supervisor', ativo: true, empresa_id: t.emp1.id };
  return { ...t, r, p, loja, sup };
}

test('trava: estados do dia — folga vence; sem rota nunca tem percentagem', () => {
  assert.equal(estadoDoDia(true, 3), 'FOLGA');
  assert.equal(estadoDoDia(false, 0), 'SEM_ROTEIRO');
  assert.equal(estadoDoDia(false, 2), 'COM_ROTEIRO');
  assert.equal(estadoDaLoja(true), 'VISITADA');
  assert.equal(estadoDaLoja(false), 'NAO_VISITADA');
  assert.equal(cumprimentoDoDia(false, 0, 0).percentagem, null);
  assert.equal(cumprimentoDoDia(true, 2, 2).percentagem, null);
  assert.deepEqual(cumprimentoDoDia(false, 4, 1), { tipo: 'ROTA', previsto: 4, realizado: 1, percentagem: 25 });
  assert.equal(cumprimentoDoDia(false, 2, 5).percentagem, 100);
});

test('trava: colaborador inativo e loja inativa não entram no roteiro', () => {
  const t = cenario();
  try {
    const inativo = t.r.criar(t.gestor1, 'colaboradores', { nome: 'Rui', funcao: 'PROMOTOR', status: 'INATIVO' });
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'roteiros', { colaborador_id: inativo.id, loja_id: t.loja.id, dia_semana: 'SEG' })).detalhes?.erros?.colaborador_id);
    const gerente = t.r.criar(t.gestor1, 'colaboradores', { nome: 'Gil', funcao: 'GERENTE' });
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'roteiros', { colaborador_id: gerente.id, loja_id: t.loja.id, dia_semana: 'SEG' })).detalhes?.erros?.colaborador_id);
    const lojaInativa = t.r.criar(t.gestor1, 'lojas', { nome: 'Loja Parada', status: 'INATIVA' });
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'roteiros', { colaborador_id: t.p.id, loja_id: lojaInativa.id, dia_semana: 'SEG' })).detalhes?.erros?.loja_id);
    assert.ok(t.r.criar(t.gestor1, 'roteiros', { colaborador_id: t.p.id, loja_id: t.loja.id, dia_semana: 'SEG' }).id);
  } finally { t.fechar(); }
});

test('trava: a mesma loja não repete no mesmo dia do mesmo colaborador', () => {
  const t = cenario();
  try {
    t.r.criar(t.gestor1, 'roteiros', { colaborador_id: t.p.id, loja_id: t.loja.id, dia_semana: 'TER' });
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'roteiros', { colaborador_id: t.p.id, loja_id: t.loja.id, dia_semana: 'TER' })).status >= 400);
    assert.ok(t.r.criar(t.gestor1, 'roteiros', { colaborador_id: t.p.id, loja_id: t.loja.id, dia_semana: 'QUA' }).id);
  } finally { t.fechar(); }
});

test('trava: promotor e supervisor só consultam o roteiro; gestor monta', () => {
  const t = cenario();
  try {
    const dados = { colaborador_id: t.p.id, loja_id: t.loja.id, dia_semana: 'SEX' };
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'roteiros', dados)).status >= 400);
    assert.ok(erroDe(() => t.r.criar(t.sup, 'roteiros', dados)).status >= 400);
    const feito = t.r.criar(t.gestor1, 'roteiros', dados);
    assert.ok(erroDe(() => t.r.atualizar(t.sup, 'roteiros', feito.id, { ordem: 2 })).status >= 400);
  } finally { t.fechar(); }
});

test('trava: folga coletiva — configuração vence, depois dias da empresa, depois domingo; lixo é ignorado', () => {
  const cfg = JSON.stringify({ e1: { dias_semana: [0, '6', 9] } });
  assert.deepEqual(diasFolgaColetiva('e1', cfg, [3]), [0, 6]);
  assert.deepEqual(diasFolgaColetiva('e2', cfg, [3]), [3]);
  assert.deepEqual(diasFolgaColetiva('e2', cfg, []), [0]);
  assert.deepEqual(diasFolgaColetiva('e1', '{lixo', null), [0]);
  assert.deepEqual(diasFolgaColetiva('e1', '[1]', undefined), [0]);
});

test('trava: folga coletiva só vale para repositor, promotor e supervisor', () => {
  assert.equal(ehFolgaDoColaborador('PROMOTOR', 0, [0]), true);
  assert.equal(ehFolgaDoColaborador('SUPERVISOR', 1, [0]), false);
  assert.equal(ehFolgaDoColaborador('GERENTE', 0, [0]), false);
});

test('trava: duplicar dia mantém a ordem de origem e renumera de 1', () => {
  assert.deepEqual(duplicarDia([{ loja_id: 'b', ordem: 5 }, { loja_id: 'a', ordem: 2 }]), [{ loja_id: 'a', ordem: 1 }, { loja_id: 'b', ordem: 2 }]);
  assert.deepEqual(duplicarDia([]), []);
});

test('trava: gerar roteiro diário — um por colaborador, sem duplicar, sem folga, sem dia vazio', () => {
  assert.deepEqual(diaDaSemanaDeData('2026-12-08'), { codigo: 'TER', numero: 2 });
  assert.throws(() => diaDaSemanaDeData('08/12/2026'));
  const colabs = [
    { id: 'a', funcao: 'PROMOTOR', empresa_id: 'e1' },
    { id: 'b', funcao: 'REPOSITOR', empresa_id: 'e1' },
    { id: 'c', funcao: 'PROMOTOR', empresa_id: 'e2' },
    { id: 'd', funcao: 'PROMOTOR', empresa_id: 'e1' },
    { id: 'x', funcao: 'MOTORISTA', empresa_id: 'e1' },
  ];
  const linhas = [
    { colaborador_id: 'a', dia_semana: 'TER' as const, loja_id: 'l2', ordem: 2 },
    { colaborador_id: 'a', dia_semana: 'TER' as const, loja_id: 'l1', ordem: 1 },
    { colaborador_id: 'a', dia_semana: 'TER' as const, loja_id: 'l1', ordem: 3 },
    { colaborador_id: 'a', dia_semana: 'TER' as const, loja_id: 'l9', ordem: 4, ativo: false },
    { colaborador_id: 'a', dia_semana: 'QUA' as const, loja_id: 'l3', ordem: 1 },
    { colaborador_id: 'b', dia_semana: 'TER' as const, loja_id: 'l4', ordem: 1 },
    { colaborador_id: 'c', dia_semana: 'TER' as const, loja_id: 'l5', ordem: 1 },
    { colaborador_id: 'x', dia_semana: 'TER' as const, loja_id: 'l6', ordem: 1 },
  ];
  // terça é folga coletiva da empresa e1; e2 trabalha; d já tem roteiro hoje
  const r = gerarRoteirosDiarios('2026-12-08', colabs, linhas, { e1: [2] }, ['d']);
  assert.deepEqual(r.criar.map((x) => x.colaborador_id), ['c']);
  assert.deepEqual(r.criar[0]?.lojas_ids, ['l5']);
  assert.equal(r.criar[0]?.status, 'pendente');
  assert.equal(r.criar[0]?.lojas_visitadas, 0);
  assert.equal(r.ja_existiam, 1);
  assert.equal(r.folga, 2);
  // sem folga: ordem do dia, sem repetir loja, linha inativa ignorada, quem não tem lojas no dia fica de folga
  const s = gerarRoteirosDiarios('2026-12-08', colabs, linhas, {}, []);
  assert.deepEqual(s.criar.map((x) => x.colaborador_id), ['a', 'b', 'c']);
  assert.deepEqual(s.criar[0]?.lojas_ids, ['l1', 'l2']);
  assert.equal(s.criar[0]?.total_lojas, 2);
  assert.equal(s.folga, 1);
});

test('trava: progresso do roteiro — só lojas do roteiro com ficha concluída, cada uma uma vez', () => {
  const p = (a: string[], b: string[]) => progressoDoRoteiro(a, b);
  assert.deepEqual(p(['l1', 'l2'], []), { lojas_visitadas: 0, total_lojas: 2, status: 'pendente' });
  assert.deepEqual(p(['l1', 'l2'], ['L1 ', 'l1', 'l9']), { lojas_visitadas: 1, total_lojas: 2, status: 'em_andamento' });
  assert.deepEqual(p(['l1', 'l2'], ['l2', 'l1']), { lojas_visitadas: 2, total_lojas: 2, status: 'concluido' });
  assert.deepEqual(p([], ['l1']), { lojas_visitadas: 0, total_lojas: 0, status: 'pendente' });
});

test('trava: pedir roteiro — só campo, precisa de empresa, notifica coordenadores da empresa e admin/misto sem repetir', () => {
  const us = [
    { id: 'c1', funcao: 'coordenador', empresa_id: 'e1' },
    { id: 'c2', funcao: 'coordenador', empresa_id: 'e2' },
    { id: 'a1', funcao: 'admin' },
    { id: 'm1', funcao: 'misto' },
    { id: 'a1', funcao: 'admin' },
    { id: 's1', funcao: 'supervisor', empresa_id: 'e1' },
  ];
  const q = { funcao: 'supervisor', empresa_id: 'e1', nome: 'Ana', empresa_nome: 'Alfa' };
  const r = pedirRoteiro(q, us);
  assert.equal(r.ok && r.alvos.join(','), 'c1,a1,m1');
  assert.equal(r.ok && r.titulo, 'Pedido de roteiro — Ana');
  assert.deepEqual(pedirRoteiro({ ...q, funcao: 'cliente' }, us), { ok: false, status: 403, mensagem: 'Apenas utilizadores de campo podem pedir roteiro.' });
  assert.equal(pedirRoteiro({ ...q, empresa_id: '' }, us).ok, false);
  assert.deepEqual(pedirRoteiro(q, [{ id: 'c2', funcao: 'coordenador', empresa_id: 'e2' }]), { ok: false, status: 404, mensagem: 'Não foram encontrados coordenadores/admins para notificar.' });
});

test('lote por supervisor: equipa, domingo, criar só com lojas, atualizar mesmo vazio', () => {
  const cs = [
    { id: 's1', funcao: 'SUPERVISOR' }, { id: 'r1', funcao: 'REPOSITOR', supervisor_id: 's9' },
    { id: 'p1', funcao: 'PROMOTOR' }, { id: 'p2', funcao: 'PROMOTOR' }, { id: 's2', funcao: 'SUPERVISOR' }, { id: 'g1', funcao: 'GESTOR' },
  ];
  assert.deepEqual(equipaDoLote('s1', cs).map((c) => c.id), ['s1', 'r1', 'p1', 'p2']);
  assert.deepEqual(equipaDoLote('r1', cs), []);
  assert.equal(planearLoteSupervisor('s1', 'DOM', cs, {}, []).ok, false);
  assert.equal(planearLoteSupervisor('nao', 'SEG', cs, {}, []).ok, false);
  const r = planearLoteSupervisor('s1', 'SEG', cs, { r1: ['a', 'b', 'a'], p1: [], s1: ['c'] }, [{ id: 'x1', colaborador_id: 'p1', dia_semana: 'SEG' }, { id: 'x2', colaborador_id: 'p2', dia_semana: 'TER' }]);
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.deepEqual(r.operacoes.map((o) => `${o.tipo}:${o.colaborador_id}:${o.lojas_ids.length}`), ['criar:s1:1', 'criar:r1:2', 'atualizar:p1:0']);
  const nova = r.operacoes[1];
  assert.ok(nova && nova.tipo === 'criar' && nova.supervisor_id === 's9' && nova.status === 'PLANEADA' && nova.visitas_planeadas === 2);
});

test('arquivar rota: fica ARQUIVADA e inativa; arquivar de novo é recusado; histórico só com desativadas, mais recente primeiro', () => {
  const a = arquivarRota({ ativo: true, status: 'PLANEADA' });
  assert.deepEqual(a, { ok: true, alteracao: { ativo: false, status: 'ARQUIVADA' } });
  const b = arquivarRota({ ativo: false, status: 'ARQUIVADA' });
  assert.ok(!b.ok && b.status === 409);
  const h = historicoDeRotas([
    { id: '1', ativo: false, status: 'ARQUIVADA', criado_em: '2026-11-01' },
    { id: '2', ativo: true, status: 'PLANEADA', criado_em: '2026-12-01' },
    { id: '3', ativo: false, status: 'ARQUIVADA', criado_em: '2026-12-03' },
  ]);
  assert.deepEqual(h.map((r) => r.id), ['3', '1']);
});

test('histórico de rotas: devolve no máximo as 100 mais recentes', () => {
  const rotas = Array.from({ length: 120 }, (_, i) => ({ id: String(i), ativo: false, status: 'ARQUIVADA', criado_em: `2026-01-${String(1 + (i % 28)).padStart(2, '0')}T${String(i % 24).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}:00.${String(i).padStart(3, '0')}` }));
  const h = historicoDeRotas(rotas);
  assert.equal(h.length, 100);
  const ordenado = [...rotas].sort((a, b) => b.criado_em.localeCompare(a.criado_em)).slice(0, 100).map((r) => r.id);
  assert.deepEqual(h.map((r) => r.id), ordenado);
});

test('trava #211: folgas coletivas lidas de folgas_empresa — só ativas e não arquivadas; sem registos ⇒ domingo nos roteiros', () => {
  const folgas = [{ dia: 'SAB', ativo: true }, { dia: 'DOM', ativo: true }, { dia: 'QUA', ativo: false }, { dia: 'SEX', ativo: true, arquivado: true }, { dia: 'XYZ', ativo: true }];
  assert.deepEqual(diasDeFolgasEmpresa(folgas), [0, 6]);
  assert.deepEqual(diasDeFolgasEmpresa([]), []);
  assert.deepEqual(diasFolgaColetiva('e1', null, diasDeFolgasEmpresa([])), [0]);
  assert.deepEqual(diasFolgaColetiva('e1', null, diasDeFolgasEmpresa([{ dia: 'QUA', ativo: true }])), [3]);
});

test('trava #211: serviço campo.diasFolgaColetivaEmpresa lê folgas_empresa da própria empresa', () => {
  const t = cenario();
  try {
    assert.deepEqual(t.campo.diasFolgaColetivaEmpresa(t.promotor1).dias, [0]);
    t.r.criar(t.gestor1, 'folgas_empresa', { dia: 'SEG' });
    assert.deepEqual(t.campo.diasFolgaColetivaEmpresa(t.promotor1).dias, [1]);
  } finally { t.fechar(); }
});
