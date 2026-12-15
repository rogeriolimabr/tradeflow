// T41l+T45i+T38j — regras puras dos ecrãs de Links das ações, Preços por loja e Ordens de visibilidade.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarLinks, resumoDeLinks } from '../src/modulos/campo/links-ecra.ts';
import { diferencaDePreco, ordenarPrecosLoja, resumoDePrecosLoja } from '../src/modulos/campo/precos-loja-ecra.ts';
import { emAtraso, ordenarOrdensVis, resumoDeOrdensVis } from '../src/modulos/campo/ordens-vis-ecra.ts';

test('links: ativos primeiro, mais recente à frente; resumo conta ativos, revogados e acessos', () => {
  const l = [
    { id: '1', ativo: false, criado_em: '2026-12-10', acessos: 4 },
    { id: '2', ativo: true, criado_em: '2026-12-01', acessos: 2 },
    { id: '3', ativo: true, criado_em: '2026-12-05', acessos: null },
  ];
  assert.deepEqual(ordenarLinks(l).map((x) => x.id), ['3', '2', '1']);
  assert.deepEqual(resumoDeLinks(l), { ativos: 2, revogados: 1, acessos: 6 });
});

test('preços por loja: estimados e mais caros primeiro; diferença só com os dois preços', () => {
  const p = [
    { id: '1', origem: 'confirmado', preco_nosso: 1000, preco_concorrente: 900, atualizado_por_em: '2026-12-10' },
    { id: '2', origem: 'confirmado', preco_nosso: 800, preco_concorrente: 900, atualizado_por_em: '2026-12-12' },
    { id: '3', origem: 'estimado', preco_nosso: 500, preco_concorrente: 0, atualizado_por_em: '2026-12-01' },
    { id: '4', origem: 'confirmado', preco_nosso: 1200, preco_concorrente: 1000, atualizado_por_em: '2026-12-11' },
  ];
  assert.equal(diferencaDePreco(p[0]!), 100);
  assert.equal(diferencaDePreco(p[2]!), null);
  assert.deepEqual(ordenarPrecosLoja(p).map((x) => x.id), ['3', '4', '1', '2']);
  assert.deepEqual(resumoDePrecosLoja(p), { total: 4, estimados: 1, maisCaros: 2, maisBaratos: 1 });
});

test('ordens de visibilidade: pendentes por prazo (sem prazo no fim), tratadas depois; atraso só nas pendentes', () => {
  const o = [
    { id: '1', estado: 'FEITA', prazo: '2026-12-01' },
    { id: '2', estado: 'PENDENTE', prazo: '2026-12-20' },
    { id: '3', estado: 'PENDENTE', prazo: '2026-12-10' },
    { id: '4', estado: 'PENDENTE' },
    { id: '5', estado: 'NAO_FEITA', prazo: '2026-12-02', motivo: 'Loja fechada' },
  ];
  assert.deepEqual(ordenarOrdensVis(o).map((x) => x.id), ['3', '2', '4', '1', '5']);
  assert.equal(emAtraso(o[2]!, '2026-12-15'), true);
  assert.equal(emAtraso(o[0]!, '2026-12-15'), false);
  assert.deepEqual(resumoDeOrdensVis(o, '2026-12-15'), { pendentes: 3, emAtraso: 1, feitas: 1, naoFeitas: 1 });
});
