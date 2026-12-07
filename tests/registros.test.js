import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe } from './ajuda.js';

test('isolamento entre empresas', () => {
  const a = ambiente();
  const loja2 = a.registros.criar(a.admin, 'lojas', { nome: 'Loja da Dois', empresa_id: a.emp2.id });
  a.registros.criar(a.gestor1, 'lojas', { nome: 'Loja da Um' });
  const lista = a.registros.listar(a.gestor1, 'lojas', { empresa_id: a.emp2.id });
  assert.deepEqual(lista.itens.map((l) => l.nome), ['Loja da Um'], 'gestor não vê outra empresa mesmo pedindo');
  assert.equal(erroDe(() => a.registros.obter(a.gestor1, 'lojas', loja2.id)).status, 404);
  assert.equal(erroDe(() => a.registros.atualizar(a.gestor1, 'lojas', loja2.id, { rede: 'x' })).status, 404);
  const criada = a.registros.criar(a.gestor1, 'lojas', { nome: 'Outra', empresa_id: a.emp2.id });
  assert.equal(criada.empresa_id, a.emp1.id, 'empresa_id enviado pelo gestor é ignorado');
  a.fechar();
});

test('referências têm de ser da mesma empresa e respeitar a função', () => {
  const a = ambiente();
  const sup2 = a.registros.criar(a.admin, 'colaboradores', { nome: 'Sup Dois', funcao: 'SUPERVISOR', empresa_id: a.emp2.id });
  const prom1 = a.registros.criar(a.gestor1, 'colaboradores', { nome: 'Prom Um', funcao: 'PROMOTOR' });
  let e = erroDe(() => a.registros.criar(a.gestor1, 'lojas', { nome: 'L', supervisor_id: sup2.id }));
  assert.match(e.detalhes.erros.supervisor_id, /outra empresa/);
  e = erroDe(() => a.registros.criar(a.gestor1, 'lojas', { nome: 'L', supervisor_id: prom1.id }));
  assert.ok(e.detalhes.erros.supervisor_id, 'promotor não pode ser supervisor');
  a.fechar();
});

test('unicidade por empresa, sem diferença de acentos/maiúsculas', () => {
  const a = ambiente();
  a.registros.criar(a.gestor1, 'marcas', { nome: 'Água Boa' });
  const e = erroDe(() => a.registros.criar(a.gestor1, 'marcas', { nome: 'agua  boa' }));
  assert.equal(e.status, 422);
  assert.doesNotThrow(() => a.registros.criar(a.admin, 'marcas', { nome: 'Água Boa', empresa_id: a.emp2.id }));
  a.fechar();
});

test('controlo de versão impede sobrescrever alteração de outra pessoa', () => {
  const a = ambiente();
  const l = a.registros.criar(a.gestor1, 'lojas', { nome: 'Loja V' });
  a.registros.atualizar(a.gestor1, 'lojas', l.id, { rede: 'A', versao: 1 });
  assert.equal(erroDe(() => a.registros.atualizar(a.gestor1, 'lojas', l.id, { rede: 'B', versao: 1 })).status, 409);
  a.fechar();
});

test('produto criado no campo fica pendente e EAN é conferido', () => {
  const a = ambiente();
  const p = a.registros.criar(a.promotor1, 'produtos', { nome: 'Novo', ean: '4006381333932', status: 'ATIVO' });
  assert.equal(p.status, 'PENDENTE');
  assert.equal(p.ean_valido, false);
  assert.equal(erroDe(() => a.registros.atualizar(a.promotor1, 'produtos', p.id, { nome: 'x' })).status, 403);
  a.fechar();
});

test('arquivar, restaurar e excluir com integridade', () => {
  const a = ambiente();
  const prom = a.registros.criar(a.gestor1, 'colaboradores', { nome: 'Ana Silva', funcao: 'PROMOTOR' });
  a.registros.criar(a.gestor1, 'lojas', { nome: 'Loja X', promotor_id: prom.id });
  const arq = a.registros.arquivar(a.gestor1, 'colaboradores', prom.id);
  assert.equal(arq._usos[0].total, 1);
  assert.equal(erroDe(() => a.registros.excluir(a.gestor1, 'colaboradores', prom.id)).status, 403, 'só admin exclui');
  assert.equal(erroDe(() => a.registros.excluir(a.admin, 'colaboradores', prom.id)).status, 409, 'em uso não exclui');
  a.registros.restaurar(a.gestor1, 'colaboradores', prom.id);
  assert.equal(a.registros.obter(a.gestor1, 'colaboradores', prom.id).arquivado, false);
  a.fechar();
});

