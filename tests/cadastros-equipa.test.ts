// Cadastro da equipa (réplica de CadastroEquipa do Base44): uma trava, um teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';
import { proximaMatriculaEquipa, permissoesEfetivas } from '../src/modulos/organizacao/recursos/cadastros-equipa.ts';

type ErroApi = { status: number; detalhes: { erros: Record<string, string> } };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;
const R = 'cadastros_equipa';

test('trava: só a administração (gestor, supervisor, promotor e cliente sem acesso)', () => {
  const t = ambiente();
  try {
    t.registros.criar(t.admin, R, { nome: 'Ana Silva', email: 'ana@x.ao', empresa_id: t.emp1.id });
    const supervisor = { id: 'u-s1', nome: 'Sup', papel: 'supervisor', ativo: true, empresa_id: t.emp1.id };
    const cliente = { id: 'u-c1', nome: 'Cli', papel: 'cliente', ativo: true, empresa_id: t.emp1.id };
    for (const u of [t.gestor1, supervisor, t.promotor1, cliente]) assert.equal(erroDe(() => t.registros.listar(u, R, {})).status, 403);
  } finally { t.fechar(); }
});

test('trava: nome mínimo 3, e-mail válido e único; convite e acesso nascem do servidor', () => {
  const t = ambiente();
  try {
    const a = t.registros.criar(t.admin, R, { nome: 'Ana Silva', email: ' ANA@x.ao ', estado_convite: 'ACEITE', estado_acesso: 'ATIVO', user_id: 'u9', empresa_id: t.emp1.id });
    assert.equal(a.email, 'ana@x.ao');
    assert.equal(a.estado_convite, 'POR_CONVIDAR');
    assert.equal(a.estado_acesso, 'A_CONFIGURAR');
    assert.equal(a.user_id, null);
    assert.ok(erroDe(() => t.registros.criar(t.admin, R, { nome: 'Ab', email: 'b@x.ao', empresa_id: t.emp1.id })).detalhes.erros.nome);
    assert.ok(erroDe(() => t.registros.criar(t.admin, R, { nome: 'Bela Dias', email: 'sem-arroba', empresa_id: t.emp1.id })).detalhes.erros.email);
    assert.ok(erroDe(() => t.registros.criar(t.admin, R, { nome: 'Outra Ana', email: 'ana@x.ao', empresa_id: t.emp1.id })).detalhes.erros.email);
    const b = t.registros.atualizar(t.admin, R, a.id, { estado_acesso: 'ATIVO' });
    assert.equal(b.estado_acesso, 'A_CONFIGURAR');
  } finally { t.fechar(); }
});

test('trava: permissões operacionais só para VENDEDOR; CLIENTE exige conta contratante', () => {
  const t = ambiente();
  try {
    assert.ok(erroDe(() => t.registros.criar(t.admin, R, { nome: 'Motorista Um', email: 'm@x.ao', funcao: 'MOTORISTA', pode_marketing: true, empresa_id: t.emp1.id })).detalhes.erros.pode_marketing);
    const v = t.registros.criar(t.admin, R, { nome: 'Vendedor Um', email: 'v@x.ao', funcao: 'VENDEDOR', pode_marketing: true, alcance_conta: true, empresa_id: t.emp1.id });
    assert.equal(v.pode_marketing, true);
    assert.ok(erroDe(() => t.registros.atualizar(t.admin, R, v.id, { funcao: 'GESTOR' })).detalhes.erros.pode_marketing);
    assert.ok(erroDe(() => t.registros.criar(t.admin, R, { nome: 'Cliente Um', email: 'c@x.ao', funcao: 'CLIENTE', empresa_id: t.emp1.id })).detalhes.erros.conta_contratante_id);
    const c = t.registros.criar(t.admin, R, { nome: 'Cliente Um', email: 'c@x.ao', funcao: 'CLIENTE', conta_contratante_id: t.emp2.id, empresa_id: t.emp1.id });
    assert.equal(c.funcao, 'CLIENTE');
  } finally { t.fechar(); }
});

