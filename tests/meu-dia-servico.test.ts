// «O meu dia» e «dias anteriores» da supervisão ligados aos dados (meu_dia/dias_anteriores do Base44): só leitura, só a supervisão.
import test from 'node:test';
import assert from 'node:assert/strict';
import { criarMeuDiaSupervisor } from '../src/modulos/campo/servidor/meu-dia.ts';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
// tipo-unknown: o serviço do Campo é, em parte, JavaScript
type Entrada = unknown;
type Servico = { meuDiaSupervisor(u: Entrada, q?: Entrada): MeuDia; diasAnterioresSupervisor(u: Entrada): { dias: Entrada[] } };
type MeuDia = { data: string; sem_rota: boolean; rota: { loja: string; visitada: boolean; faturas_revisao: number }[]; atividades: { total: number; concluidas: number }; pendencias: string[] };

test('meu dia: rota = lojas do supervisor, pendências do dia e só a supervisão lê', () => {
  const t = ambiente();
  const servico = t.campo as unknown as Servico; // tipo-unknown: o serviço do Campo é JavaScript em parte
  try {
    const rui = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Rui', funcao: 'SUPERVISOR' });
    const sup = { id: 'u-s1', nome: 'Sup 1', papel: 'supervisor', ativo: true, empresa_id: t.emp1.id, colaborador_id: String(rui.id) };
    t.registros.criar(t.gestor1, 'lojas', { nome: 'Loja Minha', supervisor_id: rui.id });
    t.registros.criar(t.gestor1, 'lojas', { nome: 'Loja De Outro' });
    const d = servico.meuDiaSupervisor(sup, {});
    assert.deepEqual(d.rota.map((r) => r.loja), ['Loja Minha']);
    assert.equal(d.sem_rota, false);
    assert.deepEqual(d.pendencias, ['Sem check-in registado', '1 loja(s) por visitar']);
    t.registros.criar(sup, 'presencas_supervisor_campo', { checkin_loja: 'Loja Minha' });
    const d2 = servico.meuDiaSupervisor(sup, { data: '2999-01-01' }); // dia futuro volta a hoje
    assert.equal(d2.pendencias[0], 'Sem check-out');
    const ant = servico.diasAnterioresSupervisor(sup);
    assert.deepEqual(ant.dias, [], 'sem atividade nos 30 dias anteriores');
    assert.equal(erroDe(() => servico.meuDiaSupervisor(t.promotor1)).status, 403);
    // gestão vê todas as lojas ativas
    assert.equal(servico.meuDiaSupervisor(t.gestor1, {}).rota.length, 2);
    // atividade concluída às 00:30 de Luanda (23:30 UTC do dia anterior) conta no dia de Luanda
    const acao = t.registros.criar(t.gestor1, 'acoes_campo', { nome: 'A' });
    const item = t.registros.criar(t.gestor1, 'itens_roteiro_acao', { acao_id: acao.id, titulo: 'Passo' });
    t.registros.criar(t.gestor1, 'alocacoes_acao', { acao_id: acao.id, pessoa_tipo: 'SUPERVISOR', pessoa_id: rui.id });
    assert.equal(servico.meuDiaSupervisor(sup, {}).atividades.total, 1);
    assert.equal(servico.meuDiaSupervisor(sup, {}).atividades.concluidas, 0);
    assert.ok(item.id);
    // execução concluída às 00:30 de Luanda do dia 20 (23:30 UTC do dia 19), com registos simulados
    const dados: Record<string, Record<string, unknown>[]> = { // tipo-unknown: registos simulados
      colaboradores: [{ id: rui.id, funcao: 'SUPERVISOR' }], lojas: [], alocacoes_acao: [{ acao_id: 'a1', pessoa_id: rui.id, status: 'ATIVA' }],
      itens_roteiro_acao: [{ id: 'i1', acao_id: 'a1', titulo: 'Passo', publico: '[]' }],
      execucoes_roteiro_campo: [{ roteiro_item_id: 'i1', colaborador_id: rui.id, concluido: true, concluido_em: '2026-12-19T23:30:00Z' }],
    };
    const falso = criarMeuDiaSupervisor({ registros: { filtrar: (_u, r) => (dados[r] ?? []) as never } }) as unknown as Servico; // tipo-unknown: registos simulados
    assert.equal(falso.meuDiaSupervisor(sup, { data: '2026-12-20' }).atividades.concluidas, 1);
    assert.equal(falso.meuDiaSupervisor(sup, { data: '2026-12-19' }).atividades.concluidas, 0);
  } finally { t.fechar(); }
});

test('painel da supervisão: só a gestão, supervisores ativos, sem check-in primeiro e filtro por pessoa', () => {
  const t = ambiente();
  // tipo-unknown: o serviço do Campo é, em parte, JavaScript
  const servico = t.campo as unknown as { painelSupervisao(u: Entrada, q?: Entrada): { supervisores: { nome: string; checkin_hora: string; lojas_total: number }[] } };
  try {
    const ana = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana', funcao: 'SUPERVISOR' });
    t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Bruno', funcao: 'COORDENADOR' });
    t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Carlos', funcao: 'SUPERVISOR', status: 'INATIVO' });
    t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Dora', funcao: 'PROMOTOR' });
    t.registros.criar(t.gestor1, 'lojas', { nome: 'Loja A', supervisor_id: ana.id });
    const sup = { id: 'u-s1', nome: 'Sup 1', papel: 'supervisor', ativo: true, empresa_id: t.emp1.id, colaborador_id: String(ana.id) };
    t.registros.criar(sup, 'presencas_supervisor_campo', { checkin_loja: 'Loja A' });
    const p = servico.painelSupervisao(t.gestor1, {});
    assert.deepEqual(p.supervisores.map((s) => s.nome), ['Bruno', 'Ana'], 'sem check-in primeiro; inativos e promotores fora');
    assert.equal(p.supervisores[1]?.lojas_total, 1);
    assert.ok(p.supervisores[1]?.checkin_hora);
    assert.deepEqual(servico.painelSupervisao(t.gestor1, { supervisor_id: ana.id }).supervisores.map((s) => s.nome), ['Ana']);
    assert.equal(erroDe(() => servico.painelSupervisao(t.promotor1, {})).status, 403);
  } finally { t.fechar(); }
});
