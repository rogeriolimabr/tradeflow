// Check Diário (réplica parcial de CheckDiario do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { diferencaRelogioMin, relogioSuspeito, statusGeral, motivoNaoSelo, lojaPerfeita } from '../src/modulos/campo/checkdiario.ts';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
const FOTO = 'https://exemplo.ao/foto.jpg';

function cenario() {
  const t = ambiente();
  const { registros: r, gestor1 } = t;
  const p1 = r.criar(gestor1, 'colaboradores', { nome: 'Ana Promotora', funcao: 'PROMOTOR' });
  const p2 = r.criar(gestor1, 'colaboradores', { nome: 'Rui Promotor', funcao: 'PROMOTOR' });
  const loja = r.criar(gestor1, 'lojas', { nome: 'Kero Talatona' });
  const promotor1 = { ...t.promotor1, colaborador_id: p1.id };
  const promotor2 = { id: 'u-p2', nome: 'Promotor 2', papel: 'promotor', ativo: true, empresa_id: t.emp1.id, colaborador_id: p2.id };
  const visita = r.criar(promotor1, 'visitas', { loja_id: loja.id, checkin_lat: -8.93, checkin_lng: 13.1867, motivo_fora_raio: 'GPS fraco', distancia_loja_m: 0, dentro_raio: true });
  return { ...t, r, loja, promotor1, promotor2, p1, visita, base: { visita_id: visita.id } };
}

test('trava: regras puras — relógio, estado geral e motivo do selo', () => {
  assert.equal(diferencaRelogioMin('2026-12-07T10:07:00Z', '2026-12-07T10:00:00Z'), 7);
  assert.equal(diferencaRelogioMin(null, '2026-12-07T10:00:00Z'), null);
  assert.equal(diferencaRelogioMin('lixo', '2026-12-07T10:00:00Z'), null);
  assert.deepEqual([null, 5, -5, 6, -6].map(relogioSuspeito), [false, false, false, true, true]);
  assert.equal(statusGeral({ loja_fechada: true, tipo_preenchimento: 'SEM_INTERNET' }, true), 'LOJA_FECHADA');
  assert.equal(statusGeral({ tipo_preenchimento: 'SEM_CELULAR_FICHA_PAPEL' }, true), 'TRANSCRITO');
  assert.equal(statusGeral({ tipo_preenchimento: 'TENHO_CELULAR' }, false), 'PENDENTE');
  assert.equal(statusGeral({}, true), 'CONCLUIDO');
  const ok = { score: 100, rupturas: 0, avaliaveis: 3 };
  const fotos = { foto_antes: FOTO, foto_depois: FOTO };
  assert.equal(lojaPerfeita(fotos, ok), true);
  assert.equal(motivoNaoSelo(fotos, ok), null);
  assert.equal(lojaPerfeita({ ...fotos, foto_depois: 'PENDENTE_SUPERVISOR' }, ok), false);
  assert.equal(lojaPerfeita({ foto_depois: FOTO }, ok), false);
  assert.equal(lojaPerfeita(fotos, { ...ok, avaliaveis: 0 }), false);
  assert.equal(lojaPerfeita(fotos, { ...ok, score: 95 }), false);
  assert.equal(lojaPerfeita({ ...fotos, loja_fechada: true }, ok), false);
  assert.equal(motivoNaoSelo(fotos, { score: 80, rupturas: 2, avaliaveis: 2 }), '2 ruptura(s) detectada(s); score 80 (necessário 100)');
  assert.match(motivoNaoSelo({ foto_depois: FOTO }, ok) ?? '', /falta foto antes e depois/);
});

