// Presença por ação (RegistroPresencaAcao / presencaAcao do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { erroPontoDoCheckin } from '../src/modulos/campo/pontos-acao.ts';
import { erroAnexarFotoCheckin, origemFotoCheckin, erroDecidirPresenca, erroForcarFecho, erroHoraCheckout, erroFecharDiaAnterior, erroMotivoSaida, erroReverterCheckout, estadoCheckout } from '../src/modulos/campo/presenca-acao.ts';
import { dentroJanela, diaDaSemanaISO, erroHorarioAcao, janelaDoDia } from '../src/modulos/campo/horario-dia.ts';
import { pendenciasAGravar, pendenciasDoRoteiro } from '../src/modulos/campo/itens-roteiro.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function cenario(alocar = true) {
  const t = ambiente();
  const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Natal Kero' });
  const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'PROMOTOR' });
  if (alocar) t.registros.criar(t.gestor1, 'alocacoes_acao', { acao_id: acao.id, pessoa_id: ana.id, pessoa_tipo: 'PROMOTORA' });
  const promotor = { ...t.promotor1, colaborador_id: String(ana.id) };
  return { t, acao, ana, promotor };
}

test('regras puras: motivo, hora, forçar e estado do check-out', () => {
  assert.ok(erroMotivoSaida('abc'));
  assert.equal(erroMotivoSaida('doente hoje'), null);
  assert.ok(erroHoraCheckout(null, '2026-12-08T10:00:00Z'));
  assert.ok(erroHoraCheckout('2026-12-08T10:00:00Z', '2026-12-08T09:00:00Z'));
  assert.equal(erroHoraCheckout('2026-12-08T08:00:00Z', '2026-12-08T09:00:00Z'), null);
  assert.ok(erroForcarFecho(false, 'x'));
  assert.ok(erroForcarFecho(true, '  '));
  assert.equal(erroForcarFecho(true, 'Fechado a pedido'), null);
  assert.equal(estadoCheckout({ forcar: true, comPendencias: true }), 'INCOMPLETO');
  assert.equal(estadoCheckout({ forcar: false, comPendencias: true }), 'SAIU_SEM_CONCLUIR');
  assert.equal(estadoCheckout({ forcar: false, comPendencias: false }), 'CONCLUIDO');
});

test('trava: check-in só com vínculo ativo; hora, estado e nomes do servidor; um por ação, pessoa e dia', () => {
  const sem = cenario(false);
  try { assert.ok(erroDe(() => sem.t.registros.criar(sem.promotor, 'presencas_acao', { acao_id: sem.acao.id })).detalhes?.erros?.colaborador_id); } finally { sem.t.fechar(); }
  const { t, acao, ana, promotor } = cenario();
  try {
    const p = t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id, status: 'CONCLUIDO', checkin_em: '2020-01-01T00:00:00Z', colaborador_nome: 'X', checkin_lat: -8.8, checkin_lng: 13.2 });
    assert.equal(p.status, 'CHECKIN');
    assert.equal(p.colaborador_nome, 'Ana');
    assert.equal(p.colaborador_id, ana.id);
    assert.equal(p.acao_nome, 'Natal Kero');
    assert.notEqual(p.checkin_em, '2020-01-01T00:00:00Z');
    assert.ok(erroDe(() => t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id })).status >= 400);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'presencas_acao', String(p.id))).status >= 400);
  } finally { t.fechar(); }
});

test('trava: check-out conclui uma só vez; sair mesmo assim fica com pendências; sair sem concluir exige motivo', () => {
  const { t, acao, promotor } = cenario();
  try {
    const p = t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id });
    assert.ok(erroDe(() => t.registros.executarAcao(promotor, 'presencas_acao', String(p.id), 'sair_sem_concluir')).status >= 400);
    t.registros.atualizar(promotor, 'presencas_acao', String(p.id), { motivo_saida: 'Loja fechada', status: 'CONCLUIDO' });
    assert.equal(t.registros.obter(promotor, 'presencas_acao', String(p.id)).status, 'CHECKIN');
    t.registros.executarAcao(promotor, 'presencas_acao', String(p.id), 'sair_com_pendencias');
    const f = t.registros.obter(promotor, 'presencas_acao', String(p.id));
    assert.equal(f.status, 'SAIU_SEM_CONCLUIR');
    assert.equal(f.checkout_com_pendencias, true);
    assert.ok(f.checkout_em);
    assert.ok(erroDe(() => t.registros.executarAcao(promotor, 'presencas_acao', String(p.id), 'checkout')).status >= 400);
    const q = cenario();
    try {
      const p2 = q.t.registros.criar(q.promotor, 'presencas_acao', { acao_id: q.acao.id });
      q.t.registros.executarAcao(q.promotor, 'presencas_acao', String(p2.id), 'checkout');
      assert.equal(q.t.registros.obter(q.promotor, 'presencas_acao', String(p2.id)).status, 'CONCLUIDO');
    } finally { q.t.fechar(); }
  } finally { t.fechar(); }
});

