import { z } from 'zod';
import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { escopoDoColaborador } from '../regras.js';
import { FUNCOES_COM_ROTEIRO, progressoDoRoteiro } from '../roteiros.ts';

const ESTADOS = [op('pendente', 'Pendente', 'amarelo'), op('em_andamento', 'Em andamento', 'azul'), op('concluido', 'Concluído', 'verde')];
const listaDeLojas = z.array(z.string().min(1)).max(50);

/** Lê a lista de lojas (JSON) sem rebentar; null = ilegível. */
// tipo-unknown: valor cru do formulário, validado com Zod abaixo
export function lerLojasDoDia(texto: unknown): string[] | null {
  try {
    const r = listaDeLojas.safeParse(JSON.parse(String(texto ?? '[]')));
    return r.success ? [...new Set(r.data)] : null;
  } catch { return null; }
}

/**
 * Roteiro diário (réplica de RoteiroDiario do Base44): as lojas de um colaborador num dia, geradas do roteiro fixo.
 * Só a gestão grava; total de lojas e estado são calculados aqui (nunca vêm do cliente).
 */
export const roteirosDiarios = definirRecurso({
  nome: 'roteiros_diarios',
  rotulo: 'Roteiros do dia',
  singular: 'Roteiro do dia',
  icone: 'mapa',
  campoTitulo: 'data',
  ordemPadrao: '-data',
  descricao: 'Lojas que cada promotor ou repositor deve visitar num dia concreto.',
  campos: [
    { nome: 'colaborador_id', rotulo: 'Promotor / repositor', tipo: 'ref', ref: 'colaboradores', obrigatorio: true, lista: true, filtro: true },
    { nome: 'data', rotulo: 'Data', tipo: 'data', obrigatorio: true, lista: true, filtro: true },
    { nome: 'lojas_ids', rotulo: 'Lojas do dia (ordem)', tipo: 'textoLongo', padrao: '[]', ajuda: 'Lista de lojas pela ordem de visita.' },
    { nome: 'total_lojas', rotulo: 'Lojas previstas', tipo: 'inteiro', min: 0, somenteLeitura: true, lista: true },
    { nome: 'lojas_visitadas', rotulo: 'Lojas visitadas', tipo: 'inteiro', min: 0, somenteLeitura: true, lista: true },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: ESTADOS, somenteLeitura: true, padrao: 'pendente', lista: true, filtro: true },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'textoLongo' },
  ],
  unicos: [['colaborador_id', 'data']],
  escopo: escopoDoColaborador,
  distribuicoes: [{ titulo: 'Roteiros do dia por estado', campo: 'status' }],
  regras: {
    antesDeGravar({ servicos, usuario, atual, valores, final, erros }) {
      if (!atual || 'colaborador_id' in valores) {
        const c = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.colaborador_id ?? ''));
        if (c && c.status !== 'ATIVO') erros.colaborador_id = 'O colaborador está inativo.';
        else if (c && !FUNCOES_COM_ROTEIRO.includes(String(c.funcao))) erros.colaborador_id = 'Só repositor, promotor ou supervisor têm roteiro.';
      }
      const lojas = lerLojasDoDia(final.lojas_ids);
      if (lojas === null) { erros.lojas_ids = 'Lista de lojas inválida.'; return; }
      if (!atual || 'lojas_ids' in valores) {
        for (const id of lojas) {
          let l;
          try { l = servicos.registros.obterNoEscopo(usuario, 'lojas', id); } catch { l = null; }
          if (!l) { erros.lojas_ids = 'Há uma loja inexistente ou de outra empresa no roteiro.'; break; }
          if (l.status !== 'ATIVA') { erros.lojas_ids = 'Há uma loja inativa no roteiro.'; break; }
        }
      }
      // Progresso só do servidor (atualizarProgressoRoteiro): lojas do roteiro com ficha do dia concluída.
      let concluidas: string[] = [];
      try {
        concluidas = servicos.registros.filtrar(usuario, 'checks_diarios', { colaborador_id: String(final.colaborador_id ?? ''), data: String(final.data ?? '') })
          .filter((f) => f.status_geral === 'CONCLUIDO').map((f) => String(f.loja_id ?? ''));
      } catch { /* sem acesso às fichas: fica pendente */ }
      const prog = progressoDoRoteiro(lojas, concluidas);
      const visitadas = prog.lojas_visitadas;
      const estado = prog.status;
      Object.assign(valores, { lojas_ids: JSON.stringify(lojas), total_lojas: lojas.length, lojas_visitadas: visitadas, status: estado });
      Object.assign(final, valores);
    },
  },
});