test('trava: loja, colaborador e data vêm da visita; visita de outra pessoa é recusada', () => {
  const t = cenario();
  try {
    const outra = t.r.criar(t.gestor1, 'lojas', { nome: 'Outra' });
    const c = t.r.criar(t.promotor1, 'checks_diarios', { ...t.base, loja_id: outra.id, data: '2020-01-01' });
    assert.equal(c.loja_id, t.loja.id);
    assert.equal(c.colaborador_id, t.p1.id);
    assert.equal(c.data, t.visita.data);
    assert.ok(erroDe(() => t.r.criar(t.promotor2, 'checks_diarios', t.base)).detalhes.erros.visita_id);
  } finally { t.fechar(); }
});

test('trava: uma ficha por visita; reenvio com o mesmo client_id não duplica; a visita não muda', () => {
  const t = cenario();
  try {
    const c = t.r.criar(t.promotor1, 'checks_diarios', { ...t.base, client_id: 'op-1' });
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'checks_diarios', t.base)));
    assert.equal(t.r.listar(t.promotor1, 'checks_diarios').total, 1);
    const v2 = t.r.criar(t.promotor2, 'visitas', { loja_id: t.loja.id, checkin_lat: -8.93, checkin_lng: 13.1867, motivo_fora_raio: 'x', distancia_loja_m: 0, dentro_raio: true });
    assert.match(erroDe(() => t.r.atualizar(t.promotor1, 'checks_diarios', c.id, { visita_id: v2.id })).detalhes.erros.visita_id ?? '', /não se altera/);
  } finally { t.fechar(); }
});

test('trava: sem telemóvel exige foto+supervisor ou código da ficha; loja fechada exige motivo', () => {
  const t = cenario();
  try {
    const e1 = erroDe(() => t.r.criar(t.promotor1, 'checks_diarios', { ...t.base, tipo_preenchimento: 'SEM_CELULAR_FOTO_SUPERVISOR' })).detalhes.erros;
    assert.ok(e1.supervisor_foto_nome && e1.foto_prova);
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'checks_diarios', { ...t.base, tipo_preenchimento: 'SEM_CELULAR_FICHA_PAPEL' })).detalhes.erros.codigo_ficha);
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'checks_diarios', { ...t.base, loja_fechada: true })).detalhes.erros.motivo_fechada);
    const c = t.r.criar(t.promotor1, 'checks_diarios', { ...t.base, tipo_preenchimento: 'SEM_CELULAR_FICHA_PAPEL', codigo_ficha: 'F-001' });
    assert.equal(c.status_geral, 'TRANSCRITO');
    assert.equal(t.r.atualizar(t.promotor1, 'checks_diarios', c.id, { loja_fechada: true, motivo_fechada: 'Loja encerrada' }).status_geral, 'LOJA_FECHADA');
  } finally { t.fechar(); }
});

test('trava: alternativa do gerente exige a prova correspondente', () => {
  const t = cenario();
  try {
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'checks_diarios', { ...t.base, checkout_gerente_alt: 'ASSINATURA' })).detalhes.erros.assinatura_gerente);
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'checks_diarios', { ...t.base, checkout_gerente_alt: 'FOTO_REPOSITOR' })).detalhes.erros.foto_prova);
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'checks_diarios', { ...t.base, checkout_gerente_alt: 'JUSTIFICATIVA' })).detalhes.erros.descricao);
    assert.ok(t.r.criar(t.promotor1, 'checks_diarios', { ...t.base, checkout_gerente_alt: 'ASSINATURA', assinatura_gerente: 'Sr. Paulo' }));
  } finally { t.fechar(); }
});

test('trava: o relógio é medido no servidor na criação e nunca é sobrescrito; estado e motivo do selo são calculados', () => {
  const t = cenario();
  try {
    const hora = new Date(Date.now() + 20 * 60000).toISOString();
    const c = t.r.criar(t.promotor1, 'checks_diarios', { ...t.base, timestamp_dispositivo: hora, diff_dispositivo_servidor_min: 0, status_geral: 'CONCLUIDO', motivo_nao_selo: 'nada' });
    assert.ok(Math.abs(Number(c.diff_dispositivo_servidor_min) - 20) <= 1);
    assert.equal(c.status_geral, 'PENDENTE', 'visita sem check-out');
    assert.match(String(c.motivo_nao_selo), /falta foto antes e depois/);
    const e = t.r.atualizar(t.promotor1, 'checks_diarios', c.id, { timestamp_dispositivo: new Date().toISOString(), diff_dispositivo_servidor_min: 0, foto_antes: FOTO, foto_depois: FOTO });
    assert.equal(e.timestamp_dispositivo, hora);
    assert.ok(Math.abs(Number(e.diff_dispositivo_servidor_min) - 20) <= 1);
    assert.equal(e.loja_perfeita, false, 'sem itens avaliáveis não há selo');
  } finally { t.fechar(); }
});

