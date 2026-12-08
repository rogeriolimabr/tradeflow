// Gestão da equipa pelo supervisor (gerirEquipeSupervisor do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { atualizarMembro, equipaVisivel, podeRemoverRota, validarRota } from '../src/modulos/campo/equipa-supervisor.ts';

const ctx = { empresa_id: 'e1', admin: false, supervisor_id: 's1', equipas_ids: ['q1'] };
const col = { id: 'c1', empresa_id: 'e1', funcao: 'PROMOTOR', supervisor_id: 's1', equipa_id: null };
const lojas = [{ id: 'l1', empresa_id: 'e1', nome: 'Alfa' }, { id: 'l2', empresa_id: 'e1', nome: 'Beta' }, { id: 'lx', empresa_id: 'e2', nome: 'Alheia' }];

test('membro: só função PROMOTOR/REPOSITOR e estado ATIVO/INATIVO; texto limpo', () => {
  assert.deepEqual(atualizarMembro({ funcao: 'ADMIN' }), { ok: false, erro: 'Função inválida.' });
  assert.deepEqual(atualizarMembro({ status: 'x' }), { ok: false, erro: 'Estado inválido.' });
  assert.deepEqual(atualizarMembro({ funcao: 'REPOSITOR', status: 'INATIVO', telefone: `  ${'9'.repeat(50)} ` }), { ok: true, alteracoes: { funcao: 'REPOSITOR', status: 'INATIVO', telefone: '9'.repeat(40) } });
  assert.deepEqual(atualizarMembro({}), { ok: true, alteracoes: {} });
});

test('rota: lojas sem repetidos, só da empresa, máx. 100; fora do âmbito é negado', () => {
  const ok = validarRota({ colaborador_id: 'c1', lojas_ids: ['l1', 'l2', 'l1'], status: 'inventado' }, col, lojas, ctx);
  assert.deepEqual(ok, { ok: true, lojas_ids: ['l1', 'l2'], lojas_nomes: ['Alfa', 'Beta'], status: 'PLANEADA', ativo: true, supervisor_id: 's1', visitas_planeadas: 2 });
  assert.equal(validarRota({ lojas_ids: ['lx'] }, col, lojas, ctx).ok, false); // loja de outra empresa
  assert.equal(validarRota({ lojas_ids: ['nao-existe'] }, col, lojas, ctx).ok, false);
  const cem = Array.from({ length: 101 }, (_, i) => `l${i}`);
  assert.deepEqual(validarRota({ lojas_ids: cem }, col, lojas, ctx), { ok: false, erro: 'Máximo de 100 lojas por rota.' });
  assert.equal(validarRota({ lojas_ids: [] }, { ...col, supervisor_id: 's2' }, lojas, ctx).ok, false); // pessoa de outro supervisor
  assert.equal(validarRota({ lojas_ids: [] }, { ...col, supervisor_id: 's2', equipa_id: 'q1' }, lojas, ctx).ok, true); // mas da minha equipa
  assert.equal(validarRota({ lojas_ids: [] }, { ...col, funcao: 'SUPERVISOR' }, lojas, ctx).ok, false);
  assert.equal(validarRota({ lojas_ids: [], ativo: false }, col, lojas, ctx).ok && true, true);
});

test('remover rota: só do âmbito e da empresa', () => {
  assert.equal(podeRemoverRota({ empresa_id: 'e1', supervisor_id: 's1' }, ctx, []), true);
  assert.equal(podeRemoverRota({ empresa_id: 'e1', supervisor_id: 's2', colaborador_id: 'c1' }, ctx, ['c1']), true);
  assert.equal(podeRemoverRota({ empresa_id: 'e1', supervisor_id: 's2' }, ctx, []), false);
  assert.equal(podeRemoverRota({ empresa_id: 'e2', supervisor_id: 's1' }, ctx, []), false);
  assert.equal(podeRemoverRota(undefined, ctx, []), false);
});

test('equipa visível: supervisor só vê os seus e das suas equipas, da própria empresa; gestão vê a empresa toda', () => {
  const m = [
    { id: 'a', empresa_id: 'e1', funcao: 'PROMOTOR', supervisor_id: 's1' },
    { id: 'b', empresa_id: 'e1', funcao: 'PROMOTOR', equipa_id: 'q1' },
    { id: 'c', empresa_id: 'e1', funcao: 'PROMOTOR', supervisor_id: 's2' },
    { id: 'd', empresa_id: 'e2', funcao: 'PROMOTOR', supervisor_id: 's1' },
  ];
  assert.deepEqual(equipaVisivel(m, ctx).map((x) => x.id), ['a', 'b']);
  assert.deepEqual(equipaVisivel(m, { ...ctx, admin: true }).map((x) => x.id), ['a', 'b', 'c']);
  assert.deepEqual(equipaVisivel(m, { ...ctx, supervisor_id: null }), []);
});
