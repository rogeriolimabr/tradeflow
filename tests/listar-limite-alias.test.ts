// Issue #478 (núcleo): `listar` aceita `limite` como alias de `por_pagina` (máx. 200), sem o ignorar em silêncio.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente } from './ajuda.js';

test('listar: limite vale como por_pagina e por_pagina tem prioridade', () => {
  const t = ambiente();
  try {
    const agora = new Date().toISOString();
    for (let i = 0; i < 30; i++) {
      t.store.inserir('colaboradores', { empresa_id: t.emp1.id, criado_por: t.admin.id, criado_em: agora, atualizado_em: agora, arquivado: 0, versao: 1, nome: `Colab ${i}`, funcao: 'VENDEDOR', status: 'ATIVO' });
    }
    assert.equal(t.registros.listar(t.admin, 'colaboradores', {}).itens.length, 25);
    assert.equal(t.registros.listar(t.admin, 'colaboradores', { limite: '200' }).itens.length, 30);
    assert.equal(t.registros.listar(t.admin, 'colaboradores', { limite: '200' }).por_pagina, 200);
    assert.equal(t.registros.listar(t.admin, 'colaboradores', { por_pagina: '10', limite: '200' }).itens.length, 10);
  } finally { t.fechar?.(); }
});