test('trava: horas à mão só pela equipa; o promotor só vê as suas fichas; sem ficha não grava; cliente só lê', () => {
  const t = cenario();
  try {
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'checks_diarios', { ...t.base, hora_manual: true })).detalhes.erros.hora_manual);
    const c = t.r.criar(t.promotor1, 'checks_diarios', { ...t.base, colaborador_id: t.promotor2.colaborador_id });
    assert.equal(c.colaborador_id, t.p1.id);
    assert.equal(t.r.listar(t.promotor2, 'checks_diarios').total, 0);
    assert.match(erroDe(() => t.r.criar({ ...t.promotor1, colaborador_id: null }, 'checks_diarios', t.base)).detalhes.erros.colaborador_id ?? '', /ficha de colaborador/);
    const cliente = { id: 'u-c', nome: 'Cliente', papel: 'cliente', ativo: true, empresa_id: t.emp1.id };
    assert.ok(erroDe(() => t.r.criar(cliente, 'checks_diarios', t.base)));
    assert.equal(t.r.listar(cliente, 'checks_diarios').total, 1);
  } finally { t.fechar(); }
});

test('trava: score, rupturas e duração calculados no servidor a partir dos itens; loja fechada = 50', async () => {
  const { scoreDaFicha, duracaoMinutos } = await import('../src/modulos/campo/checkdiario.ts');
  assert.equal(duracaoMinutos('08:00', '10:30'), 150);
  assert.equal(duracaoMinutos('23:00', '01:00'), 120);
  assert.equal(duracaoMinutos('', '10:00'), 0);
  assert.deepEqual(scoreDaFicha({ loja_fechada: true }, true, []), { score: 50, rupturas: 0 });
  const t = cenario();
  try {
    const c = t.r.criar(t.promotor1, 'checks_diarios', { ...t.base, score_visita: 99, hora_chegada: '08:00', hora_saida: '09:00', foto_fachada: FOTO, foto_depois: FOTO });
    // GPS 15 + fachada 15 + stock 20 (sem itens) + 20 + depois 10 + saída 10 = 90
    assert.equal(c.score_visita, 90);
    assert.equal(c.duracao_minutos, 60);
    t.r.criar(t.promotor1, 'check_itens', { check_diario_id: c.id, produto: 'Leite', estoque_qtd: 0, frente: 0 });
    t.r.criar(t.promotor1, 'check_itens', { check_diario_id: c.id, produto: 'Arroz', estoque_qtd: 9, frente: 2, validade: '2000-01-01' });
    const depois = t.r.listar(t.promotor1, 'checks_diarios').itens.find((x) => x.id === c.id)!;
    assert.equal(depois.rupturas, 2);
    assert.equal(depois.score_visita, 80, 'perde 2 × 5 pontos');
  } finally { t.fechar(); }
});

