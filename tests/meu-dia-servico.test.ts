// «O meu dia» e «dias anteriores» da supervisão ligados aos dados (meu_dia/dias_anteriores do Base44): só leitura, só a supervisão.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
type MeuDia = { data: string; sem_rota: boolean; rota: { loja: string; visitada: boolean; faturas_revisao: number }[]; atividades: { total: number; concluidas: number }; pendencias: string[] };

test('meu dia: rota = lojas do supervisor, pendências do dia e só a supervisão lê', () => {
  const t = ambiente();
  try {
    const rui = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Rui', funcao: 'SUPERVISOR' });
    const sup = { id: 'u-s1', nome: 'Sup 1', papel: 'supervisor', ativo: true, empresa_id: t.emp1.id, colaborador_id: String(rui.id) };
    t.registros.criar(t.gestor1, 'lojas', { nome: 'Loja Minha', supervisor_id: rui.id });
    t.registros.criar(t.gestor1, 'lojas', { nome: 'Loja De Outro' });
    const d = (t.campo as unknown as { meuDiaSupervisor(u: unknown, q?: unknown): MeuDia }).meuDiaSupervisor(sup, {}); // tipo-unknown: serviço do Campo é JS em parte
    assert.deepEqual(d.rota.map((r) => r.loja), ['Loja Minha']);
    assert.equal(d.sem_rota, false);
    assert.deepEqual(d.pendencias, ['Sem check-in registado', '1 loja(s) por visitar']);
    t.registros.criar(sup, 'presencas_supervisor_campo', { checkin_loja: 'Loja Minha' });
    const d2 = (t.campo as unknown as { meuDiaSupervisor(u: unknown, q?: unknown): MeuDia }).meuDiaSupervisor(sup, { data: '2999-01-01' }); // dia futuro volta a hoje
    assert.equal(d2.pendencias[0], 'Sem check-out');
    const ant = (t.campo as unknown as { diasAnterioresSupervisor(u: unknown): { dias: unknown[] } }).diasAnterioresSupervisor(sup);
    assert.deepEqual(ant.dias, [], 'sem atividade nos 30 dias anteriores');
    assert.equal(erroDe(() => (t.campo as unknown as { meuDiaSupervisor(u: unknown): unknown }).meuDiaSupervisor(t.promotor1)).status, 403);
  } finally { t.fechar(); }
});
