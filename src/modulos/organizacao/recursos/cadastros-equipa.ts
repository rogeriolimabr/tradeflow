import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { FUNCOES_CHEFIA } from '../opcoes.js';
import { aplicarAcaoAcesso, perfilAoAceitar, DIAS_VALIDADE_CONVITE, type AcaoAcesso, type CadastroParaAcesso } from '../acesso-equipa.ts';
import type { DefAcao } from '../../../nucleo/tipos.ts';
import { ehAdmin } from '../../../nucleo/papel.ts';
import { exigirFuncaoEquipa } from '../regras.ts';

export const FUNCOES_EQUIPA = ['ADMIN', 'GESTOR', 'COORDENADORA', 'SUPERVISOR', 'VENDEDOR', 'MOTORISTA', 'ARMAZEM', 'FINANCEIRO', 'MARKETING', 'CLIENTE'] as const;
/** Permissões operacionais (olivePermissoes do Base44): só o perfil VENDEDOR as pode receber. */
export const PERMISSOES_OPERACIONAIS = ['alcance_conta', 'pode_marketing', 'pode_recebimentos', 'pode_cancelar_pedido'] as const;

/** Próxima matrícula USR-NNNNNN: maior sequência existente + 1 (nunca repete). */
export function proximaMatriculaEquipa(existentes: readonly string[]): string {
  const maior = existentes.filter((m) => m.startsWith('USR-')).reduce((a, m) => Math.max(a, Number(m.slice(4)) || 0), 0);
  return `USR-${String(maior + 1).padStart(6, '0')}`;
}

/** Fora do perfil VENDEDOR nenhuma permissão operacional se aplica (sem herança silenciosa). */
// tipo-unknown: registo vindo de gravação, de qualquer tipo
export function permissoesEfetivas(r: Record<string, unknown>): Record<string, boolean> {
  return Object.fromEntries(PERMISSOES_OPERACIONAIS.map((n) => [n, r.funcao === 'VENDEDOR' && Boolean(r[n])]));
}

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
// tipo-unknown: valor de campo de formulário, de qualquer tipo
const sim = (v: unknown) => v === true || v === 1;

/**
 * Cadastro da equipa (réplica de CadastroEquipa do Base44): prepara a função e as permissões antes de a pessoa
 * existir no app. Só a administração; o cadastro não concede acesso (convite e acesso são só do servidor).
 */
const ACOES_ACESSO: readonly { chave: AcaoAcesso; rotulo: string; icone: string; visivel: (r: CadastroParaAcesso) => boolean; confirmar?: DefAcao['confirmar'] }[] = [
  { chave: 'convidar', rotulo: 'Enviar convite', icone: 'enviar', visivel: (r) => r.estado_convite !== 'PENDENTE' && r.estado_convite !== 'ACEITE' },
  { chave: 'aceitar', rotulo: 'Registar aceitação', icone: 'ok', visivel: (r) => r.estado_convite === 'PENDENTE' },
  { chave: 'cancelar_convite', rotulo: 'Cancelar convite', icone: 'alerta', visivel: (r) => r.estado_convite === 'PENDENTE' },
  { chave: 'expirar', rotulo: 'Marcar convite expirado', icone: 'alerta', visivel: (r) => r.estado_convite === 'PENDENTE' },
  { chave: 'desativar', rotulo: 'Desativar acesso', icone: 'alerta', visivel: (r) => r.estado_acesso === 'ATIVO', confirmar: { titulo: 'Desativar o acesso?', texto: 'A pessoa deixa de entrar na app até o acesso ser reativado.', rotulo: 'Desativar' } },
  { chave: 'reativar', rotulo: 'Reativar acesso', icone: 'ok', visivel: (r) => r.estado_acesso === 'INATIVO' },
];

