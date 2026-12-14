// T57f — recurso crm_rotas (réplica de Rota/rotaOlive): uma verificação por trava.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes?: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
type Amb = ReturnType<typeof ambiente>;
type Rota = { status_execucao?: string; iniciada_em?: string; concluida_em?: string };
const acao = (t: Amb, quem: Amb['gestor1'], id: string, chave: string) => t.registros.executarAcao(quem, 'crm_rotas', id, chave) as Rota; // tipo-unknown: resultado de ação
let n = 0;
const rota = (t: Amb, quem: Amb['gestor1'], extra: Record<string, unknown> = {}) => // tipo-unknown: valores de campo variados
  t.registros.criar(quem, 'crm_rotas', { nome: 'Rota Talatona', data: '2026-12-15', request_id: `rq-${n++}`, empresa_id: t.emp1.id, ...extra });

test('trava: código sequencial, estado, ambiente e responsável vêm do servidor', () => {
  const t = ambiente();
  try {
    const a = rota(t, t.promotor1, { codigo: 'X', status_execucao: 'CONCLUIDA', is_teste: true, vendedor_nome: 'Falso' });
    assert.match(String(a.codigo), /^ROTA-\d{6}$/); assert.equal(a.status_execucao, 'PLANEADA'); assert.equal(Boolean(a.is_teste), false);
    assert.equal(a.vendedor_user_id, 'u-p1'); assert.equal(a.vendedor_nome, 'Promotor 1');
    const b = rota(t, t.promotor1);
    assert.equal(Number(String(b.codigo).slice(5)), Number(String(a.codigo).slice(5)) + 1);
  } finally { t.fechar(); }
});

test('trava: nome com 3 caracteres, data obrigatória, coordenadas juntas, request_id não duplica', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => rota(t, t.gestor1, { nome: 'ab' })).detalhes?.erros.nome);
    assert.ok(erroDe(() => rota(t, t.gestor1, { data: '' })).status >= 400);
    assert.ok(erroDe(() => rota(t, t.gestor1, { latitude: -8.8 })).detalhes?.erros.latitude);
    rota(t, t.gestor1, { request_id: 'igual' });
    assert.ok(erroDe(() => rota(t, t.gestor1, { request_id: 'igual' })).detalhes?.erros.request_id);
  } finally { t.fechar(); }
});

test('trava: só quem vê todas atribui a outro responsável, ativo e da empresa; quem não vê tudo só vê as suas', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => rota(t, t.promotor1, { vendedor_user_id: 'u-g1' })).detalhes?.erros.vendedor_user_id);
    const outro = t.registros.criar(t.admin, 'usuarios', { nome: 'Vend Dois', email: 'v2@x.ao', papel: 'promotor', empresa_id: t.emp1.id });
    const r = rota(t, t.gestor1, { vendedor_user_id: outro.id });
    assert.equal(r.vendedor_nome, 'Vend Dois');
    assert.ok(erroDe(() => rota(t, t.gestor1, { vendedor_user_id: 'nao-existe' })).detalhes?.erros.vendedor_user_id);
    rota(t, t.promotor1);
    const vistas = t.registros.listar(t.promotor1, 'crm_rotas', {}).itens ?? t.registros.listar(t.promotor1, 'crm_rotas', {});
    assert.ok(JSON.stringify(vistas).includes('u-p1') && !JSON.stringify(vistas).includes(String(outro.id)));
  } finally { t.fechar(); }
});

test('trava: iniciar é idempotente, concluir só depois de iniciar, concluída não se altera', () => {
  const t = ambiente();
  try {
    const r = rota(t, t.gestor1);
    assert.ok(erroDe(() => acao(t, t.gestor1, String(r.id), 'concluir')).status >= 400);
    const i = acao(t, t.gestor1, String(r.id), 'iniciar');
    assert.equal(i.status_execucao, 'INICIADA'); assert.ok(i.iniciada_em);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'crm_rotas', String(r.id), { data: '2026-12-20' })).status >= 400);
    assert.ok(erroDe(() => t.registros.arquivar(t.admin, 'crm_rotas', String(r.id))).status >= 400);
    const c = acao(t, t.gestor1, String(r.id), 'concluir');
    assert.equal(c.status_execucao, 'CONCLUIDA'); assert.ok(c.concluida_em);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'crm_rotas', String(r.id), { nome: 'Outro nome' })).status >= 400);
    const livre = rota(t, t.gestor1);
    assert.ok(t.registros.arquivar(t.admin, 'crm_rotas', String(livre.id)).arquivado);
  } finally { t.fechar(); }
});