test('trava: só a supervisão força o fecho, com justificação; fica carimbado', () => {
  const { t, acao, promotor } = cenario();
  try {
    const p = t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id });
    t.registros.atualizar(promotor, 'presencas_acao', String(p.id), { justificativa_fecho: 'Eu fecho' });
    assert.ok(erroDe(() => t.registros.executarAcao(promotor, 'presencas_acao', String(p.id), 'forcar_fecho')).status >= 400);
    assert.ok(erroDe(() => t.registros.executarAcao(t.gestor1, 'presencas_acao', String(p.id), 'forcar_fecho')).status >= 400); // sem justificação
    t.registros.atualizar(t.gestor1, 'presencas_acao', String(p.id), { justificativa_fecho: 'Sem rede, fechado pela supervisão' });
    t.registros.executarAcao(t.gestor1, 'presencas_acao', String(p.id), 'forcar_fecho');
    const f = t.registros.obter(t.gestor1, 'presencas_acao', String(p.id));
    assert.equal(f.status, 'INCOMPLETO');
    assert.equal(f.forcado_por_nome, 'Gestor 1');
  } finally { t.fechar(); }
});

test('trava: aprovar a saída antecipada fecha a presença em causa', () => {
  const { t, acao, promotor } = cenario();
  try {
    const p = t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id });
    const a = t.registros.criar(promotor, 'autorizacoes_checkin', { acao_id: acao.id, data: '2026-12-08', tipo: 'SAIDA_ANTECIPADA', visita_id: String(p.id), motivo: 'Filho doente' });
    t.registros.executarAcao(t.gestor1, 'autorizacoes_checkin', String(a.id), 'aprovar');
    const f = t.registros.obter(t.gestor1, 'presencas_acao', String(p.id));
    assert.equal(f.status, 'SAIDA_ANTECIPADA');
    assert.equal(f.saida_antecipada, true);
    assert.equal(f.motivo_saida, 'Filho doente');
    assert.equal(f.autorizado_por_nome, 'Gestor 1');
  } finally { t.fechar(); }
});

test('regras puras: janela do dia, horário único, tolerância e validação do horário', () => {
  assert.equal(diaDaSemanaISO('2026-12-08'), 2);
  assert.equal(diaDaSemanaISO('2026-12-13'), 7);
  assert.equal(diaDaSemanaISO('2026-02-30'), null);
  const unico = { horario_inicio: '08:00', horario_fim: '17:00', checkin_inicio: '07:30', checkin_fim: '09:00' };
  assert.equal(janelaDoDia(unico, '2026-12-08').ativo, true);
  assert.equal(dentroJanela('09:10', '07:30', '09:00', 15), true);
  assert.equal(dentroJanela('09:30', '07:30', '09:00'), false);
  assert.equal(dentroJanela('23:00', '', ''), true);
  const tabela = JSON.stringify([{ dia: 2, ativo: true, checkin_inicio: '08:00', checkin_fim: '09:00' }]);
  assert.equal(janelaDoDia({ horarios_por_dia: tabela }, '2026-12-08').checkin_fim, '09:00');
  assert.equal(janelaDoDia({ horarios_por_dia: tabela }, '2026-12-09').ativo, false);
  assert.ok(erroHorarioAcao({ horario_inicio: '25:00' }));
  assert.ok(erroHorarioAcao({ horario_inicio: '18:00', horario_fim: '08:00' }));
  assert.ok(erroHorarioAcao({ checkin_inicio: '10:00', checkin_fim: '09:00' }));
  assert.equal(erroHorarioAcao(unico), null);
});

