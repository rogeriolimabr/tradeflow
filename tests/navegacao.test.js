// Navegação por perfil: decidida pelas permissões reais de cada papel.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente } from './ajuda.js';
import { navegacaoDoPerfil } from '../src/modulos/acesso/navegacao.ts';
import { pode } from '../src/nucleo/permissoes.ts';
import { MENU, RECURSOS } from '../src/nucleo/registro.ts';

const nav = (u, extra = {}) => navegacaoDoPerfil(u, { pode, menu: MENU, recursos: RECURSOS, ...extra });
const hrefs = (n) => n.grupos.flatMap((g) => g.itens.map((i) => i.href));

test('promotor: começa em Hoje (campo) e só vê o que pode', () => {
  const t = ambiente();
  try {
    const n = nav(t.promotor1);
    assert.equal(n.perfil, 'campo');
    assert.equal(n.inicio, '/campo');
    assert.deepEqual(n.atalhos.map((a) => a.rotulo), ['Hoje', 'Visitas', 'Ocorrências', 'Ponto']);
    assert.ok(!hrefs(n).includes('/r/usuarios'), 'promotor não vê usuários');
    assert.ok(!hrefs(n).includes('/relatorios'), 'promotor não vê o relatório da equipa');
    assert.ok(!hrefs(n).includes('/historico'));
    assert.ok(!hrefs(n).includes('/r/empresas'), 'cadastros de referência fora do menu do terreno');
    assert.ok(hrefs(n).includes('/r/levantamentos'));
  } finally { t.fechar(); }
});

test('supervisor, gestor e cliente: início com pendências e equipa', () => {
  const t = ambiente();
  try {
    const base = { ativo: true, empresa_id: t.emp1.id };
    for (const papel of ['supervisor', 'gestor', 'cliente']) {
      const n = nav({ id: `u-${papel}`, nome: papel, papel, ...base });
      assert.equal(n.perfil, 'equipa', papel);
      assert.equal(n.inicio, '/');
      assert.equal(n.atalhos[0].href, '/');
      assert.ok(hrefs(n).includes('/relatorios'), `${papel} vê o relatório`);
    }
    const cliente = nav({ id: 'u-c', nome: 'c', papel: 'cliente', ...base });
    assert.ok(!hrefs(cliente).includes('/r/usuarios'), 'cliente não gere acessos');
    assert.ok(hrefs(nav(t.gestor1)).includes('/r/usuarios'), 'gestor gere acessos');
  } finally { t.fechar(); }
});

test('administrador: sem empresa é consulta; com empresa escolhida acompanha a equipa', () => {
  const t = ambiente();
  try {
    assert.equal(nav(t.admin).perfil, 'consulta');
    assert.equal(nav(t.admin, { empresaAtiva: t.emp1.id }).perfil, 'equipa');
    assert.deepEqual(navegacaoDoPerfil(null, { pode }).grupos, []);
  } finally { t.fechar(); }
});
