import type { Valor } from '../../../nucleo/tipos.ts';
import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { FUNCOES_GESTAO, errosPessoaGestao } from '../gestao-empresa.ts';

const FUNCOES = [op('PROMOTORA', 'Promotora', 'azul'), op('SUPERVISOR', 'Supervisor', 'verde'), op('COORDENADOR', 'Coordenador', 'roxo'), op('GESTOR', 'Gestor', 'laranja'), op('RESPONSAVEL_AGENCIA', 'Responsável da agência', 'cinza')];
const ESTADOS = [op('ATIVO', 'Ativo', 'verde'), op('INATIVO', 'Inativo', 'cinza'), op('PENDENTE', 'Pendente', 'laranja')];

/**
 * Pessoa da gestão (réplica de PessoaGestao): cadastro de quem aparece no painel da empresa. Só a gestão grava (o Base44 só deixa o
 * admin). E-mail em minúsculas e único por empresa; função e estado das listas; empresa fixa; desativa-se em vez de arquivar.
 */
export const pessoasGestao = definirRecurso({
  nome: 'pessoas_gestao',
  rotulo: 'Pessoas da gestão',
  singular: 'Pessoa da gestão',
  icone: 'pessoas',
  campoTitulo: 'nome',
  ordemPadrao: 'nome',
  descricao: 'Promotoras, supervisores, coordenadores e gestores da empresa.',
  campos: [
    { nome: 'nome', rotulo: 'Nome', tipo: 'texto', max: 200, obrigatorio: true, lista: true, busca: true },
    { nome: 'email', rotulo: 'E-mail', tipo: 'texto', max: 200, obrigatorio: true, lista: true, busca: true },
    { nome: 'telefone', rotulo: 'Telefone', tipo: 'texto', max: 40 },
    { nome: 'funcao', rotulo: 'Função', tipo: 'enum', opcoes: FUNCOES, padrao: 'PROMOTORA', lista: true, filtro: true },
    { nome: 'user_id', rotulo: 'Utilizador', tipo: 'texto', max: 80 },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: ESTADOS, padrao: 'ATIVO', lista: true, filtro: true },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'texto', max: 2000 },
  ],
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario }) {
      const pondo = (k: string, v: Valor) => { valores[k] = v; final[k] = v; };
      const email = String(final.email ?? '').trim().toLowerCase();
      pondo('email', email);
      pondo('nome', String(final.nome ?? '').trim());
      Object.assign(erros, errosPessoaGestao({ nome: String(final.nome), email, funcao: String(final.funcao), status: String(final.status) }));
      if (!(FUNCOES_GESTAO as readonly string[]).includes(String(final.funcao))) return;
      if (Object.keys(erros).length) return;
      const repetida = servicos.store.todos('pessoas_gestao').some((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.id !== atual?.id && String(r.email).toLowerCase() === email);
      if (repetida) erros.email = 'Já existe uma pessoa com este e-mail.';
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma pessoa da gestão não se arquiva: passe-a a inativa.'); },
  },
});