// tipo-unknown: registo vindo da base, de qualquer tipo
const paraAcesso = (r: Record<string, unknown>): CadastroParaAcesso => ({
  arquivado: Boolean(r.arquivado), email: String(r.email ?? ''), user_id: vazio(r.user_id) ? null : String(r.user_id),
  estado_convite: r.estado_convite as CadastroParaAcesso['estado_convite'], estado_acesso: r.estado_acesso as CadastroParaAcesso['estado_acesso'], funcao: String(r.funcao),
});

/** Ações de convite e acesso: os estados só mudam por aqui (regras de aplicarAcaoAcesso), nunca pelo formulário. */
const acoesAcesso: readonly DefAcao[] = ACOES_ACESSO.map((a) => ({
  chave: a.chave, rotulo: a.rotulo, icone: a.icone, permissao: 'editar', confirmar: a.confirmar,
  visivel: (r) => !r.arquivado && a.visivel(paraAcesso(r)),
  executar: ({ registro, usuario, servicos }) => {
    // Matriz por função (T53m): quem tem cadastro ATIVO só gere acessos se a sua função o permitir (gerir_acessos).
    exigirFuncaoEquipa(servicos.store, usuario, 'gerir_acessos');
    const admins = servicos.store.todos('cadastros_equipa').filter((c) => c.empresa_id === registro.empresa_id && !c.arquivado && c.funcao === 'ADMIN' && c.estado_acesso === 'ATIVO').length;
    const r = aplicarAcaoAcesso(paraAcesso(registro), a.chave, { ator_user_id: usuario.id, administradores_ativos: admins });
    if (!r.ok) throw Object.assign(new Error(r.erro), { status: r.estado });
    const definir: Record<string, string | null> = { estado_convite: r.estado_convite, estado_acesso: r.estado_acesso };
    // Datas do convite carimbadas só pelo servidor (convite_enviado_em/convite_expira_em/convite_aceite_em do Base44).
    const agora = new Date();
    if (a.chave === 'convidar') {
      definir.convite_enviado_em = agora.toISOString();
      definir.convite_expira_em = new Date(agora.getTime() + DIAS_VALIDADE_CONVITE * 86400000).toISOString();
    }
    if (a.chave === 'aceitar') {
      definir.convite_aceite_em = agora.toISOString();
      if (vazio(registro.convite_enviado_em)) definir.convite_enviado_em = agora.toISOString();
      // Aceitar associa o cadastro ao utilizador real com o mesmo e-mail (um utilizador só serve um cadastro).
      const email = String(registro.email ?? '').trim().toLowerCase();
      const u = servicos.store.todos('usuarios').find((x) => !x.arquivado && (x.empresa_id ?? null) === (registro.empresa_id ?? null) && String(x['email'] ?? '').trim().toLowerCase() === email);
      if (!u) throw Object.assign(new Error('Ainda não existe utilizador com este e-mail: a pessoa tem de entrar na app primeiro.'), { status: 409 });
      if (servicos.store.todos('cadastros_equipa').some((c) => c.id !== registro.id && c.empresa_id === registro.empresa_id && !c.arquivado && c.user_id === u.id)) throw Object.assign(new Error('Este utilizador já está associado a outro cadastro.'), { status: 409 });
      definir.user_id = String(u.id);
      // Perfil de acesso segundo a função (nunca rebaixa, nunca o próprio ator nem o último admin).
      const adminsUsr = servicos.store.todos('usuarios').filter((x) => !x.arquivado && x.empresa_id === u.empresa_id && x['ativo'] && ehAdmin({ papel: String(x['papel'] ?? '') })).length;
      const perfil = perfilAoAceitar(String(registro.funcao), { id: String(u.id), papel: String(u['papel'] ?? '') }, { ator_user_id: usuario.id, ator_admin: ehAdmin(usuario), administradores_ativos: adminsUsr });
      if (!perfil.ok) throw Object.assign(new Error(perfil.erro), { status: perfil.estado });
      if (perfil.mudou) servicos.registros.atualizar(usuario, 'usuarios', String(u.id), {}, { porServico: true, definir: { papel: perfil.papel } });
    }
    return servicos.registros.atualizar(usuario, 'cadastros_equipa', String(registro.id), {}, { porServico: true, definir });
  },
}));

