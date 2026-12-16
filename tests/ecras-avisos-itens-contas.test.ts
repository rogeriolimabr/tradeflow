// Regras puras dos ecrãs de avisos de atenção, itens do check e contas sem perfil.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarAvisosAtencao, resumoDeAvisosAtencao } from '../src/modulos/campo/avisos-atencao-ecra.ts';
import { ordenarItensCheck, resumoDeItensCheck } from '../src/modulos/campo/itens-check-ecra.ts';
import { ordenarContasSemPerfil, resumoDeContasSemPerfil } from '../src/modulos/campo/contas-sem-perfil-ecra.ts';

const AGORA = '2026-12-15T12:00:00.000Z';

test('avisos de atenção: vigentes primeiro (urgentes à frente); expirados e inativos no fim', () => {
  const a = [
    { id: '1', ativo: true, criado_em: '2026-12-10', total_assinaturas: 2 },
    { id: '2', ativo: true, urgente: true, criado_em: '2026-12-09', total_assinaturas: 3 },
    { id: '3', ativo: true, data_expiracao: '2026-12-01T00:00:00.000Z', criado_em: '2026-12-14' },
    { id: '4', ativo: false, criado_em: '2026-12-13' },
    { id: '5', ativo: true, data_expiracao: '2026-12-20T00:00:00.000Z', criado_em: '2026-12-12' },
  ];
  assert.deepEqual(ordenarAvisosAtencao(a, AGORA).map((x) => x.id), ['2', '5', '1', '3', '4']);
  assert.deepEqual(resumoDeAvisosAtencao(a, AGORA), { total: 5, vigentes: 3, urgentes: 1, assinaturas: 5 });
});

test('itens do check: vencido, ruptura, a vencer e baixo primeiro; depois por produto', () => {
  const i = [
    { id: '1', produto: 'Água', status: 'ABASTECIDO' },
    { id: '2', produto: 'Leite', status: 'RUPTURA_TOTAL' },
    { id: '3', produto: 'Arroz', status: 'VENCIDO' },
    { id: '4', produto: 'Bolacha', status: 'BAIXO' },
    { id: '5', produto: 'Sumo', status: 'PROXIMO_VENCIMENTO' },
    { id: '6', produto: 'Açúcar' },
  ];
  assert.deepEqual(ordenarItensCheck(i).map((x) => x.id), ['3', '2', '5', '4', '6', '1']);
  assert.deepEqual(resumoDeItensCheck(i), { total: 6, rupturas: 1, baixos: 1, vencidos: 1, proximosVencimento: 1 });
});

test('contas sem perfil: por tratar primeiro (acesso mais recente à frente); duplicadas no fim', () => {
  const c = [
    { id: '1', ultimo_acesso: '2026-12-10', marcado_duplicado: true },
    { id: '2', ultimo_acesso: '2026-12-11' },
    { id: '3', ultimo_acesso: '2026-12-14' },
  ];
  assert.deepEqual(ordenarContasSemPerfil(c).map((x) => x.id), ['3', '2', '1']);
  assert.deepEqual(resumoDeContasSemPerfil(c), { total: 3, porTratar: 2, duplicadas: 1 });
});
