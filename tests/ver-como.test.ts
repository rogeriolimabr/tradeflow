// "Ver como função" (TVERCOMO): modo na sessão do servidor, só leitura, filtro de permissões da função vista,
// auditoria de início e fim, expiração e permissão própria.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente } from './ajuda.js';
import { EntradaVerComo } from '../src/modulos/acesso/servidor/ver-como.ts';
import { pode } from '../src/nucleo/permissoes.ts';
import { permissoesDoPapel } from '../src/nucleo/registro.ts';
import {
  CODIGO_VER_COMO_SO_LEITURA, DURACAO_VER_COMO_MS, criarEstado, emVerComo, estaAtivo, pedidoPermitidoEmVerComo, usuarioReal,
} from '../src/nucleo/ver-como.ts';

type Ambiente = ReturnType<typeof ambiente>;
type ErroApi = { status: number; detalhes?: { codigo?: string } };

function entrarComo(t: Ambiente, papel: string, empresaId: string | null) {
  const email = `${papel}-${Math.random().toString(36).slice(2)}@teste.ao`;
  const u = t.registros.criar(t.admin, 'usuarios', empresaId ? { nome: papel, email, papel, empresa_id: empresaId } : { nome: papel, email, papel });
  const guardado = t.store.obter('usuarios', u.id);
  assert.ok(guardado);
  t.store.substituir('usuarios', { ...guardado, deve_trocar_senha: false });
  const { token } = t.acesso.sessoes.criar(guardado, { ip: 'teste' });
  const pedir = (metodo: string, caminho: string) =>
    t.autenticacao.resolver(new Request(`http://x${caminho}`, { method: metodo, headers: { authorization: `Bearer ${token}` } }), { publica: false, caminho });
  const sessaoId = t.acesso.sessoes.validar(token)?.id ?? '';
  assert.ok(sessaoId);
  return { token, pedir, sessaoId, usuario: guardado };
}

// tipo-unknown: qualquer função de teste pode ser executada
const erroApi = (fn: () => unknown): ErroApi => {
  try { fn(); } catch (e) { return e as ErroApi; }
  throw new Error('Era esperado um erro.');
};

test('regras puras: expira em 1 h ou com a sessão; só leitura, sair do modo e sair da sessão passam', () => {
  const e = criarEstado(1000, 'emp', 'promotor', 1000 + 5 * DURACAO_VER_COMO_MS);
  assert.equal(e.expira_em, 1000 + DURACAO_VER_COMO_MS);
  assert.equal(criarEstado(1000, 'emp', 'promotor', 1000 + 60_000).expira_em, 1000 + 60_000, 'a sessão acaba antes');
  assert.equal(estaAtivo(e, 1000 + DURACAO_VER_COMO_MS - 1), true);
  assert.equal(estaAtivo(e, 1000 + DURACAO_VER_COMO_MS), false);
  assert.equal(estaAtivo(null, 0), false);
  assert.equal(pedidoPermitidoEmVerComo('GET', '/api/registros/clientes'), true);
  assert.equal(pedidoPermitidoEmVerComo('POST', '/api/registros/clientes'), false);
  assert.equal(pedidoPermitidoEmVerComo('PATCH', '/api/registros/clientes/x'), false);
  assert.equal(pedidoPermitidoEmVerComo('DELETE', '/api/acesso/ver-como'), true);
  assert.equal(pedidoPermitidoEmVerComo('POST', '/api/auth/sair'), true);
});

