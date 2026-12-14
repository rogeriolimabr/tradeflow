import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';

export const DIAS_FOLGA = [op('DOM', 'Domingo'), op('SEG', 'Segunda'), op('TER', 'Terça'), op('QUA', 'Quarta'), op('QUI', 'Quinta'), op('SEX', 'Sexta'), op('SAB', 'Sábado')];

/**
 * Folgas coletivas da empresa (réplica de Empresa.folgas_semanais): dias da semana em que a empresa não trabalha.
 * A geração da escala das ações salta estes dias. Só a gestão grava; um registo ativo por dia da semana.
 */
export const folgasEmpresa = definirRecurso({
  nome: 'folgas_empresa',
  rotulo: 'Folgas da empresa',
  singular: 'Folga semanal',
  icone: 'calendario',
  campoTitulo: 'dia',
  ordemPadrao: 'dia',
  descricao: 'Dias da semana sem trabalho para toda a empresa; a escala das ações não os usa.',
  campos: [
    { nome: 'dia', rotulo: 'Dia da semana', tipo: 'enum', opcoes: DIAS_FOLGA, obrigatorio: true, lista: true, filtro: true },
    { nome: 'ativo', rotulo: 'Ativa', tipo: 'booleano', padrao: true, lista: true },
  ],
  regras: {
    antesDeGravar({ atual, final, erros, servicos, usuario }) {
      if (atual && final.dia !== atual.dia) { erros.dia = 'O dia não se altera: arquive e crie outra.'; return; }
      const empresa = String(atual?.empresa_id ?? usuario.empresa_id ?? '');
      const repetida = servicos.store.todos('folgas_empresa').find((r) => r.id !== atual?.id && !r.arquivado && r.empresa_id === empresa && r.dia === final.dia);
      if (repetida) erros.dia = 'Este dia já está nas folgas; edite essa.';
    },
  },
});
