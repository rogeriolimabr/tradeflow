import { definirRecurso } from '../../../nucleo/definir.ts';
import { STATUS_OFERTA } from '../opcoes.js';
import { verificarAcessoOferta, lerConvidados, ErroNegociacao } from '../negociacao.ts';

/** Resposta de um vendedor a uma demanda: produto do seu catálogo e preço (uma oferta sem preço não existe). */
export const queroOfertas = definirRecurso({
  nome: 'quero_ofertas',
  rotulo: 'Ofertas',
  singular: 'Oferta',
  icone: 'etiqueta',
  campoTitulo: 'produto_id',
  ordemPadrao: '-criado_em',
  descricao: 'Uma oferta ativa por vendedor e demanda; aceitar gera o pedido com o preço da oferta.',
  campos: [
    { nome: 'demanda_id', rotulo: 'Demanda', tipo: 'ref', ref: 'quero_demandas', obrigatorio: true, lista: true, filtro: true },
    { nome: 'produto_id', rotulo: 'Produto', tipo: 'ref', ref: 'produtos', obrigatorio: true, lista: true },
    { nome: 'preco_unitario_kz', rotulo: 'Preço unitário (Kz)', tipo: 'moeda', min: 0, obrigatorio: true, lista: true },
    { nome: 'quantidade_disponivel', rotulo: 'Quantidade disponível', tipo: 'numero', min: 0.001 },
    { nome: 'prazo_entrega_horas', rotulo: 'Prazo de entrega (horas)', tipo: 'inteiro', min: 1 },
    { nome: 'status', rotulo: 'Situação', tipo: 'enum', opcoes: STATUS_OFERTA, somenteLeitura: true, lista: true, filtro: true },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'textoLongo' },
  ],
  regras: {
    // Travas de createOffer (Base44): demanda aberta e dentro do prazo, nunca o dono da demanda, convidados só por convite.
    antesDeGravar({ atual, final, usuario, servicos }) {
      if (atual) return;
      const d = servicos.store.obter('quero_demandas', String(final.demanda_id ?? ''));
      if (!d) return;
      try {
        verificarAcessoOferta(usuario.id, {
          dono_id: String(d.criado_por ?? ''), estado: d.status, visibilidade: d.visibilidade === 'CONVIDADOS' ? 'CONVIDADOS' : 'PUBLICA',
          convidados: lerConvidados(d.convidados), prazo_final: d.expira_em || undefined,
        }, new Date().toISOString());
      } catch (e) {
        if (e instanceof ErroNegociacao) throw Object.assign(new Error(e.message), { status: e.status });
        throw e;
      }
    },
    aoCriar({ registro }) { registro.status ??= 'ENVIADA'; },
  },
  acoes: [
    { chave: 'aceitar', rotulo: 'Aceitar e criar pedido', icone: 'acao', permissao: 'editar', visivel: (r) => r.status === 'ENVIADA' || r.status === 'VISTA',
      executar: (ctx) => ctx.servicos.quero.aceitarOferta(ctx.usuario, ctx.registro.id),
      confirmar: { titulo: 'Aceitar esta oferta?', texto: 'As outras ofertas da demanda ficam recusadas e é criado um pedido (rascunho) com o preço da oferta.', rotulo: 'Aceitar' } },
  ],
});
