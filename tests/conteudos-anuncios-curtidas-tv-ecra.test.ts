// T51i — regras puras dos ecrãs de gestão de Conteúdos, Anúncios e Curtidas da TV.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarConteudosTvGestao, resumoDeConteudosTvGestao } from '../src/modulos/campo/conteudos-tv-ecra.ts';
import { estadoDoAnuncioTv, ordenarAnunciosTvGestao, resumoDeAnunciosTvGestao } from '../src/modulos/campo/anuncios-tv-ecra.ts';
import { curtidasPorCategoria, ordenarCurtidasTv } from '../src/modulos/campo/curtidas-tv-ecra.ts';

test('conteúdos da TV: por aprovar primeiro, depois ativos, destaque e ordem; resumo', () => {
  const c = [
    { id: '1', titulo: 'A', ativo: false, ordem: 0 },
    { id: '2', titulo: 'B', ativo: true, ordem: 2 },
    { id: '3', titulo: 'C', ativo: false, pendente_aprovacao: true, ordem: 9 },
    { id: '4', titulo: 'D', ativo: true, destaque: true, ordem: 5 },
  ];
  assert.deepEqual(ordenarConteudosTvGestao(c).map((x) => x.id), ['3', '4', '2', '1']);
  assert.deepEqual(resumoDeConteudosTvGestao(c), { total: 4, porAprovar: 1, ativos: 2, destaques: 1 });
});

test('anúncios da TV: estado pelo período e ordem em exibição, agendado, inativo, expirado', () => {
  const hoje = '2026-12-16';
  const a = [
    { id: '1', ativo: true, exibe_ate: '2026-12-15' },
    { id: '2', ativo: false },
    { id: '3', ativo: true, exibe_de: '2026-12-20' },
    { id: '4', ativo: true, exibe_de: '2026-12-16', exibe_ate: '2026-12-16', ordem: 2 },
    { id: '5', ativo: true, destaque: true, ordem: 9 },
  ];
  assert.equal(estadoDoAnuncioTv(a[0]!, hoje), 'EXPIRADO');
  assert.equal(estadoDoAnuncioTv(a[3]!, hoje), 'EM_EXIBICAO');
  assert.deepEqual(ordenarAnunciosTvGestao(a, hoje).map((x) => x.id), ['5', '4', '3', '2', '1']);
  assert.deepEqual(resumoDeAnunciosTvGestao(a, hoje), { total: 5, EM_EXIBICAO: 2, AGENDADO: 1, EXPIRADO: 1, INATIVO: 1 });
});

test('curtidas da TV: recentes primeiro e total por categoria', () => {
  const c = [
    { id: '1', categoria: 'EPISODIO', data_hora: '2026-12-14T10:00:00Z' },
    { id: '2', categoria: 'EPISODIO', data_hora: '2026-12-15T10:00:00Z' },
    { id: '3', categoria: 'MOTIVACAO', data_hora: '2026-12-13T10:00:00Z' },
    { id: '4' },
  ];
  assert.deepEqual(ordenarCurtidasTv(c).map((x) => x.id), ['2', '1', '3', '4']);
  assert.deepEqual(curtidasPorCategoria(c), [{ categoria: 'EPISODIO', total: 2 }, { categoria: 'MOTIVACAO', total: 1 }, { categoria: 'Sem categoria', total: 1 }]);
});
