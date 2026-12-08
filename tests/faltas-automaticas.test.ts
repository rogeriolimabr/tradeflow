import test from 'node:test';
import assert from 'node:assert/strict';
import { marcarFaltasAutomaticas, folgaDoDia, type EntradaFaltas, type FichaPonto } from '../src/modulos/campo/faltas-automaticas.ts';

// 2026-12-08 é terça (dia 2).
const ficha = (o: Partial<FichaPonto> & { id: string }): FichaPonto => ({ nome_completo: 'Ana Sá', funcao: 'PROMOTOR', cliente_id: 'c1', cliente_nome: 'Cli', ...o });
const base = (o: Partial<EntradaFaltas>): EntradaFaltas => ({
  data: '2026-12-08', feriados: [], fichas: [], colaboradores: {}, folgaPorCliente: {}, atestados: [], pontosDoDia: [],
  checksDoDia: [], visitasSupervisorNomes: [], merchandiserUserIds: [], visitasMerchandiserUserIds: [], ...o,
});

test('feriado nacional: não marca nada', () => {
  const r = marcarFaltasAutomaticas(base({ feriados: ['2026-12-08'], fichas: [ficha({ id: 'f1' })] }));
  assert.equal(r.feriado, true); assert.equal(r.criar.length, 0);
});

test('ficha inativa ou sem ponto digital é ignorada', () => {
  const r = marcarFaltasAutomaticas(base({ fichas: [ficha({ id: 'f1', status: 'INATIVO' }), ficha({ id: 'f2', ponto_digital_ativo: false })] }));
  assert.equal(r.criar.length, 0);
});

test('já tem ponto no dia (qualquer tipo): não duplica', () => {
  const r = marcarFaltasAutomaticas(base({ fichas: [ficha({ id: 'f1' })], pontosDoDia: [{ tipo: 'FALTA', ficha_id: 'f1' }] }));
  assert.equal(r.duplicados, 1); assert.equal(r.criar.length, 0);
});

test('atestado aprovado a cobrir o dia vence a folga e a falta', () => {
  const r = marcarFaltasAutomaticas(base({ fichas: [ficha({ id: 'f1', colaborador_id: 'k1' })],
    atestados: [{ id: 'a1', colaborador_id: 'k1', data_inicio: '2026-12-07', data_fim: '2026-12-09' }, { id: 'a2', ficha_id: 'f1', data_inicio: '2026-12-09', data_fim: '2026-12-10' }] }));
  assert.equal(r.criar[0]?.tipo, 'ATESTADO'); assert.equal(r.criar[0]?.atestado_id, 'a1'); assert.match(r.criar[0]?.observacao, /motivo não especificado/);
});

test('folga: pontual > semanal do colaborador (sem cair no cliente) > coletiva do cliente', () => {
  assert.deepEqual(folgaDoDia('2026-12-08', { folgas_extra: [{ data: '2026-12-08' }], dia_folga_semana: [5] }, []), { folga: true, motivo: 'Folga pontual' });
  assert.equal(folgaDoDia('2026-12-08', { dia_folga_semana: [2] }, []).motivo, 'Folga semanal do colaborador');
  assert.equal(folgaDoDia('2026-12-08', { dia_folga_semana: [5] }, [2]).folga, false);
  assert.equal(folgaDoDia('2026-12-08', null, [2]).motivo, 'Folga coletiva (Terça)');
  assert.equal(folgaDoDia('2026-12-08', null, null).folga, false);
});

test('folga gera ponto FOLGA, sem falta', () => {
  const r = marcarFaltasAutomaticas(base({ fichas: [ficha({ id: 'f1' })], folgaPorCliente: { c1: [2] } }));
  assert.equal(r.criar[0]?.tipo, 'FOLGA'); assert.equal(r.folgas, 1); assert.equal(r.faltas, 0);
});

test('sem presença: FALTA automática; só NORMAL/MEIO_PERIODO contam como ponto', () => {
  const r = marcarFaltasAutomaticas(base({ fichas: [ficha({ id: 'f1' })], pontosDoDia: [{ tipo: 'ATESTADO', colaborador_nome: 'ana sá' }] }));
  assert.equal(r.criar[0]?.tipo, 'FALTA'); assert.equal(r.criar[0]?.origem, 'AUTOMATICO');
  const ok = marcarFaltasAutomaticas(base({ fichas: [ficha({ id: 'f1' })], pontosDoDia: [{ tipo: 'MEIO_PERIODO', colaborador_nome: 'ANA SA' }] }));
  assert.equal(ok.presentes, 1); assert.equal(ok.criar.length, 0);
});

test('campo: check diário como responsável ou repositor conta como presença; não campo só com ponto', () => {
  const f = ficha({ id: 'f1', user_id: 'u1' });
  assert.equal(marcarFaltasAutomaticas(base({ fichas: [f], checksDoDia: [{ responsavel_id: 'u1' }] })).presentes, 1);
  assert.equal(marcarFaltasAutomaticas(base({ fichas: [f], checksDoDia: [{ repositor: 'Ana Sá' }] })).presentes, 1);
  const g = ficha({ id: 'f2', funcao: 'GERENTE', user_id: 'u2' });
  assert.equal(marcarFaltasAutomaticas(base({ fichas: [g], checksDoDia: [{ responsavel_id: 'u2' }] })).faltas, 1);
});

test('supervisor: check como supervisor ou visita de supervisor; promotor não conta como supervisor', () => {
  const s = ficha({ id: 'f1', funcao: 'SUPERVISOR', user_id: 'u1' });
  assert.equal(marcarFaltasAutomaticas(base({ fichas: [s], checksDoDia: [{ supervisor_id: 'u1' }] })).presentes, 1);
  assert.equal(marcarFaltasAutomaticas(base({ fichas: [s], visitasSupervisorNomes: ['ana sa'] })).presentes, 1);
  const p = ficha({ id: 'f2', user_id: 'u2' });
  assert.equal(marcarFaltasAutomaticas(base({ fichas: [p], checksDoDia: [{ supervisor_id: 'u2' }] })).faltas, 1);
});

test('merchandiser (função fora do campo): visita do módulo Vis conta; sem visita é falta', () => {
  const m = ficha({ id: 'f1', funcao: 'ADMINISTRATIVO', user_id: 'u1' });
  assert.equal(marcarFaltasAutomaticas(base({ fichas: [m], merchandiserUserIds: ['u1'], visitasMerchandiserUserIds: ['u1'] })).presentes, 1);
  assert.equal(marcarFaltasAutomaticas(base({ fichas: [m], merchandiserUserIds: ['u1'] })).faltas, 1);
});