test('trava: check-in fora da janela só com autorização aprovada; ação que permite fora do horário passa', () => {
  const { t, acao, ana, promotor } = cenario();
  try {
    t.registros.atualizar(t.gestor1, 'acoes_campo', String(acao.id), { checkin_inicio: '00:00', checkin_fim: '00:01' });
    if (new Date(Date.now() + 3600000).toISOString().slice(11, 16) > '00:16') {
      assert.ok(erroDe(() => t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id })).detalhes?.erros?.acao_id);
      // a recusa já deixou um pedido pendente automático (e uma 2.ª tentativa não cria outro)
      const auto = t.registros.filtrar(t.gestor1, 'autorizacoes_checkin', { acao_id: String(acao.id) });
      assert.equal(auto.length, 1);
      assert.equal(auto[0]?.status, 'PENDENTE');
      erroDe(() => t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id }));
      assert.equal(t.registros.filtrar(t.gestor1, 'autorizacoes_checkin', { acao_id: String(acao.id) }).length, 1);
      const a = auto[0];
      assert.ok(a);
      assert.ok(erroDe(() => t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id })).status >= 400);
      t.registros.executarAcao(t.gestor1, 'autorizacoes_checkin', String(a.id), 'aprovar');
      assert.equal(t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id }).colaborador_id, ana.id);
    }
    const q = cenario();
    try {
      q.t.registros.atualizar(q.t.gestor1, 'acoes_campo', String(q.acao.id), { checkin_inicio: '00:00', checkin_fim: '00:01', permitir_fora_horario: true });
      assert.equal(q.t.registros.criar(q.promotor, 'presencas_acao', { acao_id: q.acao.id }).status, 'CHECKIN');
    } finally { q.t.fechar(); }
    const r = cenario();
    try {
      r.t.registros.atualizar(r.t.gestor1, 'acoes_campo', String(r.acao.id), { horarios_por_dia: JSON.stringify([{ dia: 9, ativo: true }]) });
      assert.ok(erroDe(() => r.t.registros.criar(r.promotor, 'presencas_acao', { acao_id: r.acao.id })).detalhes?.erros?.acao_id);
    } finally { r.t.fechar(); }
  } finally { t.fechar(); }
});

test('trava: só a supervisão reverte um check-out, com motivo, uma só vez; guarda o original e reabre a visita', () => {
  const { t, acao, promotor } = cenario();
  try {
    const p = t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id });
    assert.ok(erroDe(() => t.registros.executarAcao(t.gestor1, 'presencas_acao', String(p.id), 'reverter_checkout')).status >= 400); // sem check-out
    t.registros.executarAcao(promotor, 'presencas_acao', String(p.id), 'checkout');
    const fechada = t.registros.obter(promotor, 'presencas_acao', String(p.id));
    assert.equal(fechada.status, 'CONCLUIDO');
    t.registros.atualizar(promotor, 'presencas_acao', String(p.id), { motivo_reversao: 'Eu reverto' });
    assert.equal(erroDe(() => t.registros.executarAcao(promotor, 'presencas_acao', String(p.id), 'reverter_checkout')).status, 403);
    assert.equal(erroDe(() => t.registros.executarAcao(t.gestor1, 'presencas_acao', String(p.id), 'reverter_checkout')).status, 422); // sem motivo
    t.registros.atualizar(t.gestor1, 'presencas_acao', String(p.id), { motivo_reversao: 'Saiu por engano' });
    t.registros.executarAcao(t.gestor1, 'presencas_acao', String(p.id), 'reverter_checkout');
    const r = t.registros.obter(t.gestor1, 'presencas_acao', String(p.id));
    assert.equal(r.status, 'CHECKIN');
    assert.equal(r.checkout_em, null);
    assert.equal(r.checkout_revertido, true);
    assert.equal(r.checkout_revertido_por_nome, 'Gestor 1');
    assert.equal(r.checkout_revertido_motivo, 'Saiu por engano');
    assert.equal(r.checkout_original_em, fechada.checkout_em);
    assert.equal(r.checkout_original_status, 'CONCLUIDO');
    // a visita reaberta fecha de novo, mas não se reverte duas vezes
    t.registros.executarAcao(promotor, 'presencas_acao', String(p.id), 'checkout');
    t.registros.atualizar(t.gestor1, 'presencas_acao', String(p.id), { motivo_reversao: 'Outra vez por engano' });
    assert.ok(erroDe(() => t.registros.executarAcao(t.gestor1, 'presencas_acao', String(p.id), 'reverter_checkout')).status >= 400); // a ação já nem fica visível
  } finally { t.fechar(); }
});

