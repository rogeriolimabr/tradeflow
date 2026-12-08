import { definirRecurso } from '../../../nucleo/definir.ts';
import { ehAdmin } from '../../../nucleo/papel.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { PAPEIS, papeisAtribuiveis, segredoSenha } from '../papeis.js';
import { funcoesDaEmpresa } from '../regras.ts';

const CAMPOS_DE_ACESSO = ['papel', 'ativo', 'empresa_id', 'conta_contratante_id'];

/** Quem entra no sistema e com que papel. O administrador não pertence a nenhuma empresa. */
export const usuarios = definirRecurso({
  nome: 'usuarios',
  rotulo: 'Usuários',
  singular: 'Usuário',
  icone: 'chave',
  campoTitulo: 'nome',
  unicosGlobais: true,
  camposSecretos: ['senha_hash'],
  descricao: 'Quem entra no sistema e com que nível de acesso.',
  campos: [
    { nome: 'nome', rotulo: 'Nome', tipo: 'texto', obrigatorio: true, max: 100, lista: true, busca: true },
    { nome: 'email', rotulo: 'E-mail de acesso', tipo: 'email', obrigatorio: true, lista: true, busca: true },
    { nome: 'papel', rotulo: 'Papel', tipo: 'enum', opcoes: PAPEIS, obrigatorio: true, padrao: 'promotor', lista: true, filtro: true, opcoesPermitidas: papeisAtribuiveis },
    { nome: 'colaborador_id', rotulo: 'Colaborador ligado', tipo: 'ref', ref: 'colaboradores', ajuda: 'Liga o acesso à ficha do colaborador.' },
    { nome: 'conta_contratante_id', rotulo: 'Conta contratante (portal)', tipo: 'ref', ref: 'contas_contratantes', ajuda: 'Só para o papel cliente: a conta que ele vê no portal.' },
    { nome: 'ativo', rotulo: 'Acesso ativo', tipo: 'booleano', padrao: true, lista: true, filtro: true },
    { nome: 'ultimo_acesso', rotulo: 'Último acesso', tipo: 'dataHora', somenteLeitura: true, lista: true },
    { nome: 'deve_trocar_senha', rotulo: 'Deve trocar a senha', tipo: 'booleano', somenteLeitura: true, oculto: true },
  ],
  unicos: [['email']],
  pendencias: [{ chave: 'nunca_entrou', rotulo: 'Nunca entrou', teste: (r) => vazio(r.ultimo_acesso) }],
  regras: {
    semEmpresa: (final) => ehAdmin(final),
    antesDeGravar({ usuario, atual, entrada, valores, erros, falhar, servicos }) {
      if (atual && ehAdmin(atual) && !ehAdmin(usuario)) falhar(403, 'Sem permissão para esta ação.');
      {
        const papelFinal = valores.papel ?? atual?.papel;
        if (!vazio(valores.conta_contratante_id) && papelFinal !== 'cliente') erros.conta_contratante_id = 'Só um utilizador com o papel cliente tem conta no portal.';
      }
      if (valores.papel !== undefined && !papeisAtribuiveis(usuario).includes(valores.papel)) erros.papel = 'Não pode atribuir este papel.';
      if (valores.papel !== undefined && !ehAdmin({ papel: valores.papel })) {
        // Empresa com funções configuradas (TRBACc): o papel tem de ser uma função ativa dessa empresa.
        const empresaId = atual?.empresa_id ?? entrada.empresa_id ?? usuario.empresa_id;
        const funcoes = funcoesDaEmpresa(servicos.store, empresaId);
        if (funcoes.length > 0 && !funcoes.some((f) => f.chave === valores.papel && f.ativo !== false)) erros.papel = 'Este papel não é uma função ativa da empresa.';
      }
      if (atual && atual.id === usuario.id) {
        if (valores.papel !== undefined && valores.papel !== atual.papel) erros.papel = 'Não pode alterar o próprio papel.';
        if (valores.ativo === false) erros.ativo = 'Não pode desativar o próprio acesso.';
      }
    },
    aoCriar({ registro, simular, servicos }) {
      registro.deve_trocar_senha = true;
      registro.ultimo_acesso = null;
      if (simular) return {};
      const { hash, texto } = servicos.acesso.novaSenha();
      registro.senha_hash = hash;
      return { _segredo: segredoSenha(registro.email, texto) };
    },
    antesDeArquivar({ usuario, atual, falhar }) {
      if (atual.id === usuario.id) falhar(409, 'Não pode arquivar o próprio acesso.');
      if (ehAdmin(atual) && !ehAdmin(usuario)) falhar(403, 'Sem permissão para esta ação.');
    },
    depois({ acao, atual, registro, servicos }) {
      const mudouAcesso = ['arquivar', 'excluir'].includes(acao)
        || (acao === 'editar' && CAMPOS_DE_ACESSO.some((k) => (atual?.[k] ?? null) !== (registro[k] ?? null)));
      if (mudouAcesso) servicos.acesso.encerrarSessoes(registro.id);
    },
  },
  acoes: [
    {
      chave: 'redefinir_senha',
      rotulo: 'Redefinir senha',
      icone: 'chave',
      permissao: 'editar',
      confirmar: { titulo: 'Redefinir a senha?', texto: 'A senha atual deixa de funcionar e a pessoa é desligada de todos os aparelhos.', rotulo: 'Redefinir' },
      visivel: (r, usuario) => !r.arquivado && r.id !== usuario.id && (!ehAdmin(r) || ehAdmin(usuario)),
      executar: ({ registro, usuario, servicos }) => servicos.acesso.redefinirSenha(usuario, registro),
    },
  ],
});
