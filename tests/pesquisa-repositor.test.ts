// Pesquisa do repositor (6 blocos) e preço da concorrência (Base44: registrarPesquisaRepositor, gerirPrecoConcorrenteLoja).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { validarObrigatorios, gerarRelatorioTexto, erroPreco, aplicarPreco, diasDesdeConfirmacao, pesquisaObrigatoria, bloqueiaCheckin } from '../src/modulos/campo/pesquisa-repositor.ts';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function cenario() {
  const t = ambiente();
  const { registros: r, gestor1 } = t;
  const p1 = r.criar(gestor1, 'colaboradores', { nome: 'Ana Repositora', funcao: 'PROMOTOR' });
  const loja = r.criar(gestor1, 'lojas', { nome: 'Kero Talatona' });
  const promotor1 = { ...t.promotor1, colaborador_id: p1.id };
  const base = {
    operacao_id: 'op-1', lojas_dia: JSON.stringify([{ loja_id: loja.id, loja_nome: 'Kero Talatona' }]),
    fez_reposicao: true, primeira_acao_amanha: 'Repor lácteos',
  };
  return { ...t, r, loja, promotor1, p1, base };
}

test('trava: blocos 1, 2 e 6 obrigatórios; 3, 4 e 5 livres', () => {
  const lojas = [{ loja_id: 'l1', loja_nome: 'A' }];
  assert.equal(validarObrigatorios({ lojas_dia: [], fez_reposicao: true, primeira_acao_amanha: 'x' }).bloco, 'lojas_dia');
  assert.equal(validarObrigatorios({ lojas_dia: lojas, primeira_acao_amanha: 'x' }).bloco, 'o_que_fiz');
  assert.equal(validarObrigatorios({ lojas_dia: lojas, qtd_produtos_verificados: 3, primeira_acao_amanha: '   ' }).bloco, 'amanha');
  assert.equal(validarObrigatorios({ lojas_dia: lojas, qtd_produtos_verificados: 3, primeira_acao_amanha: 'ok' }).ok, true);
});

test('trava: servidor recusa pesquisa sem os blocos obrigatórios', () => {
  const t = cenario();
  try {
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'pesquisas_repositor', { ...t.base, lojas_dia: '[]' })).detalhes.erros.lojas_dia);
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'pesquisas_repositor', { ...t.base, fez_reposicao: false })).detalhes.erros.fez_reposicao);
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'pesquisas_repositor', { ...t.base, primeira_acao_amanha: ' ' })).detalhes.erros.primeira_acao_amanha);
  } finally { t.fechar(); }
});

test('trava: relatório, data e colaborador vêm do servidor; reenvio não duplica; só a gestão corrige', () => {
  const t = cenario();
  try {
    const a = t.r.criar(t.promotor1, 'pesquisas_repositor', { ...t.base, relatorio_texto: 'falso', colaborador_id: 'outro' });
    assert.equal(a.colaborador_id, t.p1.id);
    assert.match(String(a.relatorio_texto), /RELATÓRIO DO DIA — Promotor 1/);
    assert.match(String(a.relatorio_texto), /Empresa: Empresa Um/);
    assert.match(String(a.relatorio_texto), /Primeira ação: Repor lácteos/);
    assert.ok(a.data && a.timestamp_preenchimento);
    assert.throws(() => t.r.criar(t.promotor1, 'pesquisas_repositor', { ...t.base }));
    assert.throws(() => t.r.atualizar(t.promotor1, 'pesquisas_repositor', a.id, { ruptura_total_qtd: 1 }));
  } finally { t.fechar(); }
});

test('data e hora do preenchimento: do aparelho se vierem (registo offline), do servidor se vierem vazias', () => {
  const t = cenario();
  try {
    const a = t.r.criar(t.promotor1, 'pesquisas_repositor', { ...t.base, data: '2026-12-01', timestamp_preenchimento: '2026-12-01T20:00:00.000Z' });
    assert.equal(a.data, '2026-12-01');
    assert.equal(a.timestamp_preenchimento, '2026-12-01T20:00:00.000Z');
    const b = t.r.criar(t.promotor1, 'pesquisas_repositor', { ...t.base, operacao_id: 'op-9' });
    assert.ok(b.data && b.timestamp_preenchimento);
  } finally { t.fechar(); }
});

