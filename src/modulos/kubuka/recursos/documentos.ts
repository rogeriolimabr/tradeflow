import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';

const DIA_MS = 86_400_000;
/** Dias antes do vencimento em que o documento passa a «A expirar». */
export const DIAS_A_EXPIRAR = 30;

/** Estado de um documento pela validade (réplica de Documento do Base44): vencido, a expirar ou válido. */
export function estadoPorValidade(validade: string, hoje: string): 'VALIDO' | 'A_EXPIRAR' | 'VENCIDO' {
  if (validade < hoje) return 'VENCIDO';
  const dias = Math.round((Date.parse(validade) - Date.parse(hoje)) / DIA_MS);
  return dias <= DIAS_A_EXPIRAR ? 'A_EXPIRAR' : 'VALIDO';
}

/**
 * Documento da viatura (réplica de Documento do Base44): viatura, tipo e validade obrigatórios; o estado
 * (Válido / A expirar ≤ 30 dias / Vencido) é só do servidor e recalcula-se a cada gravação; ARQUIVADO só pela ação.
 */
export const kubukaDocumentos = definirRecurso({
  nome: 'kubuka_documentos',
  rotulo: 'Documentos da frota',
  singular: 'Documento',
  icone: 'caminhao',
  campoTitulo: 'tipo',
  ordemPadrao: 'data_validade',
  descricao: 'Livrete, seguro, inspeção e outros documentos das viaturas, com aviso de validade.',
  campos: [
    { nome: 'viatura_id', rotulo: 'Viatura', tipo: 'ref', ref: 'kubuka_viaturas', obrigatorio: true, lista: true, filtro: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: [op('LIVRETE', 'Livrete', 'cinza'), op('SEGURO', 'Seguro', 'cinza'), op('INSPECAO_TECNICA', 'Inspeção técnica', 'cinza'), op('LICENCA_CIRCULACAO', 'Licença de circulação', 'cinza'), op('TAXA_CIRCULACAO', 'Taxa de circulação', 'cinza'), op('ATESTADO_MEDICO', 'Atestado médico do motorista', 'cinza'), op('CARTEIRA_CONDUCAO', 'Carteira de condução', 'cinza'), op('OUTRO', 'Outro', 'cinza')], obrigatorio: true, lista: true, filtro: true },
    { nome: 'numero', rotulo: 'Número / referência', tipo: 'texto', max: 60, busca: true },
    { nome: 'emissor', rotulo: 'Entidade emissora', tipo: 'texto', max: 120 },
    { nome: 'data_emissao', rotulo: 'Data de emissão', tipo: 'data' },
    { nome: 'data_validade', rotulo: 'Data de validade', tipo: 'data', obrigatorio: true, lista: true },
    { nome: 'estado', rotulo: 'Estado', tipo: 'enum', opcoes: [op('VALIDO', 'Válido', 'verde'), op('A_EXPIRAR', 'A expirar', 'amarelo'), op('VENCIDO', 'Vencido', 'vermelho'), op('ARQUIVADO', 'Arquivado', 'cinza')], somenteLeitura: true, padrao: 'VALIDO', lista: true, filtro: true },
    { nome: 'nota', rotulo: 'Observação', tipo: 'textoLongo', max: 500 },
  ],
  distribuicoes: [{ titulo: 'Documentos por estado', campo: 'estado' }],
  pendencias: [{ chave: 'a_tratar', rotulo: 'Documentos vencidos ou a expirar', teste: (r) => r.estado === 'VENCIDO' || r.estado === 'A_EXPIRAR' }],
  regras: {
    antesDeGravar({ atual, final, valores, erros }) {
      const arquivado = atual?.estado === 'ARQUIVADO' || valores.estado === 'ARQUIVADO';
      if (arquivado) { valores.estado = 'ARQUIVADO'; final.estado = 'ARQUIVADO'; return; }
      const validade = String(final.data_validade ?? '');
      const emissao = String(final.data_emissao ?? '');
      if (emissao && validade && validade < emissao) { erros.data_validade = 'A validade não pode ser anterior à emissão.'; return; }
      if (!validade) return;
      const estado = estadoPorValidade(validade, new Date().toISOString().slice(0, 10));
      valores.estado = estado; final.estado = estado;
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um documento não se apaga: arquiva-se pela ação.'); },
  },
  acoes: [
    { chave: 'arquivar_documento', rotulo: 'Arquivar documento', icone: 'acao', permissao: 'editar', visivel: (r) => r.estado !== 'ARQUIVADO',
      executar: ({ registro, usuario, servicos }) => servicos.registros.atualizar(usuario, 'kubuka_documentos', String(registro.id), {}, { porServico: true, definir: { estado: 'ARQUIVADO' } }) },
  ],
});