test('regras puras: reverter check-out', () => {
  assert.equal(erroReverterCheckout({ veEquipa: false, checkoutEm: 'x', jaRevertido: false, motivo: 'engano' })?.status, 403);
  assert.equal(erroReverterCheckout({ veEquipa: true, checkoutEm: 'x', jaRevertido: false, motivo: 'abc' })?.status, 422);
  assert.equal(erroReverterCheckout({ veEquipa: true, checkoutEm: null, jaRevertido: false, motivo: 'engano' })?.status, 409);
  assert.equal(erroReverterCheckout({ veEquipa: true, checkoutEm: 'x', jaRevertido: true, motivo: 'engano' })?.status, 409);
  assert.equal(erroReverterCheckout({ veEquipa: true, checkoutEm: 'x', jaRevertido: false, motivo: 'engano' }), null);
});

test('regras puras: fechar visita de véspera', () => {
  assert.ok(erroFecharDiaAnterior({ estado: 'CONCLUIDO', dia: '2026-12-07', hoje: '2026-12-08' }));
  assert.ok(erroFecharDiaAnterior({ estado: 'CHECKIN', dia: '2026-12-08', hoje: '2026-12-08' }));
  assert.ok(erroFecharDiaAnterior({ estado: 'CHECKIN', dia: null, hoje: '2026-12-08' }));
  assert.equal(erroFecharDiaAnterior({ estado: 'CHECKIN', dia: '2026-12-07', hoje: '2026-12-08' }), null);
});

test('trava: a visita de hoje não se fecha como «dia anterior»; a de véspera fecha sem apagar o check-in e fica marcada', () => {
  const { t, acao, promotor } = cenario();
  try {
    const p = t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id });
    assert.ok(erroDe(() => t.registros.executarAcao(promotor, 'presencas_acao', String(p.id), 'fechar_dia_anterior')).status >= 400);
    // recua o dia da visita no armazenamento (simula a véspera)
    const linha = t.store.todos('presencas_acao').find((r) => r.id === p.id);
    assert.ok(linha);
    linha.data = '2020-01-01';
    t.registros.executarAcao(promotor, 'presencas_acao', String(p.id), 'fechar_dia_anterior');
    const f = t.registros.obter(promotor, 'presencas_acao', String(p.id));
    assert.equal(f.status, 'SAIU_SEM_CONCLUIR');
    assert.equal(f.fechado_no_dia_seguinte, true);
    assert.equal(f.motivo_saida, 'Fechado no dia seguinte');
    assert.equal(f.checkin_em, p.checkin_em);
    assert.ok(erroDe(() => t.registros.executarAcao(promotor, 'presencas_acao', String(p.id), 'fechar_dia_anterior')).status >= 400);
  } finally { t.fechar(); }
});

test('fechar a visita de véspera regista as pendências do roteiro (passos obrigatórios por concluir)', () => {
  const { t, acao, promotor } = cenario();
  try {
    t.registros.criar(t.gestor1, 'itens_roteiro_acao', { acao_id: acao.id, titulo: 'Montar expositor', obrigatorio: true });
    t.registros.criar(t.gestor1, 'itens_roteiro_acao', { acao_id: acao.id, titulo: 'Foto final', obrigatorio: true });
    t.registros.criar(t.gestor1, 'itens_roteiro_acao', { acao_id: acao.id, titulo: 'Opcional', obrigatorio: false });
    const p = t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id });
    const linha = t.store.todos('presencas_acao').find((r) => r.id === p.id);
    assert.ok(linha);
    linha.data = '2020-01-01';
    t.registros.executarAcao(promotor, 'presencas_acao', String(p.id), 'fechar_dia_anterior');
    const f = t.registros.obter(promotor, 'presencas_acao', String(p.id));
    assert.equal(f.status, 'SAIU_SEM_CONCLUIR');
    assert.equal(f.pendencias_checkout, 'Passos obrigatórios por concluir: Montar expositor; Foto final');
  } finally { t.fechar(); }
});