test('usuários: gestor não cria admin; senha temporária; login e troca', () => {
  const a = ambiente();
  assert.equal(erroDe(() => a.registros.criar(a.gestor1, 'usuarios', { nome: 'X', email: 'x@x.ao', papel: 'admin' })).status, 422);
  const u = a.registros.criar(a.gestor1, 'usuarios', { nome: 'Pro', email: 'Pro@X.ao', papel: 'promotor' });
  const senha = u._segredo.valor;
  assert.equal(u.email, 'pro@x.ao');
  assert.equal(u.senha_hash, undefined, 'hash nunca sai do servidor');
  assert.ok(senha);
  const { usuario, token } = a.acesso.entrar({ email: 'pro@x.ao', senha, ip: 't' });
  assert.equal(usuario.deve_trocar_senha, true);
  assert.equal(erroDe(() => a.acesso.entrar({ email: 'pro@x.ao', senha: 'errada', ip: 't' })).status, 401);
  a.acesso.trocarSenha(usuario, { atual: senha, nova: 'NovaSenha1' }, token);
  assert.ok(a.acesso.entrar({ email: 'pro@x.ao', senha: 'NovaSenha1', ip: 't' }).token);
  a.fechar();
});

test('importação CSV: simula sem gravar, depois grava e atualiza sem duplicar', () => {
  const a = ambiente();
  const csv = 'Nome da loja;Código;Situação;Latitude;Longitude\nLoja A;A1;Ativa;-8,9;13,2\nLoja B;B1;Ativa;;\nLoja A;A1;Ativa;;\n';
  const sim = a.planilhas.importar(a.gestor1, 'lojas', { csv, simular: true });
  assert.equal(sim.criados, 2);
  assert.equal(sim.erros.length, 1, 'linha repetida no arquivo');
  assert.equal(a.registros.listar(a.gestor1, 'lojas').total, 0, 'simulação não grava');
  a.planilhas.importar(a.gestor1, 'lojas', { csv, simular: false });
  const r2 = a.planilhas.importar(a.gestor1, 'lojas', { csv: 'Código;Rede\nA1;Kero\n', simular: false });
  assert.equal(r2.atualizados, 1);
  const lojaA = a.registros.listar(a.gestor1, 'lojas', { q: 'loja a' }).itens[0];
  assert.equal(lojaA.rede, 'Kero');
  assert.equal(lojaA.latitude, -8.9, 'célula vazia não apaga');
  assert.equal(a.registros.listar(a.gestor1, 'lojas').total, 2);
  a.fechar();
});

test('painel conta pendências e duplicados', () => {
  const a = ambiente();
  a.registros.criar(a.gestor1, 'lojas', { nome: 'Sem GPS' });
  a.registros.criar(a.gestor1, 'produtos', { nome: 'Leite' });
  a.registros.criar(a.gestor1, 'produtos', { nome: 'leite', ean: '96385074' });
  const r = a.painel.resumo(a.gestor1);
  const lojas = r.recursos.find((x) => x.recurso === 'lojas');
  assert.ok(lojas.pendencias.some((p) => p.chave === 'sem_gps'));
  assert.equal(r.duplicados.filter((d) => d.recurso === 'produtos').length, 1);
  a.fechar();
});

test('dados persistem em disco e são relidos', async () => {
  const a = ambiente();
  a.registros.criar(a.gestor1, 'marcas', { nome: 'Persistente' });
  const { criarArmazenamento } = await import('../src/nucleo/servidor/armazenamento.ts');
  const outro = criarArmazenamento(a.config);
  assert.ok(outro.todos('marcas').some((m) => m.nome === 'Persistente'));
  outro.fechar();
  a.fechar();
});

test('ações declaradas pelo módulo: redefinir senha', () => {
  const a = ambiente();
  const u = a.registros.criar(a.gestor1, 'usuarios', { nome: 'Rui', email: 'rui@x.ao', papel: 'supervisor' });
  const r = a.registros.executarAcao(a.gestor1, 'usuarios', u.id, 'redefinir_senha');
  assert.ok(r._segredo.valor && r._segredo.valor !== u._segredo.valor);
  assert.equal(erroDe(() => a.registros.executarAcao(a.promotor1, 'usuarios', u.id, 'redefinir_senha')).status, 403);
  assert.equal(erroDe(() => a.registros.executarAcao(a.gestor1, 'usuarios', u.id, 'inexistente')).status, 404);
  assert.equal(erroDe(() => a.registros.arquivar({ ...a.gestor1, id: u.id }, 'usuarios', u.id)).status, 409, 'não arquiva o próprio acesso');
  a.fechar();
});

test('excluir empresa só sem dados ligados', () => {
  const a = ambiente();
  a.registros.criar(a.admin, 'lojas', { nome: 'L', empresa_id: a.emp2.id });
  a.registros.arquivar(a.admin, 'empresas', a.emp2.id);
  assert.equal(erroDe(() => a.registros.excluir(a.admin, 'empresas', a.emp2.id)).status, 409);
  a.fechar();
});
