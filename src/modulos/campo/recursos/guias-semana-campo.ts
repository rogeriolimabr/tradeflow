import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { FUNCOES_GUIA } from '../guias-avisos.ts';

const FUNCOES = FUNCOES_GUIA.map((f) => op(f, f, 'azul'));

/**
 * Semana do guia de formação (réplica de GuiaSemanaCampo): semana 1 a 4 e tema obrigatórios, uma só por semana e função em foco.
 * Só a gestão grava; todos os perfis do campo leem. Não se apaga: desativa-se.
 */
export const guiasSemanaCampo = definirRecurso({
  nome: 'guias_semana_campo',
  rotulo: 'Guias: semanas',
  singular: 'Semana do guia',
  icone: 'lista',
  campoTitulo: 'tema',
  ordemPadrao: 'semana',
  descricao: 'Temas das 4 semanas do guia de formação do campo.',
  campos: [
    { nome: 'semana', rotulo: 'Semana (1–4)', tipo: 'inteiro', obrigatorio: true, min: 1, max: 4, lista: true, filtro: true },
    { nome: 'tema', rotulo: 'Tema', tipo: 'texto', obrigatorio: true, max: 200, lista: true, busca: true },
    { nome: 'funcao_foco', rotulo: 'Função em foco', tipo: 'enum', opcoes: FUNCOES, lista: true, filtro: true },
    { nome: 'descricao', rotulo: 'Descrição', tipo: 'textoLongo', max: 1000 },
    { nome: 'ordem', rotulo: 'Ordem', tipo: 'inteiro', padrao: 0, min: 0 },
    { nome: 'ativo', rotulo: 'Ativo', tipo: 'booleano', padrao: true, lista: true, filtro: true },
  ],
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario }) {
      valores.tema = final.tema = String(final.tema ?? '').trim();
      if (!final.tema) erros.tema = 'Indique o tema.';
      const repetida = servicos.store.todos('guias_semana_campo').some((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.id !== atual?.id
        && r.ativo && final.ativo && Number(r.semana) === Number(final.semana) && String(r.funcao_foco ?? '') === String(final.funcao_foco ?? ''));
      if (repetida) erros.semana = 'Já existe esta semana para a mesma função em foco.';
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma semana do guia não se apaga: desative-a.'); },
  },
});