test('trava: outra empresa e supervisão fora da carteira não mexem na rota', () => {
  const t = ambiente();
  try {
    const r = rota(t, t.promotor1);
    const gestor2 = { id: 'u-g2', nome: 'Gestor 2', papel: 'gestor', ativo: true, empresa_id: t.emp2.id };
    assert.ok(erroDe(() => t.registros.atualizar(gestor2, 'crm_rotas', String(r.id), { nome: 'Invasão' })).status >= 400);
    const outra = rota(t, t.gestor1);
    assert.ok(erroDe(() => t.registros.atualizar(t.promotor1, 'crm_rotas', String(outra.id), { nome: 'Alheia' })).status >= 400);
  } finally { t.fechar(); }
});

test('trava: paragem da rota herda data e vendedor, sem prospeto repetido nem visita ativa noutra rota; rota fixa depois de executada', () => {
  const t = ambiente();
  try {
    const c = t.registros.criar(t.admin, 'crm_clientes', { nome: 'Salão Rota', telefone: '923000111', status: 'PROSPECT', empresa_id: t.emp1.id });
    const r = rota(t, t.gestor1, { data: '2026-12-16' });
    const tarefa = (extra: Record<string, unknown> = {}) => t.registros.criar(t.gestor1, 'crm_tarefas_prospeccao', { cliente_id: c.id, empresa_id: t.emp1.id, rota_id: r.id, ...extra }); // tipo-unknown: valores de campo variados
    assert.ok(erroDe(() => tarefa({ data: '2026-12-17' })).detalhes?.erros.data);
    assert.ok(erroDe(() => tarefa({ vendedor_user_id: 'u-p1' })).detalhes?.erros.vendedor_user_id);
    const p = tarefa();
    assert.equal(p.data, '2026-12-16'); assert.equal(p.vendedor_user_id, 'u-g1');
    assert.ok(erroDe(() => tarefa()).status === 409);
    const r2 = rota(t, t.gestor1, { data: '2026-12-16' });
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'crm_tarefas_prospeccao', { cliente_id: c.id, empresa_id: t.emp1.id, rota_id: r2.id })).status === 409);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'crm_tarefas_prospeccao', String(p.id), { rota_id: r2.id })).detalhes?.erros.rota_id);
    t.registros.atualizar(t.gestor1, 'crm_tarefas_prospeccao', String(p.id), { status: 'CONCLUIDA' });
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'crm_rotas', String(r.id), { data: '2026-12-18' })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'crm_tarefas_prospeccao', { cliente_id: c.id, empresa_id: t.emp1.id, rota_id: 'nao-existe' })).status === 404);
  } finally { t.fechar(); }
});

// T57g — abordagens em rota (crm.abordarEstabelecimento / abordagensDaRota).
type Abord = { tarefa: Record<string, unknown>; cliente: Record<string, unknown>; levantamento: Record<string, unknown> | null; abordagem_origem: string; idempotente: boolean }; // tipo-unknown: registos genéricos
type ServAbord = { abordarEstabelecimento(u: object, e: object): Abord; abordagensDaRota(u: object, id: string): object[]; iniciarRota(u: object, e: object): { rota: Record<string, unknown>; idempotente: boolean } }; // tipo-unknown: registos genéricos
// tipo-unknown: o serviço é lido do ambiente de teste, que não declara tipos
const serv = (t: Amb) => (t as unknown as { crm: ServAbord }).crm;
// tipo-unknown: valores de campo variados
const rotaIniciada = (t: Amb, extra: Record<string, unknown> = {}) => {
  const r = rota(t, t.gestor1, { modalidade: 'PROSPECCAO', ...extra }) as { id: string };
  acao(t, t.gestor1, r.id, 'iniciar');
  return r.id;
};

