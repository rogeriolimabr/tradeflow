// TV TradeFlow (CanalTVTradeFlow / ConteudoTVCowbell / AnuncioTVCowbell): regras puras e travas do servidor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { duracaoSessaoTv, anuncioNaJanela, corValida, enderecoValido, errosAnuncioTv, errosCanalTv, errosConteudoTv, lerVantagensTv, mesmoNomeCanal } from '../src/modulos/campo/tv.ts';

type ErroApi = { status: number; detalhes?: { erros?: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('regras puras da TV: cores, endereços, canal, conteúdo, anúncio e janela', () => {
  assert.ok(corValida('#C8102E') && corValida('#fff') && !corValida('C8102E') && !corValida('#12345'));
  assert.ok(enderecoValido('https://x.pt/a.mp4') && enderecoValido('arq:e1/a.mp4') && !enderecoValido('http://x.pt/a') && !enderecoValido('javascript:alert(1)'));
  assert.ok(mesmoNomeCanal(' Cowbell 30 Anos ', 'cowbell 30 anos'));
  assert.deepEqual(errosCanalTv({ nome: 'A', corPrincipal: '', corDestaque: '#D4AF37', enderecos: {} }), {});
  assert.ok(errosCanalTv({ nome: ' ', corPrincipal: 'azul', corDestaque: '', enderecos: { logo_url: 'ftp://x' } }).nome);
  assert.ok(errosCanalTv({ nome: 'A', corPrincipal: 'azul', corDestaque: '', enderecos: { logo_url: 'ftp://x' } }).cor_principal);
  assert.deepEqual(lerVantagensTv('["a"," b "]'), ['a', 'b']);
  assert.equal(lerVantagensTv('["a",""]'), null);
  assert.equal(lerVantagensTv('{"a":1}'), null);
  const base = { categoria: 'EPISODIO', canal: 'C', duracao: 0, origem: 'ADMIN', enderecos: {}, vantagens: [] as string[] | null };
  assert.deepEqual(errosConteudoTv(base), {});
  assert.deepEqual(errosConteudoTv({ ...base, categoria: 'INSTITUCIONAL', canal: '' }), {});
  assert.ok(errosConteudoTv({ ...base, canal: '' }).canal);
  assert.ok(errosConteudoTv({ ...base, categoria: 'X' }).categoria);
  assert.ok(errosConteudoTv({ ...base, duracao: -1 }).duracao);
  assert.ok(errosConteudoTv({ ...base, origem: 'OUTRA' }).origem_video);
  assert.ok(errosConteudoTv({ ...base, enderecos: { url_video: 'http://x' } }).url_video);
  const ad = { titulo: 'T', mensagem: 'M', tipo: 'info', exibeDe: '2026-12-01', exibeAte: '2026-12-31', enderecos: {} };
  assert.deepEqual(errosAnuncioTv(ad), {});
  assert.ok(errosAnuncioTv({ ...ad, exibeAte: '2026-11-30' }).exibe_ate);
  assert.ok(errosAnuncioTv({ ...ad, tipo: 'x', titulo: '' }).tipo);
  assert.ok(anuncioNaJanela({ ativo: true, exibeDe: '', exibeAte: '' }, '2026-12-14'));
  assert.ok(!anuncioNaJanela({ ativo: false, exibeDe: '', exibeAte: '' }, '2026-12-14'));
  assert.ok(!anuncioNaJanela({ ativo: true, exibeDe: '2026-12-15', exibeAte: '' }, '2026-12-14'));
  assert.ok(!anuncioNaJanela({ ativo: true, exibeDe: '', exibeAte: '2026-12-13' }, '2026-12-14'));
});

test('trava: canal só da gestão, nome único, cores válidas, nome fixo com conteúdos', () => {
  const t = ambiente();
  try {
    const canal = t.registros.criar(t.gestor1, 'canais_tv', { nome: 'Cowbell 30 Anos', cor_principal: '#C8102E' });
    assert.equal(canal.nome, 'Cowbell 30 Anos');
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'canais_tv', { nome: 'Outro' })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'canais_tv', { nome: ' cowbell 30 anos ' })).detalhes?.erros?.nome);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'canais_tv', { nome: 'Cores', cor_principal: 'vermelho' })).detalhes?.erros?.cor_principal);
    t.registros.atualizar(t.gestor1, 'canais_tv', canal.id, { nome: 'Cowbell 31 Anos' });
    t.registros.criar(t.gestor1, 'conteudos_tv', { canal: 'Cowbell 31 Anos', categoria: 'EPISODIO', titulo: 'Ep. 1' });
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'canais_tv', canal.id, { nome: 'Cowbell 32 Anos' })).detalhes?.erros?.nome);
    assert.equal(t.registros.atualizar(t.gestor1, 'canais_tv', canal.id, { ordem: 3 }).ordem, 3);
  } finally { t.fechar(); }
});

