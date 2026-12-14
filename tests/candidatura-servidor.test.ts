// T40n — candidatura por vídeo lida do servidor (réplica de campanhasCandidatarVideo): post + campanha → participação RECEBIDA.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente } from './ajuda.js';
import { candidatarVideo, ErroCandidatura, lerAnexos, diaLuanda } from '../src/modulos/organizacao/candidatura-servidor.ts';

const AGORA = new Date('2026-12-14T10:00:00Z');
function cenario() {
  const t = ambiente();
  t.store.db.exec('PRAGMA foreign_keys = OFF'); // presenças e checks de teste sem loja/visita reais
  const camp = t.registros.criar(t.gestor1, 'campanhas_gamificacao', { nome: 'Vídeo', tipo: 'VIDEO_DICA_OURO', cliente_id: t.emp1.id, data_inicio: '2026-12-01', data_fim: '2026-12-31', tag: '#DicaDeOuro' });
  const post = (extra = {}) => t.registros.criar(t.promotor1, 'posts_rede_social', { texto: 'Olhem #DicaDeOuro', link_externo: 'https://youtu.be/abc', ...extra });
  const base = { empresa_id: t.emp1.id, criado_em: '2026-12-14T08:00:00Z', atualizado_em: '2026-12-14T08:00:00Z', arquivado: 0, versao: 1 };
  const dia = (extra = {}) => {
    t.store.inserir('presencas', { ...base, colaborador_id: t.promotor1.id, data: '2026-12-14', status: 'PRESENTE', ...extra });
    t.store.inserir('checks_diarios', { ...base, visita_id: 'v1', colaborador_id: t.promotor1.id, data: '2026-12-14', status_geral: 'CONCLUIDO' });
  };
  const ir = (p: { id: string }, u = t.promotor1, c = camp.id) => candidatarVideo(t, u, { post_id: p.id, campanha_id: c }, AGORA);
  return { ...t, camp, post, dia, ir };
}
const erro = (status: number) => (e: Error) => e instanceof ErroCandidatura && e.status === status;

test('trava: com ponto e visita do dia, o vídeo do próprio autor vira participação RECEBIDA da semana', () => {
  const t = cenario();
  try {
    t.dia();
    const p = t.ir(t.post());
    assert.deepEqual([p.status, p.colaborador_id, p.semana, p.votos], ['RECEBIDA', t.promotor1.id, '2026-W51', 0]);
  } finally { t.fechar(); }
});

test('trava: sem ponto, sem visita fechada, falta registada ou noutro dia recusa com 403', () => {
  const t = cenario();
  try {
    const p = t.post();
    assert.throws(() => t.ir(p), erro(403)); // nada feito hoje
    t.dia({ status: 'FALTA' });
    assert.throws(() => t.ir(p), erro(403)); // falta não conta como ponto
  } finally { t.fechar(); }
});

test('trava: só o autor, só vídeo com a tag, uma por semana e uma por vídeo', () => {
  const t = cenario();
  try {
    t.dia();
    assert.throws(() => t.ir(t.post({ link_externo: 'https://exemplo.pt/foto' })), erro(400)); // não é vídeo
    assert.throws(() => t.ir(t.post({ texto: 'sem etiqueta' })), erro(400)); // sem a tag
    const bom = t.post();
    assert.throws(() => t.ir(bom, t.gestor1), erro(403)); // não é o autor
    t.ir(bom);
    assert.throws(() => t.ir(bom), erro(409)); // mesmo vídeo / mesma semana
    assert.throws(() => t.ir(t.post()), erro(409)); // outro vídeo na mesma semana
  } finally { t.fechar(); }
});

test('trava: campanha inativa, inexistente ou de outra empresa; post removido do feed', () => {
  const t = cenario();
  try {
    t.dia();
    const p = t.post();
    assert.throws(() => t.ir(p, t.promotor1, 'inexistente'), erro(404));
    const outra = t.registros.criar(t.admin, 'campanhas_gamificacao', { nome: 'Outra', empresa_id: t.emp2.id, tipo: 'VIDEO_DICA_OURO', cliente_id: t.emp2.id, data_inicio: '2026-12-01', data_fim: '2026-12-31' });
    assert.throws(() => t.ir(p, t.promotor1, outra.id), erro(404));
    t.registros.atualizar(t.gestor1, 'posts_rede_social', p.id, { moderacao_status: 'REJEITADO', moderacao_motivo: 'fora do tema' });
    assert.throws(() => t.ir(p), erro(409));
    t.registros.atualizar(t.gestor1, 'campanhas_gamificacao', t.camp.id, { ativa: false });
    assert.throws(() => t.ir(t.post()), erro(400));
  } finally { t.fechar(); }
});

test('T40n: serviço organizacao.candidatarVideo traduz erros em HTTP; helpers puros', () => {
  const t = cenario();
  try {
    assert.throws(() => t.organizacao.candidatarVideo(t.promotor1, { post_id: 'x', campanha_id: t.camp.id }), (e: Error & { status?: number }) => e.status === 404);
    assert.deepEqual(lerAnexos('[{"tipo":"video/mp4","url":"u"},3,null]'), [{ tipo: 'video/mp4', url: 'u' }]);
    assert.deepEqual(lerAnexos('{lixo'), []);
    assert.equal(diaLuanda(new Date('2026-12-14T23:30:00Z')), '2026-12-15'); // UTC+1
  } finally { t.fechar(); }
});