// A reversão só se faz uma vez por visita: cada cenário abre uma visita nova.
function cicloDePendencias(concluirItens: number, escrito?: string) {
  const { t, acao, ana, promotor } = cenario();
  try {
    const itens = [t.registros.criar(t.gestor1, 'itens_roteiro_acao', { acao_id: acao.id, titulo: 'Montar expositor', obrigatorio: true }),
      t.registros.criar(t.gestor1, 'itens_roteiro_acao', { acao_id: acao.id, titulo: 'Foto final', obrigatorio: true })];
    const p = t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id });
    const id = String(p.id);
    const fechar = () => {
      const l = t.store.todos('presencas_acao').find((r) => r.id === p.id); assert.ok(l); l.data = '2020-01-01';
      t.registros.executarAcao(promotor, 'presencas_acao', id, 'fechar_dia_anterior');
      return t.registros.obter(t.gestor1, 'presencas_acao', id).pendencias_checkout;
    };
    if (escrito !== undefined) t.registros.atualizar(promotor, 'presencas_acao', id, { pendencias_checkout: escrito });
    const primeiro = fechar();
    t.registros.atualizar(t.gestor1, 'presencas_acao', id, { motivo_reversao: 'Saiu por engano' });
    t.registros.executarAcao(t.gestor1, 'presencas_acao', id, 'reverter_checkout');
    itens.slice(0, concluirItens).forEach((it, n) => t.registros.criar(t.gestor1, 'execucoes_roteiro_campo', { acao_id: acao.id, colaborador_id: ana.id, roteiro_item_id: it.id, request_id: `r${n}`, concluido: true }));
    return { primeiro, segundo: fechar() };
  } finally { t.fechar(); }
}

test('fechar de novo depois de reverter refaz as pendências geradas (#460)', () => {
  const um = cicloDePendencias(1);
  assert.equal(um.primeiro, 'Passos obrigatórios por concluir: Montar expositor; Foto final');
  assert.equal(um.segundo, 'Passos obrigatórios por concluir: Foto final');
  const todos = cicloDePendencias(2);
  assert.equal(todos.segundo, null);
});

test('fechar de novo mantém o texto que a pessoa escreveu nas pendências (#460)', () => {
  const r = cicloDePendencias(1, 'Faltou material');
  assert.equal(r.primeiro, 'Faltou material');
  assert.equal(r.segundo, 'Faltou material');
});

test('regra pura: pendências a gravar (gerado refaz-se, escrito mantém-se)', () => {
  assert.deepEqual(pendenciasAGravar(null, '', []), { alterar: false, texto: null });
  assert.deepEqual(pendenciasAGravar(null, 'Passos obrigatórios por concluir: A', ['A']), { alterar: true, texto: 'Passos obrigatórios por concluir: A' });
  assert.deepEqual(pendenciasAGravar('Passos obrigatórios por concluir: A; B', 'Passos obrigatórios por concluir: B', ['A', 'B']), { alterar: true, texto: 'Passos obrigatórios por concluir: B' });
  assert.deepEqual(pendenciasAGravar('Passos obrigatórios por concluir: A', '', ['A']), { alterar: true, texto: null });
  assert.equal(pendenciasAGravar('Faltou material', 'Passos obrigatórios por concluir: A', ['A']).alterar, false);
  // acrescento da pessoa ao texto gerado (#464): mantém-se
  assert.equal(pendenciasAGravar('Passos obrigatórios por concluir: A. Faltou material', '', ['A']).alterar, false);
  assert.equal(pendenciasAGravar('Passos obrigatórios por concluir: A; Faltou material', '', ['A']).alterar, false);
  // título com «; » (#466): limpa-se; texto cortado nos 1000 caracteres: refaz-se
  assert.deepEqual(pendenciasAGravar('Passos obrigatórios por concluir: Montar; limpar', '', ['Montar; limpar']), { alterar: true, texto: null });
  const longos = Array.from({ length: 40 }, (_, i) => `Passo obrigatório número ${i} com título comprido`);
  const cortado = pendenciasDoRoteiro(longos.map((t, i) => ({ id: String(i), titulo: t })), new Set());
  assert.equal(cortado.length, 1000);
  assert.deepEqual(pendenciasAGravar(cortado, '', longos), { alterar: true, texto: null });
  assert.equal(pendenciasAGravar(`${cortado} Faltou material`, '', longos).alterar, false);
  // títulos iguais/ambíguos não explodem (#468)
  const iguais = Array.from({ length: 40 }, () => 'A');
  const inicio = Date.now();
  assert.equal(pendenciasAGravar(`Passos obrigatórios por concluir: ${iguais.join('; ')}. Faltou`, '', iguais).alterar, false);
  assert.deepEqual(pendenciasAGravar('Passos obrigatórios por concluir: A; A', '', ['A', 'A', 'A; A']), { alterar: true, texto: null });
  assert.ok(Date.now() - inicio < 1000);
});