test('trava: conteúdo da TV — canal existente, envio da promotora pendente e inativo, aprovação só da supervisão', () => {
  const t = ambiente();
  try {
    const sup = { id: 'u-s1', nome: 'Sup 1', papel: 'supervisor', ativo: true, empresa_id: t.emp1.id };
    t.registros.criar(t.gestor1, 'canais_tv', { nome: 'Canal A' });
    const c = t.registros.criar(t.gestor1, 'conteudos_tv', { canal: 'Canal A', categoria: 'COMMERCIAL', produto_nome: 'Café', produto_vantagens_json: '[" Sabor "]', titulo: 'Spot' });
    assert.equal(c.ativo, true); assert.equal(c.criado_por_nome, 'Gestor 1'); assert.equal(c.produto_vantagens_json, '["Sabor"]');
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'conteudos_tv', { canal: 'Nada', categoria: 'EPISODIO' })).detalhes?.erros?.canal);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'conteudos_tv', { categoria: 'EPISODIO' })).detalhes?.erros?.canal);
    assert.equal(t.registros.criar(t.gestor1, 'conteudos_tv', { categoria: 'INSTITUCIONAL', titulo: 'Marca' }).canal, '');
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'conteudos_tv', { canal: 'Canal A', categoria: 'EPISODIO', url_video: 'http://x/v.mp4' })).detalhes?.erros?.url_video);
    // promotora: só envia; nasce pendente e inativo, sem destaque, origem do terreno
    const p = t.registros.criar(t.promotor1, 'conteudos_tv', { canal: 'Canal A', categoria: 'EPISODIO', origem_video: 'GRAVACAO', url_video: 'https://x.pt/v.mp4', ativo: true, destaque: true, pendente_aprovacao: false });
    assert.equal(p.pendente_aprovacao, true); assert.equal(p.ativo, false); assert.equal(p.destaque, false); assert.equal(p.criado_por_nome, 'Promotor 1');
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'conteudos_tv', { canal: 'Canal A', categoria: 'EPISODIO', origem_video: 'ADMIN' })).detalhes?.erros?.origem_video);
    assert.ok(erroDe(() => t.registros.atualizar(t.promotor1, 'conteudos_tv', p.id, { titulo: 'x' })).status >= 400);
    // pendente ⇒ nunca ativo, mesmo pela supervisão
    assert.equal(t.registros.atualizar(sup, 'conteudos_tv', p.id, { ativo: true }).ativo, false);
    // aprovar: pendente deixa de ser verdadeiro e o conteúdo fica ativo
    const ok = t.registros.atualizar(sup, 'conteudos_tv', p.id, { pendente_aprovacao: false });
    assert.equal(ok.pendente_aprovacao, false); assert.equal(ok.ativo, true);
  } finally { t.fechar(); }
});

test('trava: anúncio da TV só da gestão, janela de datas válida, autor do servidor', () => {
  const t = ambiente();
  try {
    const a = t.registros.criar(t.gestor1, 'anuncios_tv', { titulo: ' Aviso ', mensagem: 'Texto', tipo: 'alerta', exibe_de: '2026-12-01', exibe_ate: '2026-12-31', criado_por_nome: 'Outro' });
    assert.equal(a.titulo, 'Aviso'); assert.equal(a.criado_por_nome, 'Gestor 1');
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'anuncios_tv', { titulo: 'X', mensagem: 'Y', tipo: 'info' })).status >= 400);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'anuncios_tv', { titulo: 'X', mensagem: 'Y', tipo: 'info', exibe_de: '2026-12-10', exibe_ate: '2026-12-01' })).detalhes?.erros?.exibe_ate);
    assert.ok(erroDe(() => t.registros.criar(t.gestor1, 'anuncios_tv', { titulo: 'X', mensagem: 'Y', tipo: 'info', link: 'http://x' })).detalhes?.erros?.link);
    assert.equal(t.registros.atualizar(t.gestor1, 'anuncios_tv', a.id, { ativo: false }).ativo, false);
  } finally { t.fechar(); }
});