test('abordar: só rota de prospeção iniciada; cria PROSPECT e paragem concluída com data e vendedor da rota', () => {
  const t = ambiente();
  try {
    const visitas = rota(t, t.gestor1, { modalidade: 'VISITA_CLIENTES' }) as { id: string };
    acao(t, t.gestor1, visitas.id, 'iniciar');
    assert.equal(erroDe(() => serv(t).abordarEstabelecimento(t.gestor1, { rota_id: visitas.id, request_id: 'a1', nome: 'Salao A' })).status, 409);
    const planeada = rota(t, t.gestor1, { modalidade: 'PROSPECCAO' }) as { id: string };
    assert.equal(erroDe(() => serv(t).abordarEstabelecimento(t.gestor1, { rota_id: planeada.id, request_id: 'a2', nome: 'Salao A' })).status, 409);
    const id = rotaIniciada(t);
    const r = serv(t).abordarEstabelecimento(t.gestor1, { rota_id: id, request_id: 'a3', nome: 'Salao Duquesa', telefone: '926209205', resultado: 'Interessada', proxima_acao: 'Voltar' });
    assert.equal(r.abordagem_origem, 'NOVO_CADASTRO'); assert.equal(r.idempotente, false);
    assert.equal(r.cliente.status, 'PROSPECT'); assert.equal(r.cliente.origem, 'CRM');
    assert.equal(r.tarefa.status, 'CONCLUIDA'); assert.equal(r.tarefa.rota_id, id); assert.equal(r.tarefa.data, '2026-12-15');
    assert.equal(r.tarefa.vendedor_user_id, 'u-g1');
    assert.equal(serv(t).abordagensDaRota(t.gestor1, id).length, 1);
  } finally { t.fechar(); }
});

test('abordar: duplicado recusa 409 (salvo forçar), reenvio é idempotente e reutilizar cliente não cria outro', () => {
  const t = ambiente();
  try {
    const id = rotaIniciada(t);
    const a = serv(t).abordarEstabelecimento(t.gestor1, { rota_id: id, request_id: 'b1', nome: 'Salao B', bairro: 'Maianga', telefone: '923000111' });
    const igual = serv(t).abordarEstabelecimento(t.gestor1, { rota_id: id, request_id: 'b1', nome: 'Salao B', bairro: 'Maianga', telefone: '923000111' });
    assert.equal(igual.idempotente, true); assert.equal(igual.tarefa.id, a.tarefa.id);
    const outraRota = rotaIniciada(t);
    assert.equal(erroDe(() => serv(t).abordarEstabelecimento(t.gestor1, { rota_id: outraRota, request_id: 'b2', nome: 'salao b', bairro: 'maianga', telefone: '923000222' })).status, 409);
    const forcado = serv(t).abordarEstabelecimento(t.gestor1, { rota_id: outraRota, request_id: 'b3', nome: 'salao b', bairro: 'maianga', telefone: '923000222', forcar_novo: true });
    assert.notEqual(forcado.cliente.id, a.cliente.id);
    const reuso = serv(t).abordarEstabelecimento(t.gestor1, { rota_id: outraRota, request_id: 'b4', nome: 'Salao B', reusar_cliente_id: a.cliente.id });
    assert.equal(reuso.abordagem_origem, 'CLIENTE_EXISTENTE'); assert.equal(reuso.cliente.id, a.cliente.id);
    assert.equal(t.store.todos('crm_clientes').filter((c) => c.empresa_id === t.emp1.id).length, 2);
  } finally { t.fechar(); }
});

test('abordar: rota de outro vendedor e cliente de outra empresa são recusados; nome curto 422', () => {
  const t = ambiente();
  try {
    const id = rotaIniciada(t);
    assert.ok(erroDe(() => serv(t).abordarEstabelecimento(t.promotor1, { rota_id: id, request_id: 'c1', nome: 'Salao C', telefone: '923000333' })).status >= 403);
    assert.equal(erroDe(() => serv(t).abordarEstabelecimento(t.gestor1, { rota_id: id, request_id: 'c2', nome: 'X' })).status, 422);
    const alheio = t.registros.criar(t.admin, 'crm_clientes', { nome: 'Alheio', empresa_id: t.emp2.id, status: 'PROSPECT', tipo: 'SALAO_BELEZA', telefone: '921000000' }) as { id: string };
    assert.ok(erroDe(() => serv(t).abordarEstabelecimento(t.gestor1, { rota_id: id, request_id: 'c3', nome: 'Alheio', reusar_cliente_id: alheio.id })).status >= 403);
    assert.ok(erroDe(() => serv(t).abordagensDaRota(t.promotor1, id)).status >= 403);
  } finally { t.fechar(); }
});