test('trava: supervisor previsto tem de existir, estar ativo e ter função de chefia', () => {
  const t = ambiente();
  try {
    const promotor = t.registros.criar(t.admin, 'colaboradores', { nome: 'Pedro Promotor', funcao: 'PROMOTOR', empresa_id: t.emp1.id });
    const sup = t.registros.criar(t.admin, 'colaboradores', { nome: 'Sara Supervisora', funcao: 'SUPERVISOR', empresa_id: t.emp1.id });
    assert.ok(erroDe(() => t.registros.criar(t.admin, R, { nome: 'Ana Silva', email: 'a@x.ao', supervisor_id: promotor.id, empresa_id: t.emp1.id })).detalhes.erros.supervisor_id);
    assert.ok(erroDe(() => t.registros.criar(t.admin, R, { nome: 'Ana Silva', email: 'a@x.ao', supervisor_id: 'nao-existe', empresa_id: t.emp1.id })).status >= 400);
    const inativo = t.registros.criar(t.admin, 'colaboradores', { nome: 'Ivo Inativo', funcao: 'SUPERVISOR', status: 'INATIVO', empresa_id: t.emp1.id });
    assert.ok(erroDe(() => t.registros.criar(t.admin, R, { nome: 'Ana Silva', email: 'a@x.ao', supervisor_id: inativo.id, empresa_id: t.emp1.id })).detalhes.erros.supervisor_id);
    assert.equal(t.registros.criar(t.admin, R, { nome: 'Ana Silva', email: 'a@x.ao', supervisor_id: sup.id, empresa_id: t.emp1.id }).supervisor_id, sup.id);
  } finally { t.fechar(); }
});

test('trava: matrícula USR-NNNNNN gerada e única na empresa; arquivado liberta o e-mail', () => {
  const t = ambiente();
  try {
    const a = t.registros.criar(t.admin, R, { nome: 'Ana Silva', email: 'a@x.ao', empresa_id: t.emp1.id });
    const b = t.registros.criar(t.admin, R, { nome: 'Bela Dias', email: 'b@x.ao', empresa_id: t.emp1.id });
    assert.equal(a.matricula, 'USR-000001');
    assert.equal(b.matricula, 'USR-000002');
    assert.ok(erroDe(() => t.registros.atualizar(t.admin, R, b.id, { matricula: 'USR-000001' })).detalhes.erros.matricula);
    t.registros.arquivar(t.admin, R, a.id);
    assert.equal(t.registros.criar(t.admin, R, { nome: 'Ana Nova', email: 'a@x.ao', empresa_id: t.emp1.id }).email, 'a@x.ao');
  } finally { t.fechar(); }
});

test('trava: cadastro arquivado não se edita', () => {
  const t = ambiente();
  try {
    const a = t.registros.criar(t.admin, R, { nome: 'Ana Silva', email: 'a@x.ao', empresa_id: t.emp1.id });
    t.registros.arquivar(t.admin, R, a.id);
    assert.ok(erroDe(() => t.registros.atualizar(t.admin, R, a.id, { nome: 'Ana Maria' })).status >= 400);
  } finally { t.fechar(); }
});

test('regras puras: próxima matrícula e permissões efetivas (fora de VENDEDOR nenhuma)', () => {
  assert.equal(proximaMatriculaEquipa([]), 'USR-000001');
  assert.equal(proximaMatriculaEquipa(['USR-000009', 'X']), 'USR-000010');
  assert.equal(permissoesEfetivas({ funcao: 'GESTOR', pode_marketing: true }).pode_marketing, false);
  assert.equal(permissoesEfetivas({ funcao: 'VENDEDOR', pode_marketing: true }).pode_marketing, true);
});

test('trava: convite e acesso só mudam por ações (convidar, cancelar, expirar, desativar, reativar), não pelo formulário', () => {
  const t = ambiente();
  try {
    const a = t.registros.criar(t.admin, R, { nome: 'Ana Silva', email: 'ana@x.ao', funcao: 'VENDEDOR', empresa_id: t.emp1.id });
    assert.equal(erroDe(() => t.registros.executarAcao(t.gestor1, R, a.id, 'convidar')).status, 403);
    assert.equal((t.registros.executarAcao(t.admin, R, a.id, 'convidar') as { estado_convite: string }).estado_convite, 'PENDENTE');
    assert.equal(erroDe(() => t.registros.executarAcao(t.admin, R, a.id, 'convidar')).status, 403);
    assert.equal((t.registros.executarAcao(t.admin, R, a.id, 'cancelar_convite') as { estado_convite: string }).estado_convite, 'CANCELADO');
    t.registros.executarAcao(t.admin, R, a.id, 'convidar'); // reenvio permitido
    assert.equal((t.registros.executarAcao(t.admin, R, a.id, 'expirar') as { estado_convite: string }).estado_convite, 'EXPIRADO');
    assert.equal(erroDe(() => t.registros.executarAcao(t.admin, R, a.id, 'desativar')).status, 403); 
    assert.equal(erroDe(() => t.registros.executarAcao(t.admin, R, a.id, 'reativar')).status, 403);
  } finally { t.fechar(); }
});

