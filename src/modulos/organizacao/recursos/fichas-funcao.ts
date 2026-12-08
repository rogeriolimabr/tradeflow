import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';

export const CODIGOS_FICHA = ['COORD', 'SUP', 'REP', 'ADM'] as const;
/** Ficha do próprio cargo (FichasFuncao.jsx: VENDEDOR→REP, SUPERVISOR→SUP, COORDENADORA→COORD, ADMIN→ADM). */
export const CODIGO_POR_PAPEL: Readonly<Record<string, string>> = { promotor: 'REP', supervisor: 'SUP', gestor: 'COORD', admin: 'ADM' };

const LISTA = { tipo: 'texto', max: 3000 } as const;

/**
 * Fichas de função (réplica de FichaFuncao do Base44): obrigações, decisões e limites de cada cargo.
 * A gestão cria e edita; supervisor e promotor só consultam a ficha do seu cargo. Cada obrigação é uma linha
 * «tarefa | prova | prazo».
 */
export const fichasFuncao = definirRecurso({
  nome: 'fichas_funcao',
  rotulo: 'Fichas de função',
  singular: 'Ficha de função',
  icone: 'lista',
  campoTitulo: 'nome_funcao',
  ordemPadrao: '-vigente_desde',
  descricao: 'Obrigações diárias, semanais e mensais com critério de prova, decisões e limites de cada cargo.',
  campos: [
    { nome: 'codigo', rotulo: 'Código', tipo: 'enum', opcoes: CODIGOS_FICHA.map((v) => op(v, v)), obrigatorio: true, padrao: 'COORD', lista: true, filtro: true },
    { nome: 'nome_funcao', rotulo: 'Nome da função', tipo: 'texto', obrigatorio: true, max: 120, lista: true },
    { nome: 'area', rotulo: 'Área', tipo: 'texto', max: 120, lista: true },
    { nome: 'missao', rotulo: 'Missão', tipo: 'texto', max: 600 },
    { nome: 'obrigacoes_diarias', rotulo: 'Obrigações diárias (tarefa | prova | prazo)', ...LISTA },
    { nome: 'obrigacoes_semanais', rotulo: 'Obrigações semanais (tarefa | prova | prazo)', ...LISTA },
    { nome: 'obrigacoes_mensais', rotulo: 'Obrigações mensais (tarefa | prova | prazo)', ...LISTA },
    { nome: 'decide_sozinho', rotulo: 'Decide sozinho (uma por linha)', ...LISTA },
    { nome: 'decide_com_coordenador', rotulo: 'Decide com o coordenador/dono', ...LISTA },
    { nome: 'nao_faz', rotulo: 'Não faz', ...LISTA },
    { nome: 'entregaveis', rotulo: 'Entregáveis', ...LISTA },
    { nome: 'substituto_funcao', rotulo: 'Substituto (código)', tipo: 'texto', max: 20 },
    { nome: 'versao_ficha', rotulo: 'Versão', tipo: 'inteiro', min: 1, max: 10000, padrao: 1, lista: true },
    { nome: 'vigente_desde', rotulo: 'Vigente desde', tipo: 'data', lista: true },
    { nome: 'ativo', rotulo: 'Ativa', tipo: 'booleano', padrao: true, lista: true, filtro: true },
  ],
  // Quem edita (gestão) vê todas; os outros só a ficha do próprio cargo.
  escopo: (registro, { usuario, pode }) => pode('criar', 'fichas_funcao') || registro.codigo === CODIGO_POR_PAPEL[usuario.papel],
  regras: {
    antesDeGravar({ final, valores, erros }) {
      if (String(final.nome_funcao ?? '').trim() === '') erros.nome_funcao = 'Nome da função é obrigatório.';
      if (!final.versao_ficha || Number(final.versao_ficha) < 1) { valores.versao_ficha = 1; final.versao_ficha = 1; }
    },
  },
});