test('regra pura: pendências do roteiro', () => {
  const obr = [{ id: 'a', titulo: 'A' }, { id: 'b', titulo: ' B ' }];
  assert.equal(pendenciasDoRoteiro(obr, new Set(['a'])), 'Passos obrigatórios por concluir: B');
  assert.equal(pendenciasDoRoteiro(obr, new Set(['a', 'b'])), '');
  assert.equal(pendenciasDoRoteiro([], new Set()), '');
});

test('regras puras: ponto no check-in', () => {
  const base = { acaoDaLigacao: 'a1', acaoDoCheckin: 'a1', estado: 'ATIVO', pessoaId: 'p1', hoje: '2026-12-14' };
  assert.equal(erroPontoDoCheckin(base), null);
  assert.ok(erroPontoDoCheckin({ ...base, acaoDoCheckin: 'a2' }));
  assert.ok(erroPontoDoCheckin({ ...base, estado: 'CONCLUIDO' }));
  assert.ok(erroPontoDoCheckin({ ...base, dataInicio: '2026-12-15' }));
  assert.ok(erroPontoDoCheckin({ ...base, dataFim: '2026-12-13' }));
  assert.ok(erroPontoDoCheckin({ ...base, promotoraId: 'p2' }));
  assert.equal(erroPontoDoCheckin({ ...base, promotoraId: 'p1' }), null);
});

test('trava: check-in num ponto da ação — nome do servidor, ponto de outra ação ou de outra promotora recusado', () => {
  const { t, acao, ana, promotor } = cenario();
  try {
    const ponto = t.registros.criar(t.gestor1, 'pontos_acao', { nome: 'Kero Viana', codigo: 'KV1' });
    const lig = t.registros.criar(t.gestor1, 'acao_pontos', { acao_id: acao.id, ponto_id: ponto.id });
    const outra = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'Outra' });
    const ligOutra = t.registros.criar(t.gestor1, 'acao_pontos', { acao_id: outra.id, ponto_id: ponto.id });
    assert.ok(erroDe(() => t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id, acao_ponto_id: ligOutra.id })).detalhes?.erros?.acao_ponto_id);
    const bia = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Bia', funcao: 'PROMOTOR' });
    const ligBia = t.registros.criar(t.gestor1, 'acao_pontos', { acao_id: acao.id, ponto_id: t.registros.criar(t.gestor1, 'pontos_acao', { nome: 'Outro', codigo: 'O1' }).id, promotora_id: bia.id });
    assert.ok(erroDe(() => t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id, acao_ponto_id: ligBia.id })).detalhes?.erros?.acao_ponto_id);
    const p = t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id, acao_ponto_id: lig.id, ponto: 'Falso' });
    assert.equal(p.ponto, 'Kero Viana');
    assert.equal(p.acao_ponto_id, lig.id);
    assert.equal(p.colaborador_id, ana.id);
  } finally { t.fechar(); }
});