// T57i — iniciar rota com localização opcional (crm.iniciarRota).
test('iniciar com localização: guarda posição, é idempotente e a posição não se altera depois', () => {
  const t = ambiente();
  try {
    const r = rota(t, t.gestor1) as { id: string };
    const a = serv(t).iniciarRota(t.gestor1, { rota_id: r.id, latitude: -8.8383, longitude: 13.2344, precisao: 12.5 });
    assert.equal(a.idempotente, false); assert.equal(a.rota.status_execucao, 'INICIADA');
    assert.equal(a.rota.iniciada_lat, -8.8383); assert.equal(a.rota.iniciada_lng, 13.2344); assert.equal(a.rota.iniciada_precisao, 12.5);
    const b = serv(t).iniciarRota(t.gestor1, { rota_id: r.id, latitude: 1, longitude: 2 });
    assert.equal(b.idempotente, true); assert.equal(b.rota.iniciada_lat, -8.8383);
    const editada = t.registros.atualizar(t.gestor1, 'crm_rotas', r.id, { nome: 'Rota Talatona 2', iniciada_lat: 5, iniciada_lng: 6 }) as Record<string, unknown>; // tipo-unknown: registos genéricos
    assert.equal(editada.iniciada_lat, -8.8383); assert.equal(editada.iniciada_lng, 13.2344); assert.equal(editada.iniciada_precisao, 12.5);
  } finally { t.fechar(); }
});

test('iniciar sem localização funciona; latitude sem longitude 422; concluída 409; de outro vendedor recusada', () => {
  const t = ambiente();
  try {
    const r = rota(t, t.gestor1) as { id: string };
    assert.equal(erroDe(() => serv(t).iniciarRota(t.gestor1, { rota_id: r.id, latitude: -8.8 })).status, 422);
    assert.ok(erroDe(() => serv(t).iniciarRota(t.promotor1, { rota_id: r.id })).status >= 403);
    const ok = serv(t).iniciarRota(t.gestor1, { rota_id: r.id });
    assert.equal(ok.rota.status_execucao, 'INICIADA'); assert.equal(ok.rota.iniciada_lat ?? null, null);
    acao(t, t.gestor1, r.id, 'concluir');
    assert.equal(erroDe(() => serv(t).iniciarRota(t.gestor1, { rota_id: r.id })).status, 409);
  } finally { t.fechar(); }
});

test('criar rota não aceita posição de início vinda do cliente', () => {
  const t = ambiente();
  try {
    const r = rota(t, t.gestor1, { iniciada_lat: 3, iniciada_lng: 4, iniciada_precisao: 5 }) as Record<string, unknown>; // tipo-unknown: registos genéricos
    assert.equal(r.iniciada_lat ?? null, null); assert.equal(r.iniciada_lng ?? null, null);
  } finally { t.fechar(); }
});

// T57j — levantamento opcional na abordagem.
test('abordar com levantamento: grava as declarações do cliente com autor do servidor; reenvio não duplica; sem levantamento devolve null', () => {
  const t = ambiente();
  try {
    const id = rotaIniciada(t);
    const sem = serv(t).abordarEstabelecimento(t.gestor1, { rota_id: id, request_id: 'l0', nome: 'Salao L0', telefone: '923111000' });
    assert.equal(sem.levantamento, null);
    const dados = { rota_id: id, request_id: 'l1', nome: 'Salao L1', telefone: '923111001', levantamento: { tipo_estabelecimento: 'Salão', responsavel: 'Ana', origens_json: '{"fornecedor":"X"}', vendedor_user_id: 'u-falso' } };
    const a = serv(t).abordarEstabelecimento(t.gestor1, dados);
    assert.ok(a.levantamento); assert.equal(a.levantamento.cliente_id, a.cliente.id);
    assert.equal(a.levantamento.vendedor_user_id, 'u-g1'); assert.equal(a.levantamento.origem_dados, 'DECLARACAO_DO_CLIENTE');
    const b = serv(t).abordarEstabelecimento(t.gestor1, dados);
    assert.equal(b.idempotente, true); assert.equal(b.levantamento?.id, a.levantamento.id);
    assert.equal(t.store.todos('crm_levantamentos_cliente').length, 1);
  } finally { t.fechar(); }
});

test('abordar com levantamento inválido (JSON) recusa 422 sem criar cliente nem paragem', () => {
  const t = ambiente();
  try {
    const id = rotaIniciada(t);
    const antes = t.store.todos('crm_clientes').length;
    assert.equal(erroDe(() => serv(t).abordarEstabelecimento(t.gestor1, { rota_id: id, request_id: 'l2', nome: 'Salao L2', telefone: '923111002', levantamento: { origens_json: '{mau' } })).status, 422);
    assert.equal(erroDe(() => serv(t).abordarEstabelecimento(t.gestor1, { rota_id: id, request_id: 'l3', nome: 'Salao L3', telefone: '923111003', levantamento: { origens_json: '3' } })).status, 422);
    assert.equal(t.store.todos('crm_clientes').length, antes);
    assert.equal(serv(t).abordagensDaRota(t.gestor1, id).length, 0);
  } finally { t.fechar(); }
});