test('trava: não se desativa o último administrador ativo', () => {
  const t = ambiente();
  try {
    const a = t.registros.criar(t.admin, R, { nome: 'Ana Admin', email: 'adm@x.ao', funcao: 'ADMIN', empresa_id: t.emp1.id });
    t.registros.atualizar(t.admin, R, a.id, {}, { porServico: true, definir: { estado_acesso: 'ATIVO' } });
    assert.equal(erroDe(() => t.registros.executarAcao(t.admin, R, a.id, 'desativar')).status, 403);
  } finally { t.fechar(); }
});

test('trava: aceitar o convite exige utilizador com o mesmo e-mail, associa-o, ativa o acesso e não repete', () => {
  const t = ambiente();
  try {
    const a = t.registros.criar(t.admin, R, { nome: 'Ana Silva', email: 'ana@x.ao', funcao: 'GESTOR', empresa_id: t.emp1.id });
    assert.equal(erroDe(() => t.registros.executarAcao(t.admin, R, a.id, 'aceitar')).status, 403); // ainda por convidar
    t.registros.executarAcao(t.admin, R, a.id, 'convidar');
    assert.equal(erroDe(() => t.registros.executarAcao(t.admin, R, a.id, 'aceitar')).status, 409); // sem utilizador
    t.registros.criar(t.admin, 'usuarios', { nome: 'Ana Outra', email: 'ana@x.ao', papel: 'gestor', empresa_id: t.emp2.id });
    assert.equal(erroDe(() => t.registros.executarAcao(t.admin, R, a.id, 'aceitar')).status, 409); // utilizador de outra empresa
    t.registros.atualizar(t.admin, 'usuarios', String(t.store.todos('usuarios').find((x) => x['email'] === 'ana@x.ao')?.id), { email: 'outra@x.ao' });
    const u = t.registros.criar(t.admin, 'usuarios', { nome: 'Ana', email: 'ANA@x.ao', papel: 'gestor', empresa_id: t.emp1.id });
    const b = t.registros.executarAcao(t.admin, R, a.id, 'aceitar') as { estado_convite: string; estado_acesso: string; user_id: string };
    assert.deepEqual([b.estado_convite, b.estado_acesso, b.user_id], ['ACEITE', 'ATIVO', u.id]);
    assert.equal(erroDe(() => t.registros.executarAcao(t.admin, R, a.id, 'aceitar')).status, 403); // já aceite
    const c = t.registros.criar(t.admin, R, { nome: 'Outra Ana', email: 'ana2@x.ao', funcao: 'GESTOR', empresa_id: t.emp1.id });
    t.registros.executarAcao(t.admin, R, c.id, 'convidar');
    t.registros.atualizar(t.admin, 'usuarios', u.id, { email: 'ana2@x.ao' });
    assert.equal(erroDe(() => t.registros.executarAcao(t.admin, R, c.id, 'aceitar')).status, 409); // utilizador já associado
  } finally { t.fechar(); }
});

test('trava: ficha de função própria só de uma ficha ativa da empresa; vazio = a do cargo', () => {
  const t = ambiente();
  try {
    const f = t.registros.criar(t.admin, 'fichas_funcao', { codigo: 'REP', nome_funcao: 'Vendedor', empresa_id: t.emp1.id });
    const off = t.registros.criar(t.admin, 'fichas_funcao', { codigo: 'SUP', nome_funcao: 'Antiga', ativo: false, empresa_id: t.emp1.id });
    const a = t.registros.criar(t.admin, R, { nome: 'Ana Silva', email: 'ana@x.ao', funcao_ficha_id: f.id, empresa_id: t.emp1.id });
    assert.equal(a.funcao_ficha_id, f.id);
    const b = t.registros.criar(t.admin, R, { nome: 'Bela Dias', email: 'bela@x.ao', empresa_id: t.emp1.id });
    assert.equal(b.funcao_ficha_id ?? null, null);
    assert.ok(erroDe(() => t.registros.criar(t.admin, R, { nome: 'Caio Melo', email: 'c@x.ao', funcao_ficha_id: 'nao-existe', empresa_id: t.emp1.id })).detalhes.erros.funcao_ficha_id);
    assert.ok(erroDe(() => t.registros.criar(t.admin, R, { nome: 'Caio Melo', email: 'c@x.ao', funcao_ficha_id: off.id, empresa_id: t.emp1.id })).detalhes.erros.funcao_ficha_id);
    const outra = t.registros.criar(t.admin, 'fichas_funcao', { codigo: 'REP', nome_funcao: 'Outra empresa', empresa_id: t.emp2.id });
    assert.ok(erroDe(() => t.registros.criar(t.admin, R, { nome: 'Caio Melo', email: 'c@x.ao', funcao_ficha_id: outra.id, empresa_id: t.emp1.id })).detalhes.erros.funcao_ficha_id);
  } finally { t.fechar(); }
});