test('regras puras: decidir a aprovação da presença', () => {
  assert.equal(estadoCheckout({ forcar: false, comPendencias: false, exigeAprovacao: true }), 'PENDENTE_APROVACAO');
  assert.equal(estadoCheckout({ forcar: false, comPendencias: true, exigeAprovacao: true }), 'SAIU_SEM_CONCLUIR');
  const b = { veEquipa: true, estado: 'PENDENTE_APROVACAO', decisao: 'APROVADO' as const, motivo: '', checkinEm: '2026-12-14T08:00:00Z', checkoutEm: '2026-12-14T09:00:00Z' };
  assert.equal(erroDecidirPresenca(b), null);
  assert.equal(erroDecidirPresenca({ ...b, veEquipa: false })?.status, 403);
  assert.equal(erroDecidirPresenca({ ...b, estado: 'APROVADO' })?.status, 409);
  assert.equal(erroDecidirPresenca({ ...b, decisao: 'CONTESTADO' })?.status, 422);
  assert.equal(erroDecidirPresenca({ ...b, decisao: 'CONTESTADO', motivo: 'Foto em falta' }), null);
  assert.equal(erroDecidirPresenca({ ...b, checkoutEm: '2026-12-14T07:00:00Z' })?.status, 409);
});

test('trava: ação que exige aprovação deixa o check-out pendente; só a supervisão aprova ou contesta, uma só vez', () => {
  const { t, acao, promotor } = cenario();
  try {
    t.registros.atualizar(t.gestor1, 'acoes_campo', String(acao.id), { exige_aprovacao_presenca: true });
    const p = t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id });
    t.registros.executarAcao(promotor, 'presencas_acao', String(p.id), 'checkout');
    assert.equal(t.registros.obter(promotor, 'presencas_acao', String(p.id)).status, 'PENDENTE_APROVACAO');
    assert.ok(erroDe(() => t.registros.executarAcao(promotor, 'presencas_acao', String(p.id), 'aprovar_presenca')).status >= 400);
    assert.ok(erroDe(() => t.registros.executarAcao(t.gestor1, 'presencas_acao', String(p.id), 'contestar_presenca')).status >= 400);
    t.registros.atualizar(t.gestor1, 'presencas_acao', String(p.id), { motivo_decisao: 'Sem foto' });
    t.registros.executarAcao(t.gestor1, 'presencas_acao', String(p.id), 'contestar_presenca');
    const c = t.registros.obter(t.gestor1, 'presencas_acao', String(p.id));
    assert.equal(c.status, 'CONTESTADO');
    assert.equal(c.motivo_contestacao, 'Sem foto');
    assert.ok(c.aprovado_por_nome);
    assert.ok(erroDe(() => t.registros.executarAcao(t.gestor1, 'presencas_acao', String(p.id), 'aprovar_presenca')).status >= 400);
  } finally { t.fechar(); }
});

test('trava (#222): ação arquivada, e por isso invisível à promotora, continua a exigir aprovação no check-out', () => {
  const { t, acao, promotor } = cenario();
  try {
    t.registros.atualizar(t.gestor1, 'acoes_campo', String(acao.id), { exige_aprovacao_presenca: true });
    const p = t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id });
    t.registros.arquivar(t.gestor1, 'acoes_campo', String(acao.id));
    try { t.registros.executarAcao(promotor, 'presencas_acao', String(p.id), 'checkout'); } catch { /* recusar também vale: nunca conclui sem aprovação */ }
    assert.notEqual(t.registros.obter(promotor, 'presencas_acao', String(p.id)).status, 'CONCLUIDO');
  } finally { t.fechar(); }
});

test('trava: aprovar a presença pendente', () => {
  const { t, acao, promotor } = cenario();
  try {
    t.registros.atualizar(t.gestor1, 'acoes_campo', String(acao.id), { exige_aprovacao_presenca: true });
    const p = t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id });
    t.registros.executarAcao(promotor, 'presencas_acao', String(p.id), 'checkout');
    t.registros.executarAcao(t.gestor1, 'presencas_acao', String(p.id), 'aprovar_presenca');
    assert.equal(t.registros.obter(t.gestor1, 'presencas_acao', String(p.id)).status, 'APROVADO');
  } finally { t.fechar(); }
});