test('o administrador vê como a função de uma empresa: o filtro de permissões é o da função, não grava nada e sai quando quer', () => {
  const t = ambiente();
  try {
    const adm = entrarComo(t, 'admin', null);
    assert.equal(adm.pedir('GET', '/api/auth/eu').usuario?.papel, 'admin');
    const ver = t.acesso.verComo.iniciar(adm.usuario as never, adm.sessaoId, { empresa_id: t.emp1.id, funcao: 'promotor' });
    assert.equal(ver.funcao, 'promotor');
    assert.ok(ver.expira_em - ver.inicio <= DURACAO_VER_COMO_MS);

    const visto = adm.pedir('GET', '/api/auth/eu').usuario;
    assert.ok(visto);
    assert.equal(visto.papel, 'promotor');
    assert.equal(visto.empresa_id, t.emp1.id);
    assert.equal(emVerComo(visto), true);
    assert.equal(usuarioReal(visto).papel, 'admin');
    // o filtro é o da função: igual ao de um promotor real da mesma empresa, em todos os recursos e capacidades da matriz
    const chaves = new Set([...Object.keys(permissoesDoPapel('promotor')), ...Object.keys(permissoesDoPapel('gestor')), 'usuarios', 'funcoes_acesso', 'auditoria']);
    for (const c of chaves) for (const a of ['ler', 'criar', 'editar', 'arquivar', 'excluir']) {
      assert.equal(pode(visto, a, c), pode(t.promotor1, a, c), `${a} ${c}`);
    }
    assert.equal(pode(visto, 'excluir', 'clientes'), false, 'deixou de ser administrador');
    // só leitura: qualquer escrita é recusada no servidor
    for (const m of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      const e = erroApi(() => adm.pedir(m, '/api/registros/clientes'));
      assert.equal(e.status, 403);
      assert.equal(e.detalhes?.codigo, CODIGO_VER_COMO_SO_LEITURA);
    }
    // sair do modo e da sessão continua permitido; depois volta a ser administrador
    adm.pedir('DELETE', '/api/acesso/ver-como');
    t.acesso.verComo.terminar(adm.usuario as never, adm.sessaoId);
    assert.equal(adm.pedir('POST', '/api/registros/clientes').usuario?.papel, 'admin');
    assert.equal(t.acesso.verComo.estado(adm.sessaoId), null);
  } finally { t.fechar(); }
});

test('início e fim ficam na auditoria (quem, que função, quando)', () => {
  const t = ambiente();
  try {
    const adm = entrarComo(t, 'admin', null);
    t.acesso.verComo.iniciar(adm.usuario as never, adm.sessaoId, { empresa_id: t.emp1.id, funcao: 'supervisor' });
    t.acesso.verComo.terminar(adm.usuario as never, adm.sessaoId);
    const linhas = t.store.todos('auditoria').filter((r) => String(r['acao']).startsWith('ver_como_'));
    assert.deepEqual(linhas.map((r) => r['acao']).sort(), ['ver_como_fim', 'ver_como_inicio']);
    for (const r of linhas) {
      assert.equal(r['usuario_id'], adm.usuario.id);
      assert.equal(r['empresa_id'], t.emp1.id);
      assert.match(String(r['registro_titulo']), /supervisor/);
      assert.ok(r['em']);
    }
  } finally { t.fechar(); }
});

test('expira ao fim de 1 h (fica registado), e acaba quando a sessão acaba', () => {
  const t = ambiente();
  try {
    const adm = entrarComo(t, 'admin', null);
    t.acesso.verComo.iniciar(adm.usuario as never, adm.sessaoId, { empresa_id: t.emp1.id, funcao: 'promotor' });
    const linha = t.store.obter('ver_como', adm.sessaoId);
    assert.ok(linha);
    t.store.substituir('ver_como', { ...linha, expira_em: Date.now() - 1 });
    assert.equal(adm.pedir('POST', '/api/registros/clientes').usuario?.papel, 'admin', 'expirou: volta ao normal e já pode escrever');
    assert.ok(t.store.todos('auditoria').some((r) => r['acao'] === 'ver_como_fim' && /expirou/.test(String(r['registro_titulo']))));
    // sessão encerrada leva o modo consigo
    t.acesso.verComo.iniciar(adm.usuario as never, adm.sessaoId, { empresa_id: t.emp1.id, funcao: 'promotor' });
    t.acesso.sessoes.encerrarDoUsuario(adm.usuario.id);
    assert.equal(t.store.obter('ver_como', adm.sessaoId), null);
  } finally { t.fechar(); }
});

