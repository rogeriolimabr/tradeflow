// Pedidos de confirmação ao supervisor (ApprovalRequest do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; message?: string };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function cenario() {
  const t = ambiente();
  const supervisor = { id: 'u-s1', nome: 'Sofia Supervisora', papel: 'supervisor', ativo: true, empresa_id: t.emp1.id };
  const outro = { id: 'u-s2', nome: 'Outro Supervisor', papel: 'supervisor', ativo: true, empresa_id: t.emp1.id };
  const pedido = (extra = {}) => t.registros.criar(t.gestor1, 'pedidos_confirmacao', { titulo: 'Fechar ponto', tipo: 'PONTO', ...extra });
  return { ...t, supervisor, outro, pedido };
}

test('trava: nasce pendente e a decisão não se forja na criação nem na edição', () => {
  const t = cenario();
  try {
    const p = t.pedido({ status: 'APROVADO', resolvido_por: 'Eu' });
    assert.equal(p.status, 'PENDENTE');
    assert.equal(p.resolvido_por, null);
    const e = t.registros.atualizar(t.gestor1, 'pedidos_confirmacao', String(p.id), { status: 'APROVADO', titulo: 'Outro' });
    assert.equal(e.status, 'PENDENTE');
    assert.equal(e.titulo, 'Fechar ponto');
  } finally { t.fechar(); }
});

test('trava: aprovar carimba decisor e hora; decisão única', () => {
  const t = cenario();
  try {
    const p = t.pedido();
    t.registros.executarAcao(t.gestor1, 'pedidos_confirmacao', String(p.id), 'aprovar');
    const a = t.registros.obter(t.gestor1, 'pedidos_confirmacao', String(p.id));
    assert.equal(a.status, 'APROVADO');
    assert.equal(a.resolvido_por_id, 'u-g1');
    assert.ok(a.resolvido_em);
    assert.ok(erroDe(() => t.registros.executarAcao(t.gestor1, 'pedidos_confirmacao', String(p.id), 'recusar')).status >= 400);
    assert.equal(t.registros.obter(t.gestor1, 'pedidos_confirmacao', String(p.id)).status, 'APROVADO');
  } finally { t.fechar(); }
});

test('trava: recusar exige motivo escrito com 5 caracteres ou mais', () => {
  const t = cenario();
  try {
    const p = t.pedido();
    assert.equal(erroDe(() => t.registros.executarAcao(t.gestor1, 'pedidos_confirmacao', String(p.id), 'recusar')).status, 422);
    t.registros.atualizar(t.gestor1, 'pedidos_confirmacao', String(p.id), { motivo_decisao: 'Não' });
    assert.equal(erroDe(() => t.registros.executarAcao(t.gestor1, 'pedidos_confirmacao', String(p.id), 'recusar')).status, 422);
    t.registros.atualizar(t.gestor1, 'pedidos_confirmacao', String(p.id), { motivo_decisao: 'Fora do horário' });
    t.registros.executarAcao(t.gestor1, 'pedidos_confirmacao', String(p.id), 'recusar');
    const r = t.registros.obter(t.gestor1, 'pedidos_confirmacao', String(p.id));
    assert.equal(r.status, 'REPROVADO');
    assert.equal(r.nota_resolucao, 'Fora do horário');
  } finally { t.fechar(); }
});

test('trava: o promotor pede mas não decide; o supervisor só vê os seus ou sem destinatário', () => {
  const t = cenario();
  try {
    const p = t.pedido({ supervisor_destinatario_nome: 'Outro Supervisor' });
    assert.ok(erroDe(() => t.registros.executarAcao(t.promotor1, 'pedidos_confirmacao', String(p.id), 'aprovar')).status >= 400);
    const livre = t.pedido({ titulo: 'Sem destinatário' });
    const ids = (u: { id: string; papel: string }) => t.registros.listar(u, 'pedidos_confirmacao', {}).itens.map((x: { id: string }) => x.id);
    assert.deepEqual(ids(t.outro).sort(), [p.id, livre.id].sort());
    assert.deepEqual(ids(t.supervisor), [livre.id]);
  } finally { t.fechar(); }
});

test('trava: o promotor cria o pedido em seu nome e ele nasce pendente', () => {
  const t = cenario();
  try {
    const colab = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Promotor 1' });
    const promotor = { ...t.promotor1, colaborador_id: colab.id };
    const p = t.registros.criar(promotor, 'pedidos_confirmacao', { titulo: 'GPS fora do raio', colaborador_id: 'outra-pessoa', status: 'APROVADO' });
    assert.equal(p.status, 'PENDENTE');
    assert.equal(p.colaborador_id, colab.id);
  } finally { t.fechar(); }
});

test('trava: a gestão vê os pedidos de qualquer destinatário', () => {
  const t = cenario();
  try {
    const a = t.pedido({ supervisor_destinatario_nome: 'Sofia Supervisora' });
    const b = t.pedido({ supervisor_destinatario_nome: 'Outro Supervisor' });
    const ids = t.registros.listar(t.gestor1, 'pedidos_confirmacao', {}).itens.map((x: { id: string }) => x.id);
    assert.deepEqual(ids.sort(), [a.id, b.id].sort());
  } finally { t.fechar(); }
});

test('trava: aprovar um pedido ligado a uma presença fecha o ponto e confirma o GPS', () => {
  const t = cenario();
  try {
    const col = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Rui', funcao: 'PROMOTOR' });
    const pres = t.registros.criar(t.gestor1, 'presencas', { colaborador_id: col.id, gps_status: 'SEM_GPS', gps_motivo: 'GPS_SEM_SINAL', gps_justificacao: 'Sem sinal na loja', hora_entrada: '08:00' });
    const p = t.pedido({ ligado_tipo: 'presencas', ligado_id: pres.id, colaborador_id: col.id });
    t.registros.executarAcao(t.gestor1, 'pedidos_confirmacao', String(p.id), 'aprovar');
    const depois = t.registros.obter(t.gestor1, 'presencas', String(pres.id));
    assert.ok(depois.hora_saida);
    assert.equal(depois.origem_fecho, 'PAINEL_PONTOS_SUPERVISOR');
    assert.equal(depois.gps_confirmado, true);
    assert.equal(t.registros.obter(t.gestor1, 'pedidos_confirmacao', String(p.id)).status, 'APROVADO');
  } finally { t.fechar(); }
});
