// Evidência fotográfica (FotoCheck do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
import { arquivarExpirada, expiraEm, fotoExpirada, MOTIVO_EXPIRADA } from '../src/modulos/campo/fotos-evidencia.ts';

function cenario() {
  const t = ambiente();
  const p = t.registros.criar(t.gestor1, 'colaboradores', { nome: 'Ana Promotora', funcao: 'PROMOTOR' });
  const promotor = { ...t.promotor1, colaborador_id: p.id };
  return { ...t, promotor };
}
const foto = { tipo: 'DEPOIS', arquivo: 'arq:e1/a1b2c3.jpg' };

test('trava: a foto expira 35 dias depois e o prazo é do servidor', () => {
  const t = cenario();
  try {
    const f = t.registros.criar(t.promotor, 'fotos_visita', { ...foto, expira_em: '2099-01-01T00:00:00Z' });
    const dias = (Date.parse(String(f.expira_em)) - Date.now()) / 86_400_000;
    assert.ok(dias > 34.9 && dias < 35.1);
    assert.equal(expiraEm(new Date('2026-12-01T00:00:00Z')), '2027-01-05T00:00:00.000Z');
  } finally { t.fechar(); }
});

test('trava: só expirada e ainda não arquivada é candidata ao arquivo', () => {
  const agora = new Date('2026-12-08T00:00:00Z');
  assert.equal(fotoExpirada({ expira_em: '2026-12-07T00:00:00Z' }, agora), true);
  assert.equal(fotoExpirada({ expira_em: '2026-12-09T00:00:00Z' }, agora), false);
  assert.equal(fotoExpirada({}, agora), false);
  assert.equal(fotoExpirada({ expira_em: '2026-12-07T00:00:00Z', arquivado: true }, agora), false);
});

test('trava: arquivar guarda motivo, data e quem (SISTEMA no agendamento); nunca apaga', () => {
  const agora = new Date('2026-12-08T00:00:00Z');
  assert.deepEqual(arquivarExpirada(agora), { arquivado: true, arquivado_motivo: MOTIVO_EXPIRADA, arquivado_em: agora.toISOString(), arquivado_por: 'SISTEMA' });
  assert.equal(arquivarExpirada(agora, 'u1').arquivado_por, 'u1');
});

test('trava: ninguém muda o prazo nem os carimbos de arquivo', () => {
  const t = cenario();
  try {
    const f = t.registros.criar(t.promotor, 'fotos_visita', foto);
    const g = t.registros.atualizar(t.gestor1, 'fotos_visita', f.id, { arquivado_por: 'eu', arquivado_motivo: 'x', expira_em: '2099-01-01T00:00:00Z', descricao: 'ok' });
    assert.ok(!g.arquivado_por && !g.arquivado_motivo);
    assert.equal(g.expira_em, f.expira_em);
  } finally { t.fechar(); }
});

test('trava: foto arquivada não se altera', () => {
  const t = cenario();
  try {
    const f = t.registros.criar(t.promotor, 'fotos_visita', foto);
    t.registros.arquivar(t.gestor1, 'fotos_visita', f.id);
    assert.ok(erroDe(() => t.registros.atualizar(t.gestor1, 'fotos_visita', f.id, { descricao: 'mudada' })).status >= 400);
  } finally { t.fechar(); }
});
