import { definirRecurso } from '../../../nucleo/definir.ts';
import { errosDuplicada } from '../acessos.ts';

/**
 * Conta sem perfil (réplica de ContaSemPerfilCampo): conta que abriu o app mas não tem ficha. Só a gestão vê e trata. Uma por utilizador
 * e por e-mail. Marcar como duplicada exige o e-mail correto (diferente do da conta); quem marcou e quando vêm do servidor, e
 * desmarcar limpa a marca. Não se arquiva.
 */
export const contasSemPerfilCampo = definirRecurso({
  nome: 'contas_sem_perfil_campo',
  rotulo: 'Contas sem perfil',
  singular: 'Conta sem perfil',
  icone: 'lista',
  campoTitulo: 'email',
  ordemPadrao: '-ultimo_acesso',
  descricao: 'Contas que entraram sem ficha de colaborador.',
  campos: [
    { nome: 'user_id', rotulo: 'Utilizador', tipo: 'texto', obrigatorio: true, max: 80, filtro: true },
    { nome: 'email', rotulo: 'E-mail', tipo: 'texto', obrigatorio: true, max: 200, lista: true, busca: true },
    { nome: 'nome', rotulo: 'Nome', tipo: 'texto', max: 200, lista: true },
    { nome: 'ultimo_acesso', rotulo: 'Último acesso', tipo: 'dataHora', lista: true },
    { nome: 'rota', rotulo: 'Rota', tipo: 'texto', max: 200 },
    { nome: 'marcado_duplicado', rotulo: 'Duplicada', tipo: 'booleano', padrao: false, lista: true, filtro: true },
    { nome: 'email_correto', rotulo: 'E-mail correto', tipo: 'texto', max: 200 },
    { nome: 'marcado_por_id', rotulo: 'Marcada por (id)', tipo: 'texto', max: 80, somenteLeitura: true },
    { nome: 'marcado_por_nome', rotulo: 'Marcada por', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'marcado_em', rotulo: 'Marcada em', tipo: 'dataHora', somenteLeitura: true },
  ],
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario }) {
      const recusar = (campo: string, mensagem: string) => { erros[campo] = mensagem; };
      const fixar = (k: string, v: string | null) => { valores[k] = v; final[k] = v; };
      if (atual && String(final.user_id) !== String(atual.user_id)) { recusar('user_id', 'A conta não muda.'); return; }
      const email = String(final.email ?? '').trim().toLowerCase();
      fixar('email', email);
      const outra = servicos.store.todos('contas_sem_perfil_campo').some((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.id !== atual?.id
        && (r.user_id === final.user_id || String(r.email).toLowerCase() === email));
      if (outra) { erros.email = 'Esta conta já está registada.'; return; }
      if (final.marcado_duplicado) {
        Object.assign(erros, errosDuplicada(email, String(final.email_correto ?? '')));
        if (Object.keys(erros).length) return;
        fixar('email_correto', String(final.email_correto).trim().toLowerCase());
        if (!atual?.marcado_duplicado) { fixar('marcado_por_id', usuario.id ?? null); fixar('marcado_por_nome', String(usuario.nome ?? '')); fixar('marcado_em', new Date().toISOString()); }
      } else { fixar('email_correto', null); fixar('marcado_por_id', null); fixar('marcado_por_nome', null); fixar('marcado_em', null); }
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma conta sem perfil não se arquiva.'); },
  },
});