test('trava: selo Loja Perfeita só com itens sem ruptura, score 100 e fotos antes/depois; ruptura tira o selo', () => {
  const t = cenario();
  try {
    const c = t.r.criar(t.promotor1, 'checks_diarios', { ...t.base, hora_chegada: '08:00', hora_saida: '09:00', foto_fachada: FOTO, foto_antes: FOTO, foto_depois: FOTO, foto_ponto_extra: FOTO, loja_perfeita: true });
    assert.equal(c.loja_perfeita, false, 'o cliente não decide o selo');
    t.r.criar(t.promotor1, 'check_itens', { check_diario_id: c.id, produto: 'Leite', estoque_qtd: 9, frente: 2 });
    const bom = t.r.listar(t.promotor1, 'checks_diarios').itens.find((x) => x.id === c.id)!;
    assert.equal(bom.score_visita, 100);
    assert.equal(bom.loja_perfeita, true);
    assert.equal(bom.motivo_nao_selo ?? null, null);
    t.r.criar(t.promotor1, 'check_itens', { check_diario_id: c.id, produto: 'Arroz', estoque_qtd: 9, frente: 2, validade: '2000-01-01' });
    const mau = t.r.listar(t.promotor1, 'checks_diarios').itens.find((x) => x.id === c.id)!;
    assert.equal(mau.loja_perfeita, false);
    assert.match(String(mau.motivo_nao_selo), /1 ruptura\(s\) detectada\(s\); score 95/);
  } finally { t.fechar(); }
});

test('trava: foto pendente do supervisor só do servidor; app_versao só na criação', () => {
  const t = cenario();
  try {
    const c = t.r.criar(t.promotor1, 'checks_diarios', { ...t.base, foto_fachada: 'PENDENTE_SUPERVISOR', foto_pendente_supervisor: false, app_versao: '1.0.0' });
    assert.equal(c.foto_pendente_supervisor, true);
    assert.equal(c.app_versao, '1.0.0');
    const u = t.r.atualizar(t.promotor1, 'checks_diarios', c.id, { foto_fachada: FOTO, foto_pendente_supervisor: true, app_versao: '9.9.9' });
    assert.equal(u.foto_pendente_supervisor, false);
    assert.equal(u.app_versao, '1.0.0');
  } finally { t.fechar(); }
});

test('trava: evidência offline perdida é marca da app e limpa-se ao sincronizar uma foto real', () => {
  const t = cenario();
  try {
    const c = t.r.criar(t.promotor1, 'checks_diarios', { ...t.base, evidencia_offline_perdida: true });
    assert.equal(c.evidencia_offline_perdida, true);
    const m = t.r.atualizar(t.promotor1, 'checks_diarios', c.id, { observacao: 'x' });
    assert.equal(m.evidencia_offline_perdida, true);
    const u = t.r.atualizar(t.promotor1, 'checks_diarios', c.id, { foto_fachada: FOTO });
    assert.equal(u.evidencia_offline_perdida, false);
  } finally { t.fechar(); }
});

test('trava: a ficha deriva a ação pela loja e data só na criação (sem ação = vazio, valor do cliente ignorado)', () => {
  const c = cenario();
  try {
    const data = String(c.visita.data);
    const a = c.r.criar(c.gestor1, 'acoes_campo', { nome: 'Natal Kero', status: 'ativa', data_inicio: data, data_fim: data, lojas_ids: JSON.stringify([c.loja.id]) });
    const ficha = c.r.criar(c.promotor1, 'checks_diarios', { ...c.base, acao_id: 'falsa' });
    assert.equal(ficha.acao_id, a.id);
    c.r.atualizar(c.gestor1, 'acoes_campo', a.id, { status: 'concluida' });
    const editada = c.r.atualizar(c.promotor1, 'checks_diarios', ficha.id, { observacao: 'ok', acao_id: null });
    assert.equal(editada.acao_id, a.id, 'depois de criada não muda');
    const outra = c.r.criar(c.gestor1, 'lojas', { nome: 'Shoprite Belas' });
    const v2 = c.r.criar(c.promotor2, 'visitas', { loja_id: outra.id, checkin_lat: -8.93, checkin_lng: 13.1867, motivo_fora_raio: 'GPS fraco', distancia_loja_m: 0, dentro_raio: true });
    assert.equal(c.r.criar(c.promotor2, 'checks_diarios', { visita_id: v2.id }).acao_id ?? null, null);
  } finally { c.fechar(); }
});