export const cadastrosEquipa = definirRecurso({
  nome: 'cadastros_equipa',
  rotulo: 'Cadastro da equipa',
  singular: 'Cadastro de equipa',
  icone: 'pessoa',
  campoTitulo: 'nome',
  ordemPadrao: 'nome',
  descricao: 'Prepara função e permissões de quem ainda não tem acesso. Preparar não concede acesso.',
  campos: [
    { nome: 'matricula', rotulo: 'Matrícula', tipo: 'texto', max: 40, lista: true },
    { nome: 'nome', rotulo: 'Nome', tipo: 'texto', obrigatorio: true, min: 3, max: 120, lista: true },
    { nome: 'email', rotulo: 'E-mail', tipo: 'email', obrigatorio: true, lista: true },
    { nome: 'funcao', rotulo: 'Função', tipo: 'enum', opcoes: FUNCOES_EQUIPA.map((v) => op(v, v.charAt(0) + v.slice(1).toLowerCase())), obrigatorio: true, padrao: 'VENDEDOR', lista: true, filtro: true },
    { nome: 'supervisor_id', rotulo: 'Supervisor previsto', tipo: 'ref', ref: 'colaboradores', refFiltro: { funcao: FUNCOES_CHEFIA } },
    { nome: 'funcao_ficha_id', rotulo: 'Ficha de função', tipo: 'ref', ref: 'fichas_funcao' },
    { nome: 'conta_contratante_id', rotulo: 'Conta contratante', tipo: 'ref', ref: 'empresas' },
    { nome: 'pode_aprovar', rotulo: 'Pode aprovar', tipo: 'booleano', padrao: false },
    { nome: 'pode_exportar', rotulo: 'Pode exportar', tipo: 'booleano', padrao: false },
    { nome: 'alcance_conta', rotulo: 'Âmbito de conta (só vendedor)', tipo: 'booleano', padrao: false },
    { nome: 'pode_marketing', rotulo: 'Marketing (só vendedor)', tipo: 'booleano', padrao: false },
    { nome: 'pode_recebimentos', rotulo: 'Recebimentos por validar (só vendedor)', tipo: 'booleano', padrao: false },
    { nome: 'pode_cancelar_pedido', rotulo: 'Cancelar pedido antes de aprovação (só vendedor)', tipo: 'booleano', padrao: false },
    { nome: 'estado_convite', rotulo: 'Convite', tipo: 'enum', opcoes: [op('POR_CONVIDAR', 'Por convidar', 'amarelo'), op('PENDENTE', 'Pendente', 'azul'), op('ACEITE', 'Aceite', 'verde'), op('EXPIRADO', 'Expirado'), op('CANCELADO', 'Cancelado')], somenteLeitura: true, padrao: 'POR_CONVIDAR', lista: true, filtro: true },
    { nome: 'estado_acesso', rotulo: 'Acesso', tipo: 'enum', opcoes: [op('A_CONFIGURAR', 'A configurar', 'amarelo'), op('ATIVO', 'Ativo', 'verde'), op('INATIVO', 'Inativo')], somenteLeitura: true, padrao: 'A_CONFIGURAR', lista: true, filtro: true },
    { nome: 'convite_enviado_em', rotulo: 'Convite enviado em', tipo: 'texto', somenteLeitura: true, max: 40 },
    { nome: 'convite_expira_em', rotulo: 'Prazo do convite', tipo: 'texto', somenteLeitura: true, max: 40 },
    { nome: 'convite_aceite_em', rotulo: 'Convite aceite em', tipo: 'texto', somenteLeitura: true, max: 40 },
    { nome: 'user_id', rotulo: 'Utilizador associado', tipo: 'texto', somenteLeitura: true, max: 64 },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'texto', max: 300 },
  ],
  distribuicoes: [{ titulo: 'Cadastros por função', campo: 'funcao' }],
  acoes: acoesAcesso,
  regras: {
    antesDeGravar({ usuario, atual, entrada, valores, final, erros, servicos }) {
      const set = (k: string, v: string | number | boolean | null) => { valores[k] = v; final[k] = v; };
      const todos = servicos.store.todos('cadastros_equipa').filter((c) => c.empresa_id === (atual?.empresa_id ?? usuario.empresa_id ?? entrada.empresa_id ?? null));
      // Convite, acesso e utilizador são do servidor: nascem POR_CONVIDAR / A_CONFIGURAR e o cliente não os muda.
      for (const [k, v] of [['estado_convite', 'POR_CONVIDAR'], ['estado_acesso', 'A_CONFIGURAR'], ['user_id', null], ['convite_enviado_em', null], ['convite_expira_em', null], ['convite_aceite_em', null]] as const) set(k, atual ? ((atual[k] as string | null) ?? null) : v);
      if (atual) {
        if (!vazio(atual.user_id)) erros.nome = 'Cadastro já associado a um utilizador: altere o perfil de acesso, não o cadastro.';
        if (atual.arquivado) erros.nome = 'Pedido de acesso arquivado: prepare um cadastro novo para esta pessoa.';
      }
      const email = String(final.email ?? '').trim().toLowerCase();
      if (!EMAIL.test(email)) erros.email = 'Email inválido.';
      else {
        set('email', email);
        if (todos.some((c) => !c.arquivado && c.id !== atual?.id && String(c.email).toLowerCase() === email)) erros.email = 'Já existe um cadastro para este e-mail.';
      }
      if (String(final.nome ?? '').trim().length < 3) erros.nome = erros.nome ?? 'O nome tem de ter pelo menos 3 letras.';
      // Permissões operacionais só para VENDEDOR; fora dele recusam-se (não se herdam em silêncio).
      for (const n of PERMISSOES_OPERACIONAIS) if (sim(final[n]) && final.funcao !== 'VENDEDOR') erros[n] = `Só o perfil VENDEDOR pode ter esta permissão (função ${String(final.funcao)}).`;
      if (final.funcao === 'CLIENTE' && vazio(final.conta_contratante_id)) erros.conta_contratante_id = 'A função CLIENTE exige a conta contratante do cliente.';
      if (!vazio(final.supervisor_id)) {
        const s = servicos.store.obter('colaboradores', String(final.supervisor_id));
        if (!s || s.status !== 'ATIVO') erros.supervisor_id = 'Supervisor inexistente ou com acesso não ativo.';
        else if (!(FUNCOES_CHEFIA as readonly string[]).includes(String(s.funcao))) erros.supervisor_id = 'O supervisor indicado não tem função de gestão.';
      }
      // Ficha de função própria (funcao_ficha_id do Base44): vazio = a do próprio cargo; só uma ficha ativa da mesma empresa.
      if (!vazio(final.funcao_ficha_id)) {
        const f = servicos.store.obter('fichas_funcao', String(final.funcao_ficha_id));
        if (!f || f.arquivado || f.empresa_id !== (atual?.empresa_id ?? usuario.empresa_id ?? entrada.empresa_id ?? null)) erros.funcao_ficha_id = 'Ficha de função inexistente.';
        else if (!f.ativo) erros.funcao_ficha_id = 'A ficha de função indicada está inativa.';
      }
      // Matrícula: gerada se vazia; única na empresa.
      if (vazio(final.matricula)) set('matricula', proximaMatriculaEquipa(todos.map((c) => String(c.matricula))));
      else if (todos.some((c) => c.id !== atual?.id && c.matricula === final.matricula)) erros.matricula = 'Matrícula já usada.';
    },
  },
});