test('trava: curtida da TV — uma por pessoa e conteúdo, dados do servidor, só o autor retira', () => {
  const t = ambiente();
  try {
    t.registros.criar(t.gestor1, 'canais_tv', { nome: 'Canal A' });
    const c = t.registros.criar(t.gestor1, 'conteudos_tv', { canal: 'Canal A', categoria: 'COMMERCIAL', titulo: 'Spot' });
    const pend = t.registros.criar(t.promotor1, 'conteudos_tv', { canal: 'Canal A', categoria: 'EPISODIO', origem_video: 'GALERIA' });
    const l = t.registros.criar(t.promotor1, 'curtidas_tv', { conteudo_id: c.id, user_nome: 'Outro', categoria: 'X' });
    assert.equal(l.user_id, 'u-p1'); assert.equal(l.user_nome, 'Promotor 1'); assert.equal(l.categoria, 'COMMERCIAL');
    assert.equal(erroDe(() => t.registros.criar(t.promotor1, 'curtidas_tv', { conteudo_id: c.id })).status, 409);
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'curtidas_tv', { conteudo_id: pend.id })).detalhes?.erros?.conteudo_id);
    assert.ok(erroDe(() => t.registros.criar(t.promotor1, 'curtidas_tv', { conteudo_id: 'nada' })).detalhes?.erros?.conteudo_id);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'curtidas_tv', l.id, { categoria: 'Y' })).status >= 400);
    t.registros.arquivar(t.promotor1, 'curtidas_tv', l.id);
    assert.ok(t.registros.criar(t.promotor1, 'curtidas_tv', { conteudo_id: c.id }).id);
  } finally { t.fechar(); }
});

test('trava: sessão da TV — nasce ativa, heartbeat, encerra com duração, não reabre', () => {
  assert.equal(duracaoSessaoTv('2026-12-14T10:00:00Z', '2026-12-14T10:01:30Z'), 90);
  assert.equal(duracaoSessaoTv('2026-12-14T10:00:00Z', '2026-12-14T09:00:00Z'), 0);
  assert.equal(duracaoSessaoTv('x', 'y'), 0);
  const t = ambiente();
  try {
    const s = t.registros.criar(t.promotor1, 'sessoes_tv', { session_id: 'abc', canal: 'Canal A', status: 'ENCERRADA', duracao_segundos: 99, user_id: 'x' });
    assert.equal(s.status, 'ATIVA'); assert.equal(s.user_id, 'u-p1'); assert.equal(s.duracao_segundos, 0);
    assert.equal(erroDe(() => t.registros.criar(t.promotor1, 'sessoes_tv', { session_id: 'abc' })).status, 409);
    const hb = t.registros.atualizar(t.promotor1, 'sessoes_tv', s.id, { canal: 'Canal B' });
    assert.equal(hb.status, 'ATIVA'); assert.equal(hb.canal, 'Canal B');
    const fim = t.registros.atualizar(t.promotor1, 'sessoes_tv', s.id, { status: 'ENCERRADA', duracao_segundos: 5000 });
    assert.equal(fim.status, 'ENCERRADA'); assert.ok(fim.saiu_em); assert.ok(Number(fim.duracao_segundos) < 5);
    assert.equal(erroDe(() => t.registros.atualizar(t.promotor1, 'sessoes_tv', s.id, { status: 'ATIVA' })).status, 422);
    assert.ok(erroDe(() => t.registros.arquivar(t.gestor1, 'sessoes_tv', s.id)).status >= 400);
  } finally { t.fechar(); }
});
