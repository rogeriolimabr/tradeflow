// T32d — recurso amizades_rede_social (réplica de AmizadeRedeSocial): uma verificação por trava.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number; detalhes?: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
type Amb = ReturnType<typeof ambiente>;
const nova = (t: Amb, nome: string, empresa: string) => {
  const u = t.registros.criar(t.admin, 'usuarios', { nome, email: `${nome}@x.ao`, papel: 'promotor', empresa_id: empresa });
  return { id: String(u.id), nome, papel: 'promotor', ativo: true, empresa_id: empresa };
};
const pedir = (t: Amb, de: Amb['promotor1'], para: string, extra: Record<string, unknown> = {}) => // tipo-unknown: valores de campo variados
  t.registros.criar(de, 'amizades_rede_social', { destinatario_id: para, empresa_id: t.emp1.id, ...extra });
const acao = (t: Amb, quem: Amb['promotor1'], id: string, chave: string) => t.registros.executarAcao(quem, 'amizades_rede_social', id, chave) as Record<string, string>;

test('trava: solicitante, nome e estado vêm do servidor; só mesma empresa e pessoa ativa', () => {
  const t = ambiente();
  try {
    const ana = nova(t, 'Ana', t.emp1.id); const rui = nova(t, 'Rui', t.emp2.id);
    const a = pedir(t, t.promotor1, ana.id, { solicitante_id: 'x', status: 'ACEITE' });
    assert.equal(a.solicitante_id, 'u-p1'); assert.equal(a.status, 'PENDENTE'); assert.equal(a.destinatario_nome, 'Ana');
    assert.ok(erroDe(() => pedir(t, t.promotor1, rui.id)).detalhes?.erros.destinatario_id);
    assert.ok(erroDe(() => pedir(t, t.promotor1, 'u-p1')).detalhes?.erros.destinatario_id);
  } finally { t.fechar(); }
});

test('trava: um registo por par; ciclo aceitar → desfazer → reenviar', () => {
  const t = ambiente();
  try {
    const ana = nova(t, 'Ana', t.emp1.id); const rui = nova(t, 'Rui', t.emp1.id);
    const a = pedir(t, rui, ana.id);
    assert.equal(erroDe(() => pedir(t, rui, ana.id)).status, 409);
    assert.equal(erroDe(() => pedir(t, ana, rui.id)).status, 409);
    assert.equal(erroDe(() => acao(t, rui, String(a.id), 'aceitar')).status, 409);
    assert.equal(acao(t, ana, String(a.id), 'aceitar').status, 'ACEITE');
    assert.equal(acao(t, rui, String(a.id), 'desfazer').status, 'CANCELADA');
    const r = acao(t, ana, String(a.id), 'reenviar');
    assert.equal(r.status, 'PENDENTE'); assert.equal(r.solicitante_id, ana.id); assert.equal(r.destinatario_id, rui.id);
  } finally { t.fechar(); }
});

test('trava: recusar só o destinatário, cancelar só o solicitante; estado não se edita à mão; terceiros não veem', () => {
  const t = ambiente();
  try {
    const ana = nova(t, 'Ana', t.emp1.id); const bia = nova(t, 'Bia', t.emp1.id);
    const a = pedir(t, t.promotor1, ana.id);
    assert.equal(erroDe(() => acao(t, t.promotor1, String(a.id), 'recusar')).status, 409);
    assert.equal(erroDe(() => acao(t, ana, String(a.id), 'cancelar')).status, 409);
    assert.equal(erroDe(() => t.registros.atualizar(t.promotor1, 'amizades_rede_social', String(a.id), { status: 'ACEITE' })).status, 409);
    assert.equal(erroDe(() => t.registros.obter(bia, 'amizades_rede_social', String(a.id))).status, 404);
    assert.equal(acao(t, t.promotor1, String(a.id), 'cancelar').status, 'CANCELADA');
    assert.equal(erroDe(() => pedir(t, t.promotor1, ana.id)).status, 409);
  } finally { t.fechar(); }
});

test('trava: pessoa inativa não recebe pedido', () => {
  const t = ambiente();
  try {
    const ana = nova(t, 'Ana', t.emp1.id);
    t.registros.atualizar(t.admin, 'usuarios', ana.id, { ativo: false });
    assert.ok(erroDe(() => pedir(t, t.promotor1, ana.id)).detalhes?.erros.destinatario_id);
  } finally { t.fechar(); }
});

test('trava: a gestão da empresa vê as amizades (ver_todos); terceiro promotor não', () => {
  const t = ambiente();
  try {
    const ana = nova(t, 'Ana', t.emp1.id); const bia = nova(t, 'Bia', t.emp1.id);
    const a = pedir(t, t.promotor1, ana.id);
    assert.equal(String(t.registros.obter(t.gestor1, 'amizades_rede_social', String(a.id)).id), String(a.id));
    assert.equal(erroDe(() => t.registros.obter(bia, 'amizades_rede_social', String(a.id))).status, 404);
  } finally { t.fechar(); }
});
