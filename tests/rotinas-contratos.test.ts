// Rotinas de contratos e cobrança (T39a): uma verificação por regra do Base44.
import test from 'node:test';
import assert from 'node:assert/strict';
import { diasRestantes, hojeEmLuanda, rotinaPrePagosExpiracao, rotinaAlertaFimContrato, eCobravel, pendenciasDoColaborador, rotinaCobrancaDiaria } from '../src/modulos/organizacao/rotinas.ts';

const HOJE = '2026-12-08';

test('dias restantes por dia de calendário; hoje de Luanda é UTC+1', () => {
  assert.equal(diasRestantes('2026-12-11', HOJE), 3);
  assert.equal(diasRestantes('2026-12-08', HOJE), 0);
  assert.equal(diasRestantes('2026-12-07', HOJE), -1);
  assert.equal(hojeEmLuanda(new Date('2026-12-07T23:30:00Z')), '2026-12-08');
});

test('pré-pago: só ativos com fim; fim hoje ou passado expira; faltam 3 dias avisa; só atualiza dias se mudaram', () => {
  const r = rotinaPrePagosExpiracao([
    { id: 'a', status: 'ativo', data_fim: '2026-12-08', dias_restantes: 1 },
    { id: 'b', status: 'ativo', data_fim: '2026-12-01' },
    { id: 'c', status: 'ativo', data_fim: '2026-12-11', dias_restantes: 4 },
    { id: 'd', status: 'ativo', data_fim: '2026-12-20', dias_restantes: 12 },
    { id: 'e', status: 'ativo', data_fim: '2026-12-20', dias_restantes: 9 },
    { id: 'f', status: 'expirado', data_fim: '2026-12-01' },
    { id: 'g', status: 'ativo' },
  ], HOJE);
  assert.deepEqual(r.map((x) => [x.id, x.acao, x.avisar]), [['a', 'expirar', false], ['b', 'expirar', false], ['c', 'atualizar', true], ['e', 'atualizar', false]]);
  assert.deepEqual(r[0]?.novo, { status: 'expirado', dias_restantes: 0 });
  assert.deepEqual(r[2]?.novo, { dias_restantes: 3 });
});

test('fim de contrato: só ATIVO, de 0 a 30 dias inclusive', () => {
  const base = { cliente_nome: 'Cliente', numero: 'CTR-000001', valor_mensal: 500000 };
  const r = rotinaAlertaFimContrato([
    { id: '1', status: 'ATIVO', data_fim: '2026-12-08', ...base },
    { id: '2', status: 'ATIVO', data_fim: '2027-01-07', gratis_dias: 15, ...base },
    { id: '3', status: 'ATIVO', data_fim: '2027-01-08', ...base },
    { id: '4', status: 'ATIVO', data_fim: '2026-12-07', ...base },
    { id: '5', status: 'ENCERRADO', data_fim: '2026-12-20', ...base },
    { id: '6', status: 'ATIVO', ...base },
  ], HOJE);
  assert.deepEqual(r.map((a) => [a.contrato_id, a.dias_restantes]), [['1', 0], ['2', 30]]);
  assert.equal(r[1]?.gratis_dias, 15);
});

test('cobrança: só funções operacionais e quem não está bloqueado, inativo ou suspenso', () => {
  assert.equal(eCobravel({ id: 'u', funcao: 'Promotor' }), true);
  assert.equal(eCobravel({ id: 'u', funcao: 'coordenador', estado: 'ativo' }), true);
  assert.equal(eCobravel({ id: 'u', funcao: 'admin' }), false);
  assert.equal(eCobravel({ id: 'u', funcao: 'promotor', estado: 'Suspenso' }), false);
});

const vazio = { checks: [], ocorrencias: [], pesquisas: [], fotosExtra: [], presencas: [] };

test('cobrança: sem nada hoje = pesquisa, ponto extra e horário', () => {
  assert.deepEqual(pendenciasDoColaborador('u', vazio).map((p) => p.tipo), ['PESQUISA_CAMPO_PENDENTE', 'PONTO_EXTRA_FALTANTE', 'HORARIO_TRABALHO']);
});

test('cobrança: check-out pendente, ocorrências abertas (máx. 5) e só as do próprio', () => {
  const ocorrencias = Array.from({ length: 7 }, (_, i) => ({ id: `o${i}`, responsavel_id: 'u', estado: 'ABERTA', titulo: `T${i}` }));
  ocorrencias.push({ id: 'x', responsavel_id: 'outro', estado: 'ABERTA', titulo: 'x' }, { id: 'y', responsavel_id: 'u', estado: 'ENCERRADA', titulo: 'y' });
  const p = pendenciasDoColaborador('u', { ...vazio, ocorrencias, pesquisas: ['u'], fotosExtra: ['u'], checks: [{ id: 'c1', colaborador_id: 'u', loja: 'Loja A', hora_chegada: '08:00', score_visita: 80 }, { id: 'c2', colaborador_id: 'u', hora_chegada: '09:00', hora_saida: '10:00', score_visita: 80 }] });
  assert.deepEqual(p.map((x) => x.tipo), ['CHECKOUT_PENDENTE', ...Array(5).fill('OCORRENCIA_ABERTA')]);
  assert.equal(p[0]?.descricao, 'Check-out pendente em Loja A');
});

test('cobrança: baixa execução com 1 visita e com score médio abaixo de 50; presença evita o horário', () => {
  const um = pendenciasDoColaborador('u', { ...vazio, pesquisas: ['u'], fotosExtra: ['u'], checks: [{ id: 'c', colaborador_id: 'u', hora_chegada: 'a', hora_saida: 'b', score_visita: 40 }] });
  assert.deepEqual(um.map((x) => x.descricao), ['Apenas 1 visita(s) hoje — execução baixa', 'Score médio das visitas: 40/100 — abaixo do esperado']);
  const duas = pendenciasDoColaborador('u', { ...vazio, pesquisas: ['u'], fotosExtra: ['u'], presencas: ['u'], checks: [{ id: 'a', colaborador_id: 'u', hora_chegada: 'a', hora_saida: 'b', score_visita: 50 }, { id: 'b', colaborador_id: 'u', hora_chegada: 'a', hora_saida: 'b', score_visita: 50 }] });
  assert.deepEqual(duas, []);
});

test('cobrança diária: resumo com primeiro nome; sem pendências ou já cobrado fica de fora', () => {
  const dados = { ...vazio, pesquisas: ['sem'], fotosExtra: ['sem'], presencas: ['sem'] };
  const r = rotinaCobrancaDiaria([
    { id: 'a', funcao: 'promotor', nome: 'Maria Silva' },
    { id: 'sem', funcao: 'promotor', nome: 'Sem Pendência' },
    { id: 'b', funcao: 'promotor', nome: 'Ja Cobrado' },
    { id: 'c', funcao: 'admin', nome: 'Admin' },
  ], dados, ['b']);
  assert.equal(r.length, 1);
  assert.equal(r[0]?.total_pendencias, 3);
  assert.match(r[0]?.resumo ?? '', /^Olá Maria! Tenho 3 pendência\(s\)/);
});