test('trava: produtos em falta fora do catálogo saem e no máximo 10; dificuldade desconhecida recusada', () => {
  const t = cenario();
  try {
    const prod = t.r.criar(t.gestor1, 'produtos', { nome: 'Leite' });
    const falta = [{ produto_id: prod.id, nome: 'Leite' }, { produto_id: 'inexistente', nome: 'Fantasma' }];
    const a = t.r.criar(t.promotor1, 'pesquisas_repositor', { ...t.base, produtos_falta: JSON.stringify(falta) });
    assert.deepEqual(JSON.parse(String(a.produtos_falta)).map((p: { nome: string }) => p.nome), ['Leite']);
    const muitos = Array.from({ length: 15 }, () => ({ produto_id: '', nome: 'x' }));
    const b = t.r.criar(t.promotor1, 'pesquisas_repositor', { ...t.base, operacao_id: 'op-2', produtos_falta: JSON.stringify(muitos) });
    assert.equal(JSON.parse(String(b.produtos_falta)).length, 10);
    assert.ok(erroDe(() => t.r.criar(t.promotor1, 'pesquisas_repositor', { ...t.base, operacao_id: 'op-3', dificuldades: JSON.stringify(['Inventada']) })).detalhes.erros.dificuldades);
  } finally { t.fechar(); }
});

test('relatório: texto igual ao formato do Base44 para entradas e sem plano', () => {
  const txt = gerarRelatorioTexto({ autor_nome: 'Ana', data: '2026-12-08', lojas_dia: [{ loja_id: 'l', loja_nome: 'Kero' }], fez_reposicao: true,
    recebeu_mercadoria: true, entradas: [{ produto: 'Leite', quantidade: 5, hora: '09:00', deu_tempo_repor: true }], primeira_acao_amanha: 'X', sem_plano: true });
  assert.match(txt, /- Reposição: Sim/);
  assert.match(txt, /- Leite — qtd 5 — 09:00 — Deu tempo de repor: Sim/);
  assert.match(txt, /SEM PLANO \(pedir à coordenação\)/);
});

test('preço da concorrência: preço > 0 ou «não tem»; 1.ª gravação sem histórico; alterar regista histórico com motivo', () => {
  assert.equal(erroPreco({ preco: 0 }), 'Preço inválido');
  assert.equal(erroPreco({ preco: 'abc' }), 'Preço inválido');
  assert.equal(erroPreco({ preco: null }), 'Preço inválido');
  assert.equal(erroPreco({ nao_tem: true }), null);
  assert.equal(erroPreco({ preco: 1500 }), null);
  const autor = { id: 'u1', nome: 'Ana' };
  const a = aplicarPreco(null, { preco: 1500 }, '2026-12-08T10:00:00Z', autor);
  assert.deepEqual(a, { preco: 1500, nao_tem_na_loja: false, historico: [] });
  const b = aplicarPreco(a, { preco: 1200, motivo: 'promocao' }, '2026-12-09T10:00:00Z', autor);
  assert.equal(b.historico.length, 1);
  assert.equal(b.historico[0]?.preco_anterior, 1500);
  assert.equal(b.historico[0]?.motivo, 'promocao');
  const c = aplicarPreco(b, { nao_tem: true, motivo: 'inventado' }, '2026-12-10T10:00:00Z', autor);
  assert.equal(c.preco, null);
  assert.equal(c.historico[1]?.motivo, 'outro');
  assert.equal(c.historico[1]?.nao_tem_novo, true);
  const d = aplicarPreco(c, { preco: 900 }, '2026-12-11T10:00:00Z', autor);
  assert.equal(d.historico[2]?.nao_tinha_anterior, true);
});

test('preço: dias desde a última confirmação (alerta de 30 dias)', () => {
  assert.equal(diasDesdeConfirmacao(null, '2026-12-08T00:00:00Z'), null);
  assert.equal(diasDesdeConfirmacao('2026-11-08T00:00:00Z', '2026-12-08T00:00:00Z'), 30);
});

test('pesquisa obrigatória: só repositor/promotor; DUPLICADA não conta; falha de leitura nunca bloqueia', () => {
  assert.deepEqual(pesquisaObrigatoria('supervisor', []), { obrigatoria: false, preenchida: true, indeterminado: false });
  assert.deepEqual(pesquisaObrigatoria('Admin', null), { obrigatoria: false, preenchida: true, indeterminado: false });
  const sem = pesquisaObrigatoria('Promotor', []);
  assert.deepEqual(sem, { obrigatoria: true, preenchida: false, indeterminado: false });
  assert.equal(bloqueiaCheckin(sem), true);
  assert.equal(pesquisaObrigatoria('repositor', [{ status: 'DUPLICADA' }]).preenchida, false);
  const feita = pesquisaObrigatoria('repositor', [{ status: 'DUPLICADA' }, { status: 'SINCRONIZADA' }]);
  assert.equal(feita.preenchida, true);
  assert.equal(bloqueiaCheckin(feita), false);
  const falha = pesquisaObrigatoria('repositor', null);
  assert.deepEqual(falha, { obrigatoria: true, preenchida: false, indeterminado: true });
  assert.equal(bloqueiaCheckin(falha), false);
});
