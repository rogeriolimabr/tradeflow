// T42q — regras puras do ecrã de Pontos de ação.
import test from 'node:test';
import assert from 'node:assert/strict';
import { horarioDaLigacao, ordenarLigacoes, ordenarPontos, resumoDePontos } from '../src/modulos/campo/pontos-ecra.ts';

test('pontos: ativos primeiro, por cidade e nome', () => {
  const o = ordenarPontos([
    { id: '1', nome: 'Z', status: 'INATIVO', cidade: 'A' },
    { id: '2', nome: 'B', status: 'ATIVO', cidade: 'Luanda' },
    { id: '3', nome: 'A', status: 'ATIVO', cidade: 'Benguela' },
  ]);
  assert.deepEqual(o.map((p) => p.id), ['3', '2', '1']);
});

test('pontos: resumo conta ativos sem GPS confirmado', () => {
  assert.deepEqual(resumoDePontos([
    { id: '1', nome: 'a', status: 'ATIVO', gps_confirmado: true },
    { id: '2', nome: 'b', status: 'ATIVO' },
    { id: '3', nome: 'c', status: 'INATIVO' },
  ]), { ativos: 2, inativos: 1, semGps: 1 });
});

test('ligações: em curso, planeadas e depois fechadas; horário só com os dois lados', () => {
  const o = ordenarLigacoes([
    { id: '1', ponto_id: 'p', status: 'CONCLUIDO' }, { id: '2', ponto_id: 'p', status: 'PLANEADO' }, { id: '3', ponto_id: 'p', status: 'ATIVO' },
  ]);
  assert.deepEqual(o.map((l) => l.id), ['3', '2', '1']);
  assert.equal(horarioDaLigacao({ horario_inicio: '08:00', horario_fim: '17:00' }), '08:00–17:00');
  assert.equal(horarioDaLigacao({ horario_inicio: '08:00' }), '—');
});
