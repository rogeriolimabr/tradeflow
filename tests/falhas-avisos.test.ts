// Falhas de stock e avisos de atenção (FalhaGuardarStock e AvisoAtencao do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
const amanha = () => new Date(Date.now() + 86_400_000).toISOString();

function cenario() {
  const t = ambiente();
  const p = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana Promotora', funcao: 'PROMOTOR' });
  const promotor = { ...t.promotor1, colaborador_id: p.id };
  return { ...t, r: t.registros, promotor };
}

test('trava: a falha precisa de motivo; protocolo, hora e autor vêm do servidor', () => {
  const t = cenario();
  assert.ok(erroDe(() => t.r.criar(t.promotor, 'falhas_stock', { etapa: 'ITEMS' })).detalhes.erros.motivo);
  const f = t.r.criar(t.promotor, 'falhas_stock', { motivo: 'Sem rede', etapa: 'BULK_CREATE', protocolo_codigo: 'FALSO', usuario_nome: 'Outro' });
  assert.match(String(f.protocolo_codigo), /^FGS-\d{8}-[0-9A-F]{6}$/);
  assert.equal(f.usuario_nome, 'Promotor 1');
  assert.equal(f.colaborador_id, t.promotor.colaborador_id);
  t.fechar();
});

test('trava: o campo não abre a falha já resolvida nem a resolve; a equipa resolve e fica o responsável', () => {
  const t = cenario();
  const f = t.r.criar(t.promotor, 'falhas_stock', { motivo: 'Sem rede', resolvido: true, status_sincronizacao: 'SINCRONIZADO' });
  assert.equal(f.resolvido, false);
  assert.equal(f.status_sincronizacao, 'PENDENTE');
  assert.equal(erroDe(() => t.r.atualizar(t.promotor, 'falhas_stock', String(f.id), { resolvido: true })).status, 403);
  const r = t.r.atualizar(t.gestor1, 'falhas_stock', String(f.id), { resolvido: true });
  assert.equal(r.status_sincronizacao, 'SINCRONIZADO');
  assert.equal(r.responsavel_nome, 'Gestor 1');
  t.fechar();
});

test('trava: o aviso urgente liga o bloqueio; vencimento exige o vencimento; só a gestão cria', () => {
  const t = cenario();
  const a = t.r.criar(t.gestor1, 'avisos_atencao', { titulo: 'Atenção', tipo: 'URGENTE', urgente: false, total_assinaturas: 9 });
  assert.equal(a.urgente, true);
  assert.equal(a.total_assinaturas, 0);
  assert.ok(erroDe(() => t.r.criar(t.gestor1, 'avisos_atencao', { titulo: 'V', tipo: 'VENCIMENTO' })).detalhes.erros.vencimento_id);
  assert.equal(erroDe(() => t.r.criar(t.promotor, 'avisos_atencao', { titulo: 'X', tipo: 'AVISO_GERAL' })).status, 403);
  t.fechar();
});

test('trava: rota interna, cor hexadecimal e expiração no futuro', () => {
  const t = cenario();
  const base = { titulo: 'Aviso', tipo: 'AVISO_GERAL' };
  assert.ok(erroDe(() => t.r.criar(t.gestor1, 'avisos_atencao', { ...base, link_rota: '//mau.com' })).detalhes.erros.link_rota);
  assert.ok(erroDe(() => t.r.criar(t.gestor1, 'avisos_atencao', { ...base, cor_acento: 'vermelho' })).detalhes.erros.cor_acento);
  assert.ok(erroDe(() => t.r.criar(t.gestor1, 'avisos_atencao', { ...base, data_expiracao: '2020-01-01T00:00:00.000Z' })).detalhes.erros.data_expiracao);
  t.fechar();
});

test('trava: o campo só vê avisos ativos e não expirados', () => {
  const t = cenario();
  t.r.criar(t.gestor1, 'avisos_atencao', { titulo: 'Visível', tipo: 'AVISO_GERAL', data_expiracao: amanha() });
  t.r.criar(t.gestor1, 'avisos_atencao', { titulo: 'Inativo', tipo: 'AVISO_GERAL', ativo: false });
  const titulos = t.r.listar(t.promotor, 'avisos_atencao', {}).itens.map((x) => x.titulo);
  assert.deepEqual(titulos, ['Visível']);
  assert.equal(t.r.listar(t.gestor1, 'avisos_atencao', {}).itens.length, 2);
  t.fechar();
});
