import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';

/**
 * Documento da viatura (réplica de Documento do Base44): tipo e validade obrigatórios, validade não anterior à emissão,
 * viatura da mesma empresa. O documento vencido aparece como pendência calculada pela validade.
 */
export const kubukaDocumentos = definirRecurso({
  nome: 'kubuka_documentos',
  rotulo: 'Documentos',
  singular: 'Documento',
  icone: 'documento',
  campoTitulo: 'numero',
  descricao: 'Livrete, seguro, inspeção, licenças e outros papéis de cada viatura, com a data de validade.',
  campos: [
    { nome: 'viatura_id', rotulo: 'Viatura', tipo: 'ref', ref: 'kubuka_viaturas', obrigatorio: true, lista: true, filtro: true },
    { nome: 'tipo', rotulo: 'Tipo de documento', tipo: 'enum', obrigatorio: true, lista: true, filtro: true, opcoes: [
      op('LIVRETE', 'Livrete', 'cinza'), op('SEGURO', 'Seguro', 'cinza'), op('INSPECAO', 'Inspeção técnica', 'cinza'),
      op('LICENCA_CIRCULACAO', 'Licença de circulação', 'cinza'), op('TAXA_CIRCULACAO', 'Taxa de circulação', 'cinza'),
      op('ATESTADO_MEDICO', 'Atestado médico do motorista', 'cinza'), op('CARTA_CONDUCAO', 'Carteira de condução', 'cinza'), op('OUTRO', 'Outro', 'cinza')] },
    { nome: 'numero', rotulo: 'Número / referência', tipo: 'texto', max: 60, lista: true, busca: true },
    { nome: 'emissor', rotulo: 'Entidade emissora', tipo: 'texto', max: 80 },
    { nome: 'data_emissao', rotulo: 'Data de emissão', tipo: 'data' },
    { nome: 'data_validade', rotulo: 'Data de validade', tipo: 'data', obrigatorio: true, lista: true },
    { nome: 'estado', rotulo: 'Estado', tipo: 'enum', padrao: 'VALIDO', lista: true, filtro: true, opcoes: [
      op('VALIDO', 'Válido', 'verde'), op('A_EXPIRAR', 'A expirar', 'amarelo'), op('VENCIDO', 'Vencido', 'vermelho'), op('ARQUIVADO', 'Arquivado', 'cinza')] },
    { nome: 'nota', rotulo: 'Observação', tipo: 'texto', max: 500 },
  ],
  pendencias: [{ chave: 'vencido', rotulo: 'Documento vencido', teste: (r) => r.estado !== 'ARQUIVADO' && !!r.data_validade && String(r.data_validade) < new Date().toISOString().slice(0, 10) }],
  regras: {
    antesDeGravar({ final, erros, servicos, usuario }) {
      const emissao = final.data_emissao ? String(final.data_emissao) : '';
      const validade = final.data_validade ? String(final.data_validade) : '';
      if (emissao && validade && validade < emissao) erros.data_validade = 'A validade não pode ser anterior à emissão.';
      const empresa = final.empresa_id ?? usuario.empresa_id ?? null;
      const viatura = final.viatura_id ? servicos.store.todos('kubuka_viaturas').find((v) => v.id === final.viatura_id) : null;
      if (final.viatura_id && (!viatura || viatura.empresa_id !== empresa)) erros.viatura_id = 'Viatura inválida.';
    },
  },
});
