import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { ehAdmin } from '../../../nucleo/papel.ts';
import { criarMeta, ErroMeta } from '../metas-comerciais.ts';

/**
 * Meta comercial (réplica de MetaComercial/metasOlive do Base44): responsável, mês AAAA-MM, tipo, valor (inteiro ≥ 0).
 * Só o administrador cria e altera (gestor e supervisor só leem); nasce RASCUNHO; o ambiente teste/real vem do
 * responsável e fixa-se na criação (nunca do pedido).
 */
export const queroMetasComerciais = definirRecurso({
  nome: 'quero_metas_comerciais',
  rotulo: 'Metas comerciais',
  singular: 'Meta comercial',
  icone: 'carrinho',
  campoTitulo: 'tipo',
  ordemPadrao: '-periodo',
  descricao: 'Metas de vendas por responsável e mês (Kz inteiros): rascunho, ativa ou encerrada.',
  campos: [
    { nome: 'user_id', rotulo: 'Responsável', tipo: 'texto', obrigatorio: true, max: 80, lista: true, filtro: true },
    { nome: 'periodo', rotulo: 'Mês (AAAA-MM)', tipo: 'texto', obrigatorio: true, max: 7, lista: true, filtro: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'texto', obrigatorio: true, max: 60, lista: true },
    { nome: 'valor_meta', rotulo: 'Meta', tipo: 'inteiro', min: 0, max: 100000000000, padrao: 0, lista: true },
    { nome: 'unidade', rotulo: 'Unidade', tipo: 'texto', max: 20 },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('RASCUNHO', 'Rascunho', 'cinza'), op('ATIVA', 'Ativa', 'verde'), op('ENCERRADA', 'Encerrada', 'azul')], padrao: 'RASCUNHO', lista: true, filtro: true },
    { nome: 'is_teste', rotulo: 'Ambiente de teste', tipo: 'booleano', somenteLeitura: true, padrao: false },
  ],
  distribuicoes: [{ titulo: 'Metas por estado', campo: 'status' }],
  regras: {
    antesDeGravar(ctx) {
      const { atual, final, valores, usuario, servicos } = ctx;
      if (!ehAdmin(usuario)) throw Object.assign(new Error('Só o administrador gere metas'), { status: 403 });
      if (atual) {
        // O ambiente fixa-se na criação.
        if ('is_teste' in valores) { valores.is_teste = atual.is_teste ?? false; final.is_teste = atual.is_teste ?? false; }
      }
      try {
        const responsavel = servicos.store.obter('usuarios', String(final.user_id ?? ''));
        const meta = criarMeta('ADMIN', { user_id: final.user_id, periodo: final.periodo, tipo: final.tipo, valor_meta: final.valor_meta, unidade: final.unidade ?? '', status: final.status }, responsavel?.is_teste === true || responsavel?.is_teste === 1);
        for (const k of ['tipo', 'valor_meta', 'unidade', 'status'] as const) { valores[k] = meta[k]; final[k] = meta[k]; }
        if (!atual) { valores.is_teste = meta.is_teste; final.is_teste = meta.is_teste; }
      } catch (e) {
        if (e instanceof ErroMeta) throw Object.assign(new Error(e.message), { status: e.status });
        throw e;
      }
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma meta não se arquiva: encerra-se.'); },
  },
});
