// T14m/T13q/T13r — regras puras dos ecrãs de roteiros diários, checks diários e ocorrências do campo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarRoteirosDiarios, progressoDoRoteiro, resumoDeRoteirosDiarios } from '../src/modulos/campo/roteiros-diarios-ecra.ts';
import { ordenarChecksDiarios, resumoDeChecksDiarios, semaforoDoScore } from '../src/modulos/campo/checks-diarios-ecra.ts';
import { ordenarOcorrencias, resumoDeOcorrencias } from '../src/modulos/campo/ocorrencias-ecra.ts';

test('roteiros diários: em andamento, pendentes, concluídos; progresso limitado a 100', () => {
  const r = [{ id: '1', status: 'concluido', data: '2026-12-10', total_lojas: 4, lojas_visitadas: 4 }, { id: '2', status: 'pendente', data: '2026-12-12', total_lojas: 3, lojas_visitadas: 0 }, { id: '3', status: 'em_andamento', data: '2026-12-11', total_lojas: 4, lojas_visitadas: 1 }, { id: '4', status: 'em_andamento', data: '2026-12-13', total_lojas: 0 }];
  assert.deepEqual(ordenarRoteirosDiarios(r).map((x) => x.id), ['4', '3', '2', '1']);
  assert.deepEqual(resumoDeRoteirosDiarios(r), { total: 4, emAndamento: 2, pendentes: 1, concluidos: 1, lojasPrevistas: 11, lojasVisitadas: 5 });
  assert.equal(progressoDoRoteiro(r[2]!), 25);
  assert.equal(progressoDoRoteiro(r[3]!), 0);
  assert.equal(progressoDoRoteiro({ id: 'x', total_lojas: 2, lojas_visitadas: 5 }), 100);
});

test('checks diários: por validar primeiro; semáforo e resumo com score médio', () => {
  const c = [{ id: '1', status_geral: 'CONCLUIDO', data: '2026-12-10', score_visita: 100, loja_perfeita: true, rupturas: 0 }, { id: '2', status_geral: 'PENDENTE', data: '2026-12-09', score_visita: 40, rupturas: 2, foto_pendente_supervisor: true }, { id: '3', status_geral: 'TRANSCRITO', data: '2026-12-11', score_visita: 60, rupturas: 1 }, { id: '4', status_geral: 'LOJA_FECHADA', data: '2026-12-12', loja_fechada: 1 }];
  assert.deepEqual(ordenarChecksDiarios(c).map((x) => x.id), ['2', '3', '1', '4']);
  assert.deepEqual(resumoDeChecksDiarios(c), { total: 4, concluidos: 1, porValidar: 2, lojasFechadas: 1, lojasPerfeitas: 1, fotosPendentes: 1, rupturas: 3, scoreMedio: 67 });
  assert.equal(semaforoDoScore(80), 'verde');
  assert.equal(semaforoDoScore(50), 'amarelo');
  assert.equal(semaforoDoScore(49), 'vermelho');
  assert.equal(semaforoDoScore(null), null);
  assert.equal(resumoDeChecksDiarios([]).scoreMedio, null);
});

test('ocorrências: abertas primeiro (vencidas, prioridade); fechadas no fim', () => {
  const o = [
    { id: '1', status: 'ENCERRADA', data_ocorrencia: '2026-12-14' },
    { id: '2', status: 'ABERTA', prioridade: 'BAIXA', status_prazo: 'NO_PRAZO', responsavel_id: 'a' },
    { id: '3', status: 'ABERTA', prioridade: 'MEDIA', status_prazo: 'VENCIDO' },
    { id: '4', status: 'ABERTA', prioridade: 'CRITICA', status_prazo: 'NO_PRAZO', responsavel_nome: 'Ana' },
    { id: '5', status: 'DUPLICADA', data_ocorrencia: '2026-12-01' },
  ];
  assert.deepEqual(ordenarOcorrencias(o).map((x) => x.id), ['3', '4', '2', '1', '5']);
  assert.deepEqual(resumoDeOcorrencias(o), { total: 5, abertas: 3, vencidas: 1, criticas: 1, semResponsavel: 1 });
});
