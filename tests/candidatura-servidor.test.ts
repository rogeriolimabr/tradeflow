// T40n — candidatura por vídeo ligada aos posts: travas do Base44 (próprio post, vídeo, tag, ponto, visita, uma por semana).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente } from './ajuda.js';

const AGORA = new Date().toISOString();
const HOJE = new Date(Date.now() + 3600000).toISOString().slice(0, 10); // dia em Luanda (UTC+1)
test('trava: candidatar vídeo exige post próprio com vídeo e tag, ponto e visita fechada hoje, e só uma por semana', () => {
  const t = ambiente();
  try {
    t.store.db.exec('PRAGMA foreign_keys = OFF');
    const base = { empresa_id: t.emp1.id, criado_em: AGORA, atualizado_em: AGORA, arquivado: 0, versao: 1 };
    const camp = t.registros.criar(t.gestor1, 'campanhas_gamificacao', { nome: 'Dica', tipo: 'VIDEO_DICA_OURO', cliente_id: t.emp1.id, data_inicio: '2020-01-01', data_fim: '2099-12-31', tag: '#dicaouro' });
    const post = (texto: string, extra: Record<string, string> = {}) => t.registros.criar(t.promotor1, 'posts_rede_social', { texto, ...extra }).id as string;
    const quer = (post_id: string) => t.organizacao.candidatarVideo(t.promotor1, { campanha_id: String(camp.id), post_id });
    const falha = (fn: () => unknown, estado: number) => assert.throws(fn, (e: Error & { status?: number }) => e.status === estado);
    const video = post('Minha dica #dicaouro', { link_externo: 'https://youtu.be/abc' });
    falha(() => quer(video), 403); // sem ponto
    t.store.inserir('presencas', { ...base, colaborador_id: t.promotor1.id, data: HOJE, status: 'PRESENTE' });
    falha(() => quer(video), 403); // sem visita fechada
    t.store.inserir('visitas', { ...base, colaborador_id: t.promotor1.id, data: HOJE, status: 'CONCLUIDA', loja_id: 'l1' });
    falha(() => quer(post('Só texto #dicaouro')), 400); // não é vídeo
    falha(() => quer(post('Sem tag', { link_externo: 'https://youtu.be/x' })), 400);
    const outro = t.registros.criar(t.gestor1, 'posts_rede_social', { texto: '#dicaouro', link_externo: 'https://youtu.be/y' }).id as string;
    falha(() => quer(outro), 403); // post de outra pessoa
    const ok = quer(video);
    assert.match(ok.semana, /^\d{4}-W\d{2}$/);
    const p = t.store.obter('participacoes_campanha', ok.participacao_id);
    assert.deepEqual([p?.status, p?.post_id, p?.colaborador_id, p?.votos], ['RECEBIDA', video, t.promotor1.id, 0]);
    falha(() => quer(post('Outro #dicaouro', { link_externo: 'https://youtu.be/z' })), 409); // uma por semana
    const de2 = { id: 'u-g2', nome: 'Gestor 2', papel: 'gestor', ativo: true, empresa_id: t.emp2.id };
    falha(() => t.organizacao.candidatarVideo(de2, { campanha_id: String(camp.id), post_id: video }), 404); // outra empresa
  } finally { t.fechar(); }
});
