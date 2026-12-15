// T46g — regras puras do ecrã das respostas da pesquisa semanal.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarRespostasSemanais, resumoDeRespostasSemanais } from '../src/modulos/campo/respostas-semanais-ecra.ts';

test('respostas semanais: semana recente primeiro, depois o menor aproveitamento', () => {
  const o = ordenarRespostasSemanais([
    { id: '1', semana: '2026-W49', aproveitamento: 50 }, { id: '2', semana: '2026-W50', aproveitamento: 90 }, { id: '3', semana: '2026-W50', aproveitamento: 40 },
  ]);
  assert.deepEqual(o.map((r) => r.id), ['3', '2', '1']);
});

test('respostas semanais: com o mesmo aproveitamento, por nome', () => {
  const o = ordenarRespostasSemanais([
    { id: '1', semana: '2026-W50', aproveitamento: 80, colaborador_nome: 'Zita' }, { id: '2', semana: '2026-W50', aproveitamento: 80, colaborador_nome: 'Ana' },
  ]);
  assert.deepEqual(o.map((r) => r.id), ['2', '1']);
});

test('respostas semanais: resumo com média inteira, pontos e lista vazia a zero', () => {
  assert.deepEqual(resumoDeRespostasSemanais([{ id: '1', aproveitamento: 100, pontos_ganhos: 10 }, { id: '2', aproveitamento: 50, pontos_ganhos: 5 }, { id: '3', aproveitamento: null, pontos_ganhos: null }]), { total: 3, mediaAproveitamento: 50, pontos: 15 });
  assert.deepEqual(resumoDeRespostasSemanais([]), { total: 0, mediaAproveitamento: 0, pontos: 0 });
});