test('regras puras: foto do check-in', () => {
  assert.equal(origemFotoCheckin({ temFoto: true, pendente: false, origemDita: 'OFFLINE', motivoSemFoto: null }), 'OFFLINE');
  assert.equal(origemFotoCheckin({ temFoto: true, pendente: false, origemDita: 'x', motivoSemFoto: null }), 'CAMARA_DIRETA');
  assert.equal(origemFotoCheckin({ temFoto: false, pendente: true, origemDita: null, motivoSemFoto: null }), 'OFFLINE');
  assert.equal(origemFotoCheckin({ temFoto: false, pendente: false, origemDita: null, motivoSemFoto: 'Câmara avariada' }), 'SEM_FOTO_FALHA');
  assert.equal(erroAnexarFotoCheckin({ pendente: false, foto: 'f' })?.status, 409);
  assert.equal(erroAnexarFotoCheckin({ pendente: true, foto: ' ' })?.status, 422);
  assert.equal(erroAnexarFotoCheckin({ pendente: true, foto: 'f.jpg' }), null);
});

test('trava: foto de check-in pendente anexa-se depois; sem foto o check-in não é bloqueado', () => {
  const { t, acao, promotor } = cenario();
  try {
    const p = t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id, foto_checkin_pendente: true, foto_checkin_em: '2020-01-01T00:00:00Z', foto_checkin_origem: 'CAMARA_DIRETA' });
    assert.equal(p.foto_checkin_pendente, true);
    assert.equal(p.foto_checkin_origem, 'OFFLINE');
    assert.notEqual(p.foto_checkin_em, '2020-01-01T00:00:00Z');
    assert.ok(erroDe(() => t.registros.executarAcao(promotor, 'presencas_acao', String(p.id), 'anexar_foto_checkin')).status >= 400);
    t.registros.atualizar(promotor, 'presencas_acao', String(p.id), { foto_checkin_uri: 'https://exemplo.ao/foto1.jpg' });
    t.registros.executarAcao(promotor, 'presencas_acao', String(p.id), 'anexar_foto_checkin');
    const f = t.registros.obter(promotor, 'presencas_acao', String(p.id));
    assert.equal(f.foto_checkin_pendente, false);
    assert.equal(f.foto_checkin_uri, 'https://exemplo.ao/foto1.jpg');
    t.registros.atualizar(promotor, 'presencas_acao', String(p.id), { foto_checkin_uri: 'https://exemplo.ao/outra.jpg' });
    assert.equal(t.registros.obter(promotor, 'presencas_acao', String(p.id)).foto_checkin_uri, 'https://exemplo.ao/foto1.jpg');
  } finally { t.fechar(); }
});

test('feedback do consumidor obrigatório: sem pesquisa do dia entra nas pendências da visita de véspera; com pesquisa não', () => {
  for (const comPesquisa of [false, true]) {
    const { t, acao, promotor } = cenario();
    try {
      t.registros.atualizar(t.gestor1, 'acoes_campo', String(acao.id), { pesquisa_consumidor_obrigatoria: true });
      t.registros.criar(t.gestor1, 'itens_roteiro_acao', { acao_id: acao.id, titulo: 'Montar expositor', obrigatorio: true });
      const p = t.registros.criar(promotor, 'presencas_acao', { acao_id: acao.id });
      if (comPesquisa) {
        const colab = String(t.store.todos('presencas_acao').find((r) => r.id === p.id)?.colaborador_id);
        t.store.inserir('pesquisas_consumidor', { empresa_id: p.empresa_id, criado_por: promotor.id, criado_em: '2020-01-01T10:00:00.000Z', atualizado_em: '2020-01-01T10:00:00.000Z', arquivado: 0, versao: 1, acao_id: acao.id, colaborador_id: colab, data: '2020-01-01' });
      }
      const linha = t.store.todos('presencas_acao').find((r) => r.id === p.id);
      assert.ok(linha);
      linha.data = '2020-01-01';
      t.registros.executarAcao(promotor, 'presencas_acao', String(p.id), 'fechar_dia_anterior');
      const f = t.registros.obter(promotor, 'presencas_acao', String(p.id));
      assert.equal(f.pendencias_checkout, comPesquisa ? 'Passos obrigatórios por concluir: Montar expositor' : 'Passos obrigatórios por concluir: Montar expositor; Feedback do consumidor');
    } finally { t.fechar(); }
  }
});
