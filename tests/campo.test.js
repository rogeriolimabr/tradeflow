// Módulo Campo: GPS do check-in, escopo por colaborador, sincronização offline idempotente,
// unicidade (visita aberta, produto por visita, ponto por dia) e ficheiros por empresa.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe, erroDeAsync } from './ajuda.js';
import { armazenamentoBlob, criarArquivos } from '../src/nucleo/servidor/arquivos.ts';
import { avaliarCheckin, instanteDeLuanda, diaDaSemana, minutosEntre } from '../src/modulos/campo/regras.js';

const JPEG = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]).toString('base64')}`;

function cenario() {
  const t = ambiente();
  const { registros: r, admin, emp1, gestor1 } = t;
  const p1 = r.criar(gestor1, 'colaboradores', { nome: 'Ana Promotora', funcao: 'PROMOTOR' });
  const p2 = r.criar(gestor1, 'colaboradores', { nome: 'Rui Promotor', funcao: 'PROMOTOR' });
  const loja = r.criar(gestor1, 'lojas', { nome: 'Kero Talatona', latitude: -8.9187, longitude: 13.1867, geofence_metros: 200 });
  const produto = r.criar(gestor1, 'produtos', { nome: 'Óleo Fula 1L', ean: '5601234567894' });
  const promotor1 = { ...t.promotor1, colaborador_id: p1.id };
  const promotor2 = { id: 'u-p2', nome: 'Promotor 2', papel: 'promotor', ativo: true, empresa_id: emp1.id, colaborador_id: p2.id };
  const supervisor = { id: 'u-s1', nome: 'Supervisor', papel: 'supervisor', ativo: true, empresa_id: emp1.id };
  return { ...t, r, admin, p1, p2, loja, produto, promotor1, promotor2, supervisor };
}

test('regras puras: raio, horas de Luanda, dia da semana e duração', () => {
  const loja = { latitude: -8.9187, longitude: 13.1867, geofence_metros: 200 };
  assert.deepEqual(avaliarCheckin(loja, -8.9188, 13.1868), { distancia_loja_m: 16, dentro_raio: true });
  assert.equal(avaliarCheckin(loja, -8.93, 13.1867).dentro_raio, false);
  assert.deepEqual(avaliarCheckin({ latitude: -8.8147, longitude: 13.2308 }, -8.8, 13.2), { distancia_loja_m: null, dentro_raio: null }, 'GPS genérico não conta');
  assert.equal(instanteDeLuanda('2026-12-04', '08:10'), '2026-12-04T07:10:00.000Z');
  assert.equal(instanteDeLuanda('2026-12-04', ''), null);
  assert.equal(diaDaSemana('2026-12-07'), 'SEG');
  assert.equal(minutosEntre('2026-12-04T07:10:00Z', '2026-12-04T15:16:00Z'), 486);
});

test('check-in fora do raio exige motivo; o servidor calcula a distância', () => {
  const t = cenario();
  try {
    const e = erroDe(() => t.r.criar(t.promotor1, 'visitas', { loja_id: t.loja.id, checkin_lat: -8.93, checkin_lng: 13.1867 }));
    assert.equal(e.status, 422);
    assert.match(e.detalhes.erros.motivo_fora_raio, /Diga o motivo/);
    const v = t.r.criar(t.promotor1, 'visitas', { loja_id: t.loja.id, checkin_lat: -8.93, checkin_lng: 13.1867, motivo_fora_raio: 'GPS do telemóvel fraco', distancia_loja_m: 0, dentro_raio: true });
    assert.equal(v.dentro_raio, false, 'o valor enviado pelo telemóvel é ignorado');
    assert.ok(v.distancia_loja_m > 1000);
    assert.equal(v.colaborador_id, t.p1.id, 'o promotor grava sempre em seu nome');
    assert.equal(v.status, 'EM_CURSO');
    const fechada = t.r.atualizar(t.promotor1, 'visitas', v.id, { checkout_em: new Date(Date.now() + 30 * 60000).toISOString() });
    assert.equal(fechada.status, 'CONCLUIDA');
    assert.ok(fechada.duracao_minutos >= 29);
    assert.equal(erroDe(() => t.r.atualizar(t.promotor1, 'visitas', v.id, { observacoes: 'x' })).status, 422, 'visita fechada só o supervisor altera');
    assert.equal(t.r.atualizar(t.supervisor, 'visitas', v.id, { observacoes: 'Corrigido pelo supervisor' }).observacoes, 'Corrigido pelo supervisor');
  } finally { t.fechar(); }
});

test('uma só visita em curso por colaborador; acesso sem ficha de colaborador não regista', () => {
  const t = cenario();
  try {
    t.r.criar(t.promotor1, 'visitas', { loja_id: t.loja.id });
    assert.match(erroDe(() => t.r.criar(t.promotor1, 'visitas', { loja_id: t.loja.id })).detalhes.erros.loja_id, /check-out/);
    const semFicha = { ...t.promotor1, colaborador_id: null };
    assert.match(erroDe(() => t.r.criar(semFicha, 'visitas', { loja_id: t.loja.id })).detalhes.erros.colaborador_id, /ficha de colaborador/);
  } finally { t.fechar(); }
});

test('escopo: o promotor só vê o que é seu; supervisor e gestor veem a equipa', () => {
  const t = cenario();
  try {
    const v = t.r.criar(t.promotor1, 'visitas', { loja_id: t.loja.id });
    assert.equal(t.r.listar(t.promotor2, 'visitas').total, 0);
    assert.equal(erroDe(() => t.r.obter(t.promotor2, 'visitas', v.id)).status, 404);
    assert.equal(t.r.listar(t.supervisor, 'visitas').total, 1);
    assert.equal(t.r.listar(t.gestor1, 'visitas').total, 1);
    const e = erroDe(() => t.r.criar(t.promotor2, 'levantamentos', { visita_id: v.id, produto_id: t.produto.id, situacao: 'ABASTECIDO' }));
    assert.match(e.detalhes.erros.visita_id, /outra pessoa/);
  } finally { t.fechar(); }
});

test('levantamento: loja/data vêm da visita, stock fica vazio se não medido, produto não repete na visita', () => {
  const t = cenario();
  try {
    const v = t.r.criar(t.promotor1, 'visitas', { loja_id: t.loja.id });
    const l = t.r.criar(t.promotor1, 'levantamentos', { visita_id: v.id, produto_id: t.produto.id, situacao: 'RUPTURA_TOTAL' });
    assert.equal(l.loja_id, t.loja.id);
    assert.equal(l.data, v.data);
    const gravado = t.r.obter(t.gestor1, 'levantamentos', l.id);
    assert.equal(gravado.estoque_qtd, null);
    assert.equal(gravado.preco_kz, null);
    assert.equal(erroDe(() => t.r.criar(t.promotor1, 'levantamentos', { visita_id: v.id, produto_id: t.produto.id, situacao: 'BAIXO' })).status, 422);
  } finally { t.fechar(); }
});

test('sincronização offline: reenviar não duplica e "cli:" liga registros criados sem rede', () => {
  const t = cenario();
  try {
    const ops = [
      { op_id: 1, recurso: 'visitas', acao: 'criar', client_id: 'vis-offline-0001', dados: { loja_id: t.loja.id, checkin_lat: -8.9188, checkin_lng: 13.1868, modo: 'SEM_INTERNET' } },
      { op_id: 2, recurso: 'levantamentos', acao: 'criar', client_id: 'lev-offline-0001', dados: { visita_id: 'cli:vis-offline-0001', produto_id: t.produto.id, situacao: 'BAIXO', estoque_qtd: 3 } },
      { op_id: 3, recurso: 'visitas', acao: 'editar', id: 'cli:vis-offline-0001', dados: { checkout_em: new Date(Date.now() + 60000).toISOString() } },
    ];
    const a = t.campo.sincronizar(t.promotor1, ops);
    assert.ok(a.resultados.every((x) => x.ok), JSON.stringify(a));
    const b = t.campo.sincronizar(t.promotor1, ops.slice(0, 2));
    assert.ok(b.resultados.every((x) => x.ok && x.repetido));
    assert.equal(b.resultados[0].id, a.resultados[0].id);
    assert.equal(t.r.listar(t.gestor1, 'visitas').total, 1);
    assert.equal(t.r.listar(t.gestor1, 'levantamentos').total, 1);
    const espera = t.campo.sincronizar(t.promotor1, [{ op_id: 9, recurso: 'levantamentos', acao: 'criar', client_id: 'lev-offline-0002', dados: { visita_id: 'cli:nao-existe-ainda', produto_id: t.produto.id, situacao: 'OFF' } }]);
    assert.equal(espera.resultados[0].ok, false);
    assert.equal(espera.resultados[0].aguardar, true, 'a fila guarda e tenta de novo depois');
    assert.equal(t.campo.sincronizar(t.promotor1, [{ recurso: 'usuarios', acao: 'criar', client_id: 'x-12345678' }]).resultados[0].status, 400);
  } finally { t.fechar(); }
});

test('ponto: um registo válido por dia; só o supervisor anula', () => {
  const t = cenario();
  try {
    const p = t.r.criar(t.promotor1, 'ponto', { entrada_em: new Date().toISOString(), anulado: true, motivo_anulacao: 'tentativa' });
    assert.equal(p.anulado, false);
    assert.equal(p.origem, 'APP');
    assert.match(erroDe(() => t.r.criar(t.promotor1, 'ponto', { entrada_em: new Date().toISOString() })).detalhes.erros.data, /Já existe/);
    // Base44 (anularFaltaPonto): só faltas se anulam; um ponto normal não.
    assert.match(erroDe(() => t.r.atualizar(t.supervisor, 'ponto', p.id, { anulado: true, motivo_anulacao: 'Registo em duplicado' })).detalhes.erros.anulado, /Apenas faltas/);
    const falta = t.r.atualizar(t.supervisor, 'ponto', p.id, { tipo: 'FALTA' });
    const anulado = t.r.atualizar(t.supervisor, 'ponto', falta.id, { anulado: true, motivo_anulacao: 'Registo em duplicado' });
    assert.equal(anulado.anulado, true);
    assert.ok(anulado.anulado_por && anulado.anulado_em, 'quem e quando vêm do servidor');
    assert.ok(t.r.criar(t.promotor1, 'ponto', { entrada_em: new Date().toISOString() }).id, 'depois de anulado pode registar de novo');
  } finally { t.fechar(); }
});

test('dia de trabalho: roteiro do dia, visitas e catálogo ativo', () => {
  const t = cenario();
  try {
    t.r.criar(t.gestor1, 'roteiros', { colaborador_id: t.p1.id, loja_id: t.loja.id, dia_semana: 'SEG' });
    const d = t.campo.hoje(t.promotor1, { data: '2026-12-07' });
    assert.equal(d.dia_semana, 'SEG');
    assert.deepEqual(d.roteiro.map((x) => x.loja_id), [t.loja.id]);
    assert.equal(d.produtos.length, 1);
    assert.equal(t.campo.hoje(t.promotor2, { data: '2026-12-07' }).roteiro.length, 0);
  } finally { t.fechar(); }
});

test('ficheiros: só imagens verdadeiras e cada empresa só lê os seus', async () => {
  const t = cenario();
  try {
    const { valor } = await t.arquivos.guardar(t.promotor1, JPEG);
    assert.match(valor, /^arq:/);
    const [empresa, nome] = valor.slice(4).split('/');
    assert.equal((await t.arquivos.ler(t.supervisor, empresa, nome)).mime, 'image/jpeg');
    const outra = { ...t.gestor1, empresa_id: t.emp2.id };
    assert.equal((await erroDeAsync(() => t.arquivos.ler(outra, empresa, nome))).status, 404);
    assert.equal((await erroDeAsync(() => t.arquivos.guardar(t.promotor1, 'data:image/jpeg;base64,PGh0bWw+'))).status, 422, 'HTML disfarçado de JPEG');
    assert.equal((await erroDeAsync(() => t.arquivos.ler(t.supervisor, empresa, '../../tradeflow.db'))).status, 404);
    const f = t.r.criar(t.promotor1, 'fotos_visita', { tipo: 'FACHADA', arquivo: valor });
    assert.equal(f.arquivo, valor);
  } finally { t.fechar(); }
});

test('ruptura no levantamento abre ocorrência; a repetição soma no contador em vez de duplicar', () => {
  const t = cenario();
  try {
    const v1 = t.r.criar(t.promotor1, 'visitas', { loja_id: t.loja.id });
    t.r.criar(t.promotor1, 'levantamentos', { visita_id: v1.id, produto_id: t.produto.id, situacao: 'RUPTURA_TOTAL' });
    t.r.atualizar(t.promotor1, 'visitas', v1.id, { checkout_em: new Date(Date.now() + 60000).toISOString() });
    const v2 = t.r.criar(t.promotor2, 'visitas', { loja_id: t.loja.id });
    t.r.criar(t.promotor2, 'levantamentos', { visita_id: v2.id, produto_id: t.produto.id, situacao: 'RUPTURA_PARCIAL' });
    const lista = t.r.listar(t.supervisor, 'ocorrencias').itens;
    assert.equal(lista.length, 1);
    assert.equal(lista[0].contador, 2);
    assert.equal(lista[0].origem, 'SISTEMA');
    assert.equal(t.r.listar(t.promotor2, 'ocorrencias').total, 0, 'o promotor 2 não reportou nem é responsável');
    t.r.criar(t.promotor1, 'levantamentos', { visita_id: t.r.criar(t.promotor1, 'visitas', { loja_id: t.loja.id }).id, produto_id: t.produto.id, situacao: 'ABASTECIDO' });
    assert.equal(t.r.listar(t.supervisor, 'ocorrencias').total, 1, 'abastecido não abre ocorrência');
    const e = t.r.atualizar(t.supervisor, 'ocorrencias', lista[0].id, { status: 'ENCERRADA', comentario_gestor: 'Reposto' });
    assert.ok(e.concluida_em);
  } finally { t.fechar(); }
});

test('relatório de execução: números saem dos registos e o promotor não tem acesso', () => {
  const t = cenario();
  try {
    const v = t.r.criar(t.promotor1, 'visitas', { loja_id: t.loja.id, checkin_lat: -8.9188, checkin_lng: 13.1868 });
    t.r.criar(t.promotor1, 'levantamentos', { visita_id: v.id, produto_id: t.produto.id, situacao: 'RUPTURA_TOTAL' });
    const rel = t.campo.relatorio(t.supervisor, { de: v.data, ate: v.data });
    assert.equal(rel.resumo.visitas, 1);
    assert.equal(rel.resumo.dentro_raio_pct, 100);
    assert.equal(rel.resumo.ruptura_pct, 100);
    assert.equal(rel.resumo.ocorrencias_abertas, 1);
    assert.equal(rel.por_loja[0].nome, 'Kero Talatona');
    assert.equal(rel.por_promotor[0].nome, 'Ana Promotora');
    assert.equal(erroDe(() => t.campo.relatorio(t.promotor1, {})).status, 403);
    assert.equal(erroDe(() => t.campo.relatorio(t.supervisor, { de: '2026-12-08', ate: '2026-12-01' })).status, 422);
  } finally { t.fechar(); }
});

test('início do supervisor: equipa e pendências de uma só empresa; promotor e admin sem empresa recusados', () => {
  const t = cenario();
  try {
    const v = t.r.criar(t.promotor1, 'visitas', { loja_id: t.loja.id, checkin_lat: -8.9188, checkin_lng: 13.1867 });
    t.r.criar(t.gestor1, 'roteiros', { colaborador_id: t.p2.id, loja_id: t.loja.id, dia_semana: diaDaSemana(v.data) });
    const d = t.campo.inicioSupervisor(t.supervisor, { empresa_id: 'outra-empresa' });
    assert.equal(d.empresa.id, t.emp1.id, 'o supervisor fica sempre na própria empresa');
    assert.equal(d.dia, v.data);
    const porNome = Object.fromEntries(d.equipa.map((e) => [e.nome, e]));
    assert.equal(porNome['Ana Promotora'].estado, 'EM_LOJA');
    assert.equal(porNome['Ana Promotora'].loja_atual, 'Kero Talatona');
    assert.match(porNome['Ana Promotora'].desde, /^\d{2}:\d{2}$/);
    assert.equal(porNome['Rui Promotor'].estado, 'SEM_INICIO');
    assert.equal(d.equipa[0].nome, 'Rui Promotor', 'quem precisa de atenção vem primeiro');
    assert.equal(d.pulso.em_loja, 1);
    assert.equal(erroDe(() => t.campo.inicioSupervisor(t.promotor1, {})).status, 403);
    assert.equal(erroDe(() => t.campo.inicioSupervisor(t.admin, {})).status, 422);
    assert.equal(t.campo.inicioSupervisor(t.supervisor, { data: '2999-01-01' }).dia, d.hoje, 'dia futuro volta a hoje');
  } finally { t.fechar(); }
});

test('próxima ação do supervisor: uma só, pela ordem de prioridade', async () => {
  const { proximaAcaoSupervisor } = await import('../src/modulos/campo/regras.js');
  const base = { eh_hoje: true, hora: '10:00', pulso: { sem_inicio: 2 }, pendencias: [] };
  assert.equal(proximaAcaoSupervisor(base).titulo, '2 pessoas sem check-in');
  assert.equal(proximaAcaoSupervisor({ ...base, hora: '07:30' }).tom, 'ok');
  const validar = { chave: 'por_validar', total: 1, href: '/x' };
  assert.equal(proximaAcaoSupervisor({ ...base, pendencias: [{ chave: 'sem_checkout', total: 3, href: '/y' }, validar] }).titulo, 'Validar 1 evidência');
});


/** SDK falso em memória com o mesmo contrato do @vercel/blob (put/get privados). */
function sdkFalso() {
  const guardados = new Map();
  return {
    guardados,
    put: async (pathname, body, o) => {
      assert.equal(o.access, 'private');
      assert.equal(o.allowOverwrite, false);
      guardados.set(pathname, { body, mime: o.contentType });
    },
    get: async (pathname, o) => {
      assert.equal(o.access, 'private');
      const g = guardados.get(pathname);
      if (!g) return null;
      return { statusCode: 200, stream: new Response(g.body).body };
    },
  };
}

test('ficheiros no Vercel Blob: guardar, ler e isolamento por empresa', async () => {
  const t = ambiente();
  try {
    const sdk = sdkFalso();
    const arquivos = criarArquivos({ config: t.config, armazenamento: armazenamentoBlob('token-falso', sdk) });
    const { valor } = await arquivos.guardar(t.promotor1, JPEG);
    const [empresa, nome] = valor.slice(4).split('/');
    assert.ok(sdk.guardados.has(`arquivos/${empresa}/${nome}`));
    const lido = await arquivos.ler(t.gestor1, empresa, nome);
    assert.equal(lido.mime, 'image/jpeg');
    assert.equal(lido.bytes[0], 0xff);
    const outra = { ...t.gestor1, empresa_id: t.emp2.id };
    assert.equal((await erroDeAsync(() => arquivos.ler(outra, empresa, nome))).status, 404);
    assert.equal((await erroDeAsync(() => arquivos.ler(t.gestor1, empresa, 'inexistente.jpg'))).status, 404);
    assert.equal((await erroDeAsync(() => arquivos.guardar(t.promotor1, 'data:image/jpeg;base64,PGh0bWw+'))).status, 422);
  } finally { t.fechar(); }
});

test('T13g: prazo da ocorrência pelo SLA da prioridade, estado do prazo só do servidor, promotor não muda prazo nem responsável', async () => {
  const { slaHoras, prazoOcorrencia, prazoCheckDiario, statusPrazo } = await import('../src/modulos/campo/prazos.ts');
  assert.deepEqual(['CRITICA', 'ALTA', 'MEDIA', 'BAIXA', 'X'].map(slaHoras), [4, 48, 120, 168, 24]);
  const agora = new Date('2026-12-07T10:00:00Z');
  assert.equal(prazoOcorrencia(agora, 'CRITICA'), '2026-12-07T14:00:00.000Z');
  assert.equal(prazoCheckDiario(agora), '2026-12-07T17:00:00.000Z', 'hoje 18:00 de Luanda');
  assert.equal(prazoCheckDiario(new Date('2026-12-07T15:30:00Z')), '2026-12-08T11:00:00.000Z', 'após 16:00 locais → amanhã 12:00');
  assert.equal(statusPrazo(null, agora), null);
  assert.equal(statusPrazo('lixo', agora), null);
  assert.equal(statusPrazo('2026-12-07T09:00:00Z', agora), 'VENCIDO');
  assert.equal(statusPrazo('2026-12-08T10:00:00Z', agora), 'PROXIMO_VENCIMENTO');
  assert.equal(statusPrazo('2026-12-08T10:00:01Z', agora), 'NO_PRAZO');
  const t = cenario();
  try {
    const o = t.r.criar(t.promotor1, 'ocorrencias', { titulo: 'Ruptura', tipo: 'RUPTURA', prioridade: 'CRITICA', prazo: '2030-01-01T00:00:00Z', status_prazo: 'VENCIDO' });
    assert.ok(o.prazo && o.prazo < '2030', 'o promotor não escolhe o prazo');
    assert.equal(o.status_prazo, 'PROXIMO_VENCIMENTO');
    assert.throws(() => t.r.atualizar(t.promotor1, 'ocorrencias', o.id, { prazo: '2031-01-01T00:00:00Z' }));
    const s = t.r.atualizar(t.supervisor, 'ocorrencias', o.id, { prazo: '2020-01-01T00:00:00Z' });
    assert.equal(s.status_prazo, 'VENCIDO');
    const f = t.r.atualizar(t.supervisor, 'ocorrencias', o.id, { status: 'ENCERRADA' });
    assert.equal(f.status_prazo, null);
  } finally { t.fechar(); }
});

test('T13h: SLA configurável e responsável automático (supervisor da loja, senão o do promotor)', async () => {
  const { slaConfigurado, responsavelAutomatico } = await import('../src/modulos/campo/prazos.ts');
  const cfg = [
    { entidade: 'OCORRENCIA', categoria: 'VALIDADE', sla_horas: 10, ativo: 1, empresa_id: 'E' },
    { entidade: 'OCORRENCIA', prioridade: 'MEDIA', sla_horas: 30, ativo: 1, empresa_id: 'E' },
    { entidade: 'OCORRENCIA', prioridade: 'CRITICA', sla_horas: 99, ativo: 1, empresa_id: 'E' },
    { entidade: 'OCORRENCIA', prioridade: 'BAIXA', sla_horas: 5, ativo: 0, empresa_id: 'E' },
    { entidade: 'OCORRENCIA', prioridade: 'ALTA', sla_horas: 7, ativo: 1, empresa_id: 'OUTRA' },
  ];
  const q = (tipo, prioridade) => slaConfigurado(cfg, { entidade: 'OCORRENCIA', empresaId: 'E', tipo, prioridade });
  assert.equal(q('VALIDADE', 'MEDIA'), 10, 'regra por tipo vale mais do que por prioridade');
  assert.equal(q('RUPTURA', 'MEDIA'), 30, 'sem regra do tipo, vale a da prioridade');
  assert.equal(q('RUPTURA', 'CRITICA'), 4, 'crítica nunca passa de 4 h');
  assert.equal(q('RUPTURA', 'BAIXA'), 168, 'regra inativa é ignorada');
  assert.equal(q('RUPTURA', 'ALTA'), 48, 'regra de outra empresa é ignorada');
  const col = [{ id: 'S1', status: 'ATIVO' }, { id: 'S2', status: 'INATIVO' }, { id: 'S3', status: 'ATIVO', arquivado: 1 }, { id: 'S4', status: 'ATIVO' }];
  assert.equal(responsavelAutomatico({ supervisor_id: 'S1' }, { supervisor_id: 'S4' }, col), 'S1');
  assert.equal(responsavelAutomatico({ supervisor_id: 'S2' }, { supervisor_id: 'S4' }, col), 'S4', 'supervisor inativo passa à frente');
  assert.equal(responsavelAutomatico({ supervisor_id: 'S3' }, null, col), null, 'arquivado nunca é responsável');
  assert.equal(responsavelAutomatico(null, null, col), null);
  const chefes = [{ id: 'C9', funcao: 'SUPERVISOR', status: 'ATIVO' }, { id: 'C2', funcao: 'Supervisor de zona', status: 'ATIVO' }, { id: 'C1', funcao: 'SUPERVISOR', status: 'INATIVO' }, { id: 'P1', funcao: 'PROMOTOR', status: 'ATIVO' }];
  assert.equal(responsavelAutomatico(null, null, chefes), 'C2', 'sem supervisor direto, vale o primeiro supervisor ativo da empresa');
  assert.equal(responsavelAutomatico({ supervisor_id: 'P1' }, null, chefes), 'P1', 'o supervisor da loja ganha ao da empresa');
  assert.equal(responsavelAutomatico(null, null, [chefes[2], chefes[3]]), null, 'inativo e não-supervisor nunca');

  const t = cenario();
  try {
    const sup = t.r.criar(t.gestor1, 'colaboradores', { nome: 'Sofia Supervisora', funcao: 'SUPERVISOR' });
    const lojaS = t.r.criar(t.gestor1, 'lojas', { nome: 'Kero Viana', supervisor_id: sup.id });
    const regra = t.r.criar(t.gestor1, 'sla_config', { entidade: 'OCORRENCIA', categoria: 'RUPTURA', sla_horas: 2 });
    assert.equal(erroDe(() => t.r.criar(t.gestor1, 'sla_config', { entidade: 'OCORRENCIA', categoria: 'RUPTURA', sla_horas: 3 })).status, 422, 'regra repetida');
    assert.equal(erroDe(() => t.r.criar(t.gestor1, 'sla_config', { entidade: 'OCORRENCIA', sla_horas: 3 })).status, 422, 'sem tipo nem prioridade');
    assert.equal(erroDe(() => t.r.criar(t.gestor1, 'sla_config', { entidade: 'OCORRENCIA', prioridade: 'ALTA', sla_horas: 0 })).status, 422, 'horas ≥ 1');
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'sla_config', { entidade: 'OCORRENCIA', prioridade: 'ALTA', sla_horas: 5 })).status >= 400, 'promotor não configura SLA');
    const antes = Date.now();
    const o = t.r.criar(t.promotor1, 'ocorrencias', { titulo: 'Ruptura', tipo: 'RUPTURA', prioridade: 'MEDIA', loja_id: lojaS.id, responsavel_id: t.p2.id });
    assert.equal(o.responsavel_id, sup.id, 'o promotor não escolhe o responsável: vem do supervisor da loja');
    assert.equal(o.status, 'ATRIBUIDA');
    assert.ok(Math.abs(Date.parse(o.prazo) - antes - 2 * 3600000) < 60000, 'prazo pela regra de 2 h do tipo');
    t.r.atualizar(t.gestor1, 'sla_config', regra.id, { ativo: false });
    const o2 = t.r.criar(t.promotor1, 'ocorrencias', { titulo: 'Ruptura 2', tipo: 'RUPTURA', prioridade: 'MEDIA', loja_id: t.loja.id });
    assert.equal(o2.responsavel_id, sup.id, 'loja sem supervisor e promotor sem chefe: cai no supervisor ativo da empresa');
    assert.equal(o2.status, 'ATRIBUIDA');
    assert.ok(Math.abs(Date.parse(o2.prazo) - antes - 120 * 3600000) < 60000, 'regra inativa: SLA padrão da prioridade');
  } finally { t.fechar(); }
});

test('T13i: evidência exigida por tipo e validação do supervisor carimbada pelo servidor', async () => {
  const { evidenciaExigida, evidenciaEmFalta } = await import('../src/modulos/campo/prazos.ts');
  assert.deepEqual(evidenciaExigida('ATRASO'), ['DESCRICAO_ACAO']);
  assert.deepEqual(evidenciaExigida('QUALQUER'), ['FOTO', 'DESCRICAO_ACAO'], 'tipo desconhecido: foto e descrição');
  assert.deepEqual(Object.keys(evidenciaEmFalta('RUPTURA', {})), ['FOTO', 'DESCRICAO_ACAO', 'STOCK_ATUALIZADO', 'QUANTIDADE']);
  assert.deepEqual(evidenciaEmFalta('RUPTURA', { foto: 'x', descricao: 'y', stock: 0, quantidade: 0 }), {}, 'zero conta como preenchido');
  const t = cenario();
  try {
    const ruptura = t.r.criar(t.promotor1, 'ocorrencias', { titulo: 'Ruptura', tipo: 'RUPTURA' });
    // Sem os 4 itens da ruptura a evidência é recusada.
    assert.throws(() => t.r.atualizar(t.promotor1, 'ocorrencias', ruptura.id, { status: 'EVIDENCIA_ENVIADA', evidencia_descricao: 'Repus' }));
    assert.throws(() => t.r.atualizar(t.promotor1, 'ocorrencias', ruptura.id, { status: 'EVIDENCIA_ENVIADA', evidencia: "https://exemplo.ao/foto.jpg", evidencia_descricao: 'Repus', evidencia_stock: 10 }), 'falta a quantidade');
    const ok = t.r.atualizar(t.promotor1, 'ocorrencias', ruptura.id, { status: 'EVIDENCIA_ENVIADA', evidencia: "https://exemplo.ao/foto.jpg", evidencia_descricao: 'Repus', evidencia_stock: 10, evidencia_quantidade: 24 });
    assert.equal(ok.status, 'EVIDENCIA_ENVIADA');
    // Atraso só pede a descrição.
    const atraso = t.r.criar(t.promotor1, 'ocorrencias', { titulo: 'Atraso', tipo: 'ATRASO' });
    assert.equal(t.r.atualizar(t.promotor1, 'ocorrencias', atraso.id, { status: 'EVIDENCIA_ENVIADA', evidencia_descricao: 'Trânsito' }).status, 'EVIDENCIA_ENVIADA');
    // O promotor não valida; pedir correção exige o comentário do supervisor.
    assert.throws(() => t.r.atualizar(t.promotor1, 'ocorrencias', ruptura.id, { status: 'ENCERRADA' }));
    assert.throws(() => t.r.atualizar(t.supervisor, 'ocorrencias', ruptura.id, { status: 'CORRECAO_SOLICITADA' }));
    const c = t.r.atualizar(t.supervisor, 'ocorrencias', ruptura.id, { status: 'CORRECAO_SOLICITADA', comentario_gestor: 'Foto desfocada' });
    assert.equal(c.validada_por ?? null, null, 'pedir correção não valida');
    // Encerrar carimba quem e quando, a partir da sessão (valores enviados são ignorados).
    const e = t.r.atualizar(t.supervisor, 'ocorrencias', atraso.id, { status: 'ENCERRADA', validada_por: 'outro', validada_em: '2020-01-01T00:00:00Z' });
    assert.equal(e.validada_por, t.supervisor.id);
    assert.ok(e.validada_em && e.validada_em > '2026');
  } finally { t.fechar(); }
});

test('ocorrências: histórico de ações só do servidor', async () => {
  const t = cenario();
  try {
    const o = t.r.criar(t.promotor1, 'ocorrencias', { titulo: 'Ruptura', tipo: 'ATRASO', historico: '[{"acao":"falso"}]' });
    const h1 = JSON.parse(o.historico);
    assert.equal(h1.length, 1); assert.equal(h1[0].acao, 'CRIADA'); assert.equal(h1[0].por, t.promotor1.id);
    const e = t.r.atualizar(t.supervisor, 'ocorrencias', o.id, { status: 'ENCERRADA', historico: '[]' });
    const h2 = JSON.parse(e.historico);
    assert.equal(h2.length, 2); assert.equal(h2[1].por, t.supervisor.id); assert.match(h2[1].detalhe, /→ ENCERRADA/);
    const e2 = t.r.atualizar(t.supervisor, 'ocorrencias', o.id, { comentario_gestor: 'ok' });
    assert.equal(JSON.parse(e2.historico).length, 2, 'sem mudança de estado não acrescenta');
  } finally { t.fechar(); }
});

test('check diário: escolha_manual só do servidor (loja nunca visitada antes)', async () => {
  const t = cenario();
  try {
    const v1 = t.r.criar(t.promotor1, 'visitas', { loja_id: t.loja.id });
    const c1 = t.r.criar(t.promotor1, 'checks_diarios', { visita_id: v1.id, escolha_manual: false });
    assert.equal(c1.escolha_manual, true, 'primeira vez na loja: manual, valor do cliente ignorado');
    t.r.atualizar(t.promotor1, 'visitas', v1.id, { checkout_em: new Date(Date.now() + 30 * 60000).toISOString() });
    const v2 = t.r.criar(t.promotor1, 'visitas', { loja_id: t.loja.id });
    const c2 = t.r.criar(t.promotor1, 'checks_diarios', { visita_id: v2.id, escolha_manual: true });
    assert.equal(c2.escolha_manual, false, 'já visitou antes: não é manual');
    assert.equal(t.r.atualizar(t.promotor1, 'checks_diarios', c1.id, { escolha_manual: false }).escolha_manual, true, 'não se altera depois');
    const v3 = t.r.criar(t.promotor2, 'visitas', { loja_id: t.loja.id });
    assert.equal(t.r.criar(t.promotor2, 'checks_diarios', { visita_id: v3.id }).escolha_manual, true, 'outra pessoa: histórico é por pessoa');
  } finally { t.fechar(); }
});

test('atribuições a confirmar: nasce da ficha fora do histórico e a equipa decide uma só vez', () => {
  const t = cenario();
  try {
    const v1 = t.r.criar(t.promotor1, 'visitas', { loja_id: t.loja.id });
    const c1 = t.r.criar(t.promotor1, 'checks_diarios', { visita_id: v1.id });
    const fila = t.r.listar(t.supervisor, 'atribuicoes_confirmar', {}).itens;
    assert.equal(fila.length, 1, 'ficha fora do histórico entra na fila');
    const a = fila[0];
    assert.equal(a.status, 'PENDENTE');
    assert.equal(a.registro_id, c1.id);
    assert.equal(a.loja_nome, 'Kero Talatona');
    assert.equal(a.colaborador_id, t.p1.id);
    // Promotor lê a sua mas não decide nem cria; outro promotor não a vê.
    assert.equal(t.r.listar(t.promotor1, 'atribuicoes_confirmar', {}).itens.length, 1);
    assert.equal(t.r.listar(t.promotor2, 'atribuicoes_confirmar', {}).itens.length, 0);
    assert.equal(erroDe(() => t.r.atualizar(t.promotor1, 'atribuicoes_confirmar', a.id, { acao_tomada: 'ATRIBUIR_LOJA_PESSOA' })).status, 403);
    assert.equal(erroDe(() => t.r.criar(t.promotor1, 'atribuicoes_confirmar', { colaborador_id: t.p1.id, registro_id: 'x' })).status, 403);
    // Segunda visita (já há histórico): não entra na fila.
    t.r.atualizar(t.promotor1, 'visitas', v1.id, { checkout_em: new Date(Date.now() + 30 * 60000).toISOString() });
    const v2 = t.r.criar(t.promotor1, 'visitas', { loja_id: t.loja.id });
    t.r.criar(t.promotor1, 'checks_diarios', { visita_id: v2.id });
    assert.equal(t.r.listar(t.supervisor, 'atribuicoes_confirmar', {}).itens.length, 1);
    // Decisão: estado, quem e quando só do servidor; os campos de origem não mudam.
    const d = t.r.atualizar(t.supervisor, 'atribuicoes_confirmar', a.id, { acao_tomada: 'ATRIBUIR_LOJA_PESSOA', status: 'PENDENTE', confirmado_por: 'outro', loja_nome: 'Outra' });
    assert.equal(d.status, 'CONFIRMADA');
    assert.equal(d.confirmado_por, t.supervisor.id);
    assert.ok(d.confirmado_em);
    assert.equal(d.loja_nome, 'Kero Talatona');
    assert.equal(t.r.obter(t.gestor1, 'lojas', t.loja.id).promotor_id, t.p1.id, 'atribuir liga a loja à pessoa');
    // Decisão única.
    assert.equal(erroDe(() => t.r.atualizar(t.supervisor, 'atribuicoes_confirmar', a.id, { acao_tomada: 'CORRIGIR_REGISTO' })).status, 422);
  } finally { t.fechar(); }
});

test('atribuições a confirmar: corrigir marca CORRIGIDA e não mexe na loja', () => {
  const t = cenario();
  try {
    const v = t.r.criar(t.promotor1, 'visitas', { loja_id: t.loja.id });
    t.r.criar(t.promotor1, 'checks_diarios', { visita_id: v.id });
    const a = t.r.listar(t.supervisor, 'atribuicoes_confirmar', {}).itens[0];
    const d = t.r.atualizar(t.supervisor, 'atribuicoes_confirmar', a.id, { acao_tomada: 'CORRIGIR_REGISTO', nota: 'Loja errada' });
    assert.equal(d.status, 'CORRIGIDA');
    assert.equal(t.r.obter(t.gestor1, 'lojas', t.loja.id).promotor_id ?? null, null);
  } finally { t.fechar(); }
});

test('loja não listada: pedido de cadastro entra na fila sem loja e não se atribui', () => {
  const t = cenario();
  try {
    const v1 = t.r.criar(t.promotor1, 'visitas', { loja_id: t.loja.id });
    const c = t.r.criar(t.promotor1, 'checks_diarios', { visita_id: v1.id, loja_nao_listada_nome: '  Mini Mercado Zango  ' });
    assert.equal(c.loja_nao_listada_nome, 'Mini Mercado Zango');
    assert.equal(c.escolha_manual, true);
    assert.equal(t.r.atualizar(t.promotor1, 'checks_diarios', c.id, { loja_nao_listada_nome: 'Outra' }).loja_nao_listada_nome, 'Mini Mercado Zango', 'não muda depois');
    const a = t.r.listar(t.supervisor, 'atribuicoes_confirmar', {}).itens[0];
    assert.equal(a.loja_nao_listada, true);
    assert.equal(a.loja_nome, 'Mini Mercado Zango');
    assert.ok(!a.loja_id, 'sem loja cadastrada');
    assert.equal(erroDe(() => t.r.atualizar(t.supervisor, 'atribuicoes_confirmar', a.id, { acao_tomada: 'ATRIBUIR_LOJA_PESSOA' })).status, 422);
    assert.equal(t.r.atualizar(t.supervisor, 'atribuicoes_confirmar', a.id, { acao_tomada: 'MANTER_SEM_ATRIBUICAO' }).status, 'CONFIRMADA');
  } finally { t.fechar(); }
});

test('roteiros diários: o progresso vem das fichas concluídas do dia, uma vez por loja', () => {
  const t = cenario();
  try {
    const l2 = t.r.criar(t.gestor1, 'lojas', { nome: 'Kero Viana' });
    const v = t.r.criar(t.promotor1, 'visitas', { loja_id: t.loja.id });
    const c = t.r.criar(t.promotor1, 'checks_diarios', { visita_id: v.id });
    const rd = t.r.criar(t.gestor1, 'roteiros_diarios', { colaborador_id: t.p1.id, data: c.data, lojas_ids: JSON.stringify([t.loja.id, l2.id]) });
    assert.equal(rd.lojas_visitadas, 0, 'ficha pendente não conta');
    t.r.atualizar(t.promotor1, 'visitas', v.id, { checkout_em: new Date(Date.now() + 30 * 60000).toISOString() });
    t.r.atualizar(t.promotor1, 'checks_diarios', c.id, {});
    const a = t.r.obter(t.gestor1, 'roteiros_diarios', rd.id);
    assert.equal(a.lojas_visitadas, 1);
    assert.equal(a.status, 'em_andamento');
    const fora = t.r.criar(t.gestor1, 'lojas', { nome: 'Fora do roteiro' });
    const v2 = t.r.criar(t.promotor1, 'visitas', { loja_id: fora.id });
    const c2 = t.r.criar(t.promotor1, 'checks_diarios', { visita_id: v2.id });
    t.r.atualizar(t.promotor1, 'visitas', v2.id, { checkout_em: new Date(Date.now() + 30 * 60000).toISOString() });
    t.r.atualizar(t.promotor1, 'checks_diarios', c2.id, {});
    assert.equal(t.r.obter(t.gestor1, 'roteiros_diarios', rd.id).lojas_visitadas, 1, 'loja fora do roteiro não conta');
  } finally { t.fechar(); }
});

test('roteiros diários: só a gestão grava; total e estado calculados no servidor', () => {
  const t = cenario();
  try {
    const l2 = t.r.criar(t.gestor1, 'lojas', { nome: 'Kero Viana' });
    const base = { colaborador_id: t.p1.id, data: '2026-12-09', lojas_ids: JSON.stringify([t.loja.id, l2.id, t.loja.id]) };
    const rd = t.r.criar(t.gestor1, 'roteiros_diarios', { ...base, total_lojas: 99, status: 'concluido' });
    assert.equal(rd.total_lojas, 2, 'sem repetir; total do servidor');
    assert.equal(rd.status, 'pendente');
    assert.equal(t.r.atualizar(t.gestor1, 'roteiros_diarios', rd.id, { lojas_visitadas: 5, status: 'concluido' }).status, 'pendente', 'progresso só do servidor');
    assert.equal(erroDe(() => t.r.criar(t.gestor1, 'roteiros_diarios', base)).status, 422, 'um por colaborador e dia');
    assert.equal(erroDe(() => t.r.criar(t.gestor1, 'roteiros_diarios', { ...base, data: '2026-12-10', lojas_ids: 'lixo' })).status, 422);
    assert.equal(erroDe(() => t.r.criar(t.gestor1, 'roteiros_diarios', { ...base, data: '2026-12-12', lojas_ids: JSON.stringify(['inexistente']) })).status, 422, 'loja fora do escopo');
    assert.equal(t.r.listar(t.promotor1, 'roteiros_diarios', {}).itens.length, 1);
    assert.equal(t.r.listar(t.promotor2, 'roteiros_diarios', {}).itens.length, 0, 'só o seu');
    assert.equal(erroDe(() => t.r.criar(t.promotor1, 'roteiros_diarios', { ...base, data: '2026-12-11' })).status, 403);
  } finally { t.fechar(); }
});