test('permissão própria: sem `ver_como` recusa; concedida à função da empresa, só dentro da própria empresa; entradas inválidas recusadas', () => {
  const t = ambiente();
  try {
    const g = entrarComo(t, 'gestor', t.emp1.id);
    assert.equal(erroApi(() => t.acesso.verComo.iniciar(g.pedir('GET', '/api/auth/eu').usuario as never, g.sessaoId, { empresa_id: t.emp1.id, funcao: 'promotor' })).status, 403);
    const f = t.registros.listar(t.admin, 'funcoes_acesso', { empresa_id: t.emp1.id }).itens.find((x) => x.chave === 'gestor');
    assert.ok(f);
    const atual = JSON.parse(String(f.permissoes)) as Record<string, string[]>;
    t.registros.atualizar(t.admin, 'funcoes_acesso', f.id, { permissoes: JSON.stringify({ ...atual, ver_como: ['usar'] }) });
    const eu = g.pedir('GET', '/api/auth/eu').usuario as never;
    assert.equal(erroApi(() => t.acesso.verComo.iniciar(eu, g.sessaoId, { empresa_id: t.emp2.id, funcao: 'promotor' })).status, 403, 'outra empresa');
    assert.equal(erroApi(() => t.acesso.verComo.iniciar(eu, g.sessaoId, { empresa_id: t.emp1.id, funcao: 'inexistente' })).status, 404);
    assert.equal(erroApi(() => t.acesso.verComo.iniciar(eu, g.sessaoId, { empresa_id: t.emp1.id, funcao: 'admin' })).status, 404, 'o superusuário não é uma função');
    assert.equal(EntradaVerComo.safeParse({ empresa_id: t.emp1.id }).success, false, 'falta a função');
    assert.equal(EntradaVerComo.safeParse({ empresa_id: t.emp1.id, funcao: 'Admin!' }).success, false);
    t.acesso.verComo.iniciar(eu, g.sessaoId, { empresa_id: t.emp1.id, funcao: 'promotor' });
    assert.equal(erroApi(() => t.acesso.verComo.iniciar(eu, g.sessaoId, { empresa_id: t.emp1.id, funcao: 'promotor' })).status, 409, 'já em modo');
    assert.equal(g.pedir('GET', '/api/auth/eu').usuario?.papel, 'promotor');
  } finally { t.fechar(); }
});

test('ecrã: /auth/eu leva o modo com nomes legíveis; faixa e opções de função', async () => {
  const { descreverVerComo } = await import('../src/modulos/acesso/servidor/ver-como.ts');
  const { textoFaixaVerComo, opcoesDeFuncao, podeComecarVerComo } = await import('../src/nucleo/ver-como-ecra.ts');
  const t = ambiente();
  try {
    const estado = criarEstado(Date.now(), t.emp1.id, 'promotor', Date.now() + DURACAO_VER_COMO_MS);
    const d = descreverVerComo(t.store, estado);
    assert.equal(d.funcao, 'promotor');
    assert.ok(d.empresa_nome && d.empresa_nome !== t.emp1.id, 'nome da empresa, não o id');
    assert.ok(d.funcao_nome);
    assert.equal(d.expira_em, estado.expira_em);
    assert.equal(textoFaixaVerComo(d), `A ver como: ${d.funcao_nome} — ${d.empresa_nome}`);
    assert.equal(textoFaixaVerComo({ funcao: 'x', funcao_nome: '', empresa_nome: 'E' }), 'A ver como: x — E');
  } finally { t.fechar(); }
  assert.deepEqual(opcoesDeFuncao([{ chave: 'b', nome: 'Beta' }, { chave: 'i', nome: 'Inativa', ativo: false }, { chave: 'a', nome: 'Alfa' }]).map((o) => o.valor), ['a', 'b']);
  assert.equal(podeComecarVerComo('e', ''), false);
  assert.equal(podeComecarVerComo('', 'f'), false);
  assert.equal(podeComecarVerComo('e', 'f'), true);
});
