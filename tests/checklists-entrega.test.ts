// T57e — recurso kubuka_checklists_entrega: checklist e fotos da entrega (réplica de ChecklistEntrega).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

function cenario() {
  const t = ambiente();
  const cliente = t.registros.criar(t.gestor1, 'crm_clientes', { nome: 'Salão Bela', telefone: '923456789' });
  const agora = new Date().toISOString();
  const local = t.registros.criar(t.gestor1, 'kubuka_locais_stock', { nome: 'Armazém', tipo: 'ARMAZEM', principal: true });
  const base = { empresa_id: t.emp1.id, criado_por: t.admin.id, criado_em: agora, atualizado_em: agora, arquivado: 0, versao: 1 };
  const ped = t.store.inserir('quero_pedidos', { ...base, numero: 'P1', request_id: 'rq-P1', cliente_id: cliente.id, canal: 'VENDEDOR', status: 'RASCUNHO' });
  const entrega = t.store.inserir('kubuka_entregas', { empresa_id: t.emp1.id, criado_por: t.admin.id, criado_em: agora, atualizado_em: agora, arquivado: 0, versao: 1, local_saida_id: local.id, numero: 'E-0001', pedido_id: ped.id, cliente_id: cliente.id, status: 'EM_ROTA' });
  const dados = (extra = {}) => ({ entrega_id: entrega.id, tipo: 'ENTREGA', request_id: 'req-1', checklist_json: '{"caixas":true}', fotos_uri: 'a.jpg\nb.jpg', ...extra });
  return { ...t, r: t.registros, entrega, dados };
}

test('trava: pedido, número, cliente e quem registou vêm do servidor', () => {
  const t = cenario();
  try {
    const ped = t.store.todos('quero_pedidos')[0] ?? { id: '' };
    const c = t.r.criar(t.gestor1, 'kubuka_checklists_entrega', t.dados({ entrega_numero: 'X', registado_por: 'outro', cliente_nome: 'Falso' }));
    assert.equal(c.entrega_numero, 'E-0001'); assert.equal(c.pedido_id, ped.id); assert.equal(c.cliente_nome, 'Salão Bela');
    assert.equal(c.registado_por, 'u-g1'); assert.ok(c.registado_em);
  } finally { t.fechar(); }
});

test('trava: entrega existente, tipo válido, checklist JSON, até 12 fotos, posição completa', () => {
  const t = cenario();
  try {
    const falha = (extra: object, n = 1) => assert.ok(erroDe(() => t.r.criar(t.gestor1, 'kubuka_checklists_entrega', t.dados({ request_id: `r${n}`, ...extra }))).status >= 400);
    falha({ entrega_id: 'nao-existe' }, 1);
    falha({ tipo: 'OUTRO' }, 2);
    falha({ checklist_json: 'texto solto' }, 3);
    falha({ checklist_json: '[1,2]' }, 4);
    falha({ fotos_uri: Array.from({ length: 13 }, (_, i) => `f${i}.jpg`).join('\n') }, 5);
    falha({ latitude: -8.8 }, 6);
    assert.equal(t.r.criar(t.gestor1, 'kubuka_checklists_entrega', t.dados({ request_id: 'ok', latitude: -8.8, longitude: 13.2 })).tipo, 'ENTREGA');
  } finally { t.fechar(); }
});

test('trava: o mesmo request_id não duplica; registado não se altera nem se arquiva', () => {
  const t = cenario();
  try {
    const c = t.r.criar(t.gestor1, 'kubuka_checklists_entrega', t.dados());
    assert.ok(erroDe(() => t.r.criar(t.gestor1, 'kubuka_checklists_entrega', t.dados())).status >= 400);
    assert.ok(erroDe(() => t.r.atualizar(t.gestor1, 'kubuka_checklists_entrega', c.id, { fotos_uri: 'c.jpg' })).status >= 400);
    assert.ok(erroDe(() => t.r.arquivar(t.gestor1, 'kubuka_checklists_entrega', c.id)).status >= 400);
  } finally { t.fechar(); }
});

test('trava: outra empresa não regista; supervisor só lê', () => {
  const t = cenario();
  try {
    const gestor2 = { id: 'u-g2', nome: 'Gestor 2', papel: 'gestor', ativo: true, empresa_id: t.emp2.id };
    assert.ok(erroDe(() => t.r.criar(gestor2, 'kubuka_checklists_entrega', t.dados())).status >= 400);
    const sup = { id: 'u-s1', nome: 'Sup', papel: 'supervisor', ativo: true, empresa_id: t.emp1.id };
    assert.ok(erroDe(() => t.r.criar(sup, 'kubuka_checklists_entrega', t.dados())).status >= 400);
  } finally { t.fechar(); }
});