test('trava: datas do convite carimbadas só pelo servidor (envio, prazo de 7 dias, aceitação)', () => {
  const t = ambiente();
  try {
    const a = t.registros.criar(t.admin, R, { nome: 'Ana Silva', email: 'ana@x.ao', funcao: 'GESTOR', empresa_id: t.emp1.id, convite_enviado_em: '2000-01-01T00:00:00.000Z', convite_aceite_em: '2000-01-01T00:00:00.000Z' });
    assert.equal(a.convite_enviado_em ?? null, null);
    assert.equal(a.convite_aceite_em ?? null, null);
    const c = t.registros.executarAcao(t.admin, R, a.id, 'convidar') as { convite_enviado_em: string; convite_expira_em: string; convite_aceite_em: string | null };
    const dias = (Date.parse(c.convite_expira_em) - Date.parse(c.convite_enviado_em)) / 86400000;
    assert.equal(Math.round(dias), 7);
    assert.equal(c.convite_aceite_em ?? null, null);
    t.registros.criar(t.admin, 'usuarios', { nome: 'Ana', email: 'ana@x.ao', papel: 'gestor', empresa_id: t.emp1.id });
    const b = t.registros.executarAcao(t.admin, R, a.id, 'aceitar') as { convite_enviado_em: string; convite_aceite_em: string };
    assert.equal(b.convite_enviado_em, c.convite_enviado_em);
    assert.ok(Date.parse(b.convite_aceite_em) >= Date.parse(c.convite_enviado_em));
  } finally { t.fechar(); }
});

import { perfilAoAceitar, PAPEL_POR_FUNCAO } from '../src/modulos/organizacao/acesso-equipa.ts';

test('regras puras T53o: perfil por função, nunca rebaixa, nunca o próprio ator, admin só por admin', () => {
  const c = { ator_user_id: 'a1', ator_admin: true, administradores_ativos: 2 };
  assert.deepEqual(perfilAoAceitar('SUPERVISOR', { id: 'u', papel: 'promotor' }, c), { ok: true, papel: 'supervisor', mudou: true });
  assert.deepEqual(perfilAoAceitar('VENDEDOR', { id: 'u', papel: 'gestor' }, c), { ok: true, papel: 'gestor', mudou: false }); // não rebaixa
  assert.deepEqual(perfilAoAceitar('ADMIN', { id: 'a1', papel: 'gestor' }, c), { ok: true, papel: 'gestor', mudou: false }); // próprio ator
  assert.deepEqual(perfilAoAceitar('GESTOR', { id: 'u', papel: 'admin' }, { ...c, administradores_ativos: 1 }), { ok: true, papel: 'admin', mudou: false }); // último admin
  assert.equal(perfilAoAceitar('ADMIN', { id: 'u', papel: 'gestor' }, { ...c, ator_admin: false }).ok, false);
  assert.equal(PAPEL_POR_FUNCAO.COORDENADORA, 'gestor');
});

test('trava T53o: aceitar aplica o perfil do utilizador segundo a função e nunca rebaixa', () => {
  const t = ambiente();
  try {
    const u = t.registros.criar(t.admin, 'usuarios', { nome: 'Rui', email: 'rui@x.ao', papel: 'promotor', empresa_id: t.emp1.id });
    const a = t.registros.criar(t.admin, R, { nome: 'Rui Dias', email: 'rui@x.ao', funcao: 'SUPERVISOR', empresa_id: t.emp1.id });
    t.registros.executarAcao(t.admin, R, a.id, 'convidar');
    t.registros.executarAcao(t.admin, R, a.id, 'aceitar');
    assert.equal(t.store.obter('usuarios', u.id)?.['papel'], 'supervisor');
    const v = t.registros.criar(t.admin, 'usuarios', { nome: 'Eva', email: 'eva@x.ao', papel: 'gestor', empresa_id: t.emp1.id });
    const b = t.registros.criar(t.admin, R, { nome: 'Eva Reis', email: 'eva@x.ao', funcao: 'VENDEDOR', empresa_id: t.emp1.id });
    t.registros.executarAcao(t.admin, R, b.id, 'convidar');
    t.registros.executarAcao(t.admin, R, b.id, 'aceitar');
    assert.equal(t.store.obter('usuarios', v.id)?.['papel'], 'gestor');
  } finally { t.fechar(); }
});
