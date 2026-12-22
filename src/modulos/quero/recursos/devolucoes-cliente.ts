import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { planearDevolucaoCliente, entreguePorProduto, abaterDevolucaoNaVenda, type DevolucaoCliente } from '../devolucao-cliente.ts';
import { saldoEventos, mesLuanda } from './vendas.ts';

// tipo-unknown: valor de campo, de qualquer tipo
const num = (v: unknown): number => Number(v) || 0;

/**
 * Devolução de cliente (réplica de entregaOlive 'registar_devolucao_cliente'): mercadoria entregue que regressa ao armazém.
 * Regras de devolucao-cliente.ts: só o conforme repõe stock (movimento DEVOLUCAO no local de saída da entrega), limite =
 * entregue menos o já devolvido, motivo ≥ 5, recebedor ativo autorizado, reenvio com o mesmo request_id recusado.
 * Só se acrescenta: não se altera nem se arquiva.
 */
export const queroDevolucoesCliente = definirRecurso({
  nome: 'quero_devolucoes_cliente',
  rotulo: 'Devoluções de clientes',
  singular: 'Devolução',
  icone: 'carrinho',
  campoTitulo: 'produto_id',
  ordemPadrao: '-criado_em',
  descricao: 'Mercadoria entregue que volta ao armazém; só o conforme repõe stock.',
  campos: [
    { nome: 'pedido_id', rotulo: 'Pedido', tipo: 'ref', ref: 'quero_pedidos', obrigatorio: true, lista: true, filtro: true },
    { nome: 'produto_id', rotulo: 'Produto', tipo: 'ref', ref: 'produtos', obrigatorio: true, lista: true },
    { nome: 'quantidade', rotulo: 'Quantidade', tipo: 'numero', min: 0.001, obrigatorio: true, lista: true },
    { nome: 'condicao', rotulo: 'Condição', tipo: 'enum', opcoes: [op('CONFORME', 'Conforme', 'verde'), op('DANIFICADA', 'Danificada', 'vermelho'), op('NAO_CONFERIDA', 'Não conferida', 'amarelo')], padrao: 'CONFORME', lista: true },
    { nome: 'motivo', rotulo: 'Motivo', tipo: 'texto', obrigatorio: true, max: 300 },
    { nome: 'recebedor_user_id', rotulo: 'Recebido por', tipo: 'texto', obrigatorio: true, max: 80 },
    { nome: 'local_id', rotulo: 'Local de reposição', tipo: 'texto', somenteLeitura: true, max: 80, oculto: true },
    { nome: 'efeito_financeiro', rotulo: 'Efeito financeiro', tipo: 'booleano', somenteLeitura: true, padrao: true },
    { nome: 'valor_abatido', rotulo: 'Valor abatido da venda (Kz)', tipo: 'inteiro', min: 0, somenteLeitura: true, padrao: 0, lista: true },
    { nome: 'aviso_financeiro', rotulo: 'Aviso financeiro', tipo: 'texto', somenteLeitura: true, max: 200 },
    { nome: 'request_id', rotulo: 'Identificador do envio', tipo: 'texto', obrigatorio: true, max: 64, oculto: true },
  ],
  unicos: [['request_id']],
  regras: {
    antesDeGravar(ctx) {
      const { atual, final, valores, servicos, falhar, usuario } = ctx;
      const empresa = usuario.empresa_id ?? null; // quem cria numa empresa só vê pedidos e recebedores dela
      if (atual) falhar(409, 'Uma devolução registada não se altera.');
      const store = servicos.store;
      const pedido = store.obter('quero_pedidos', String(final.pedido_id ?? ''));
      if (!pedido || (empresa && pedido.empresa_id !== empresa)) falhar(404, 'Pedido não encontrado.');
      const entregas = store.todos('kubuka_entregas').filter((e) => e.pedido_id === final.pedido_id && !e.arquivado);
      const resumo = entregas.map((e) => ({
        status: String(e.status),
        itens_entregues: store.todos('kubuka_entrega_itens').filter((i) => i.entrega_id === e.id).flatMap((i) => {
          const item = store.obter('quero_pedido_itens', String(i.pedido_item_id));
          return item ? [{ produto_id: String(item.produto_id), quantidade: num(i.quantidade_entregue) }] : [];
        }),
      }));
      const anteriores = store.todos('quero_devolucoes_cliente').filter((d) => d.pedido_id === final.pedido_id && !d.arquivado);
      const ja = new Map<string, number>();
      for (const d of anteriores) if (d.condicao === 'CONFORME') ja.set(String(d.produto_id), (ja.get(String(d.produto_id)) ?? 0) + num(d.quantidade));
      const recebedorBruto = store.obter('usuarios', String(final.recebedor_user_id ?? ''));
      const recebedor = recebedorBruto && (!empresa || !recebedorBruto.empresa_id || recebedorBruto.empresa_id === empresa) ? recebedorBruto : null; // outra empresa = não existe
      const entrada: DevolucaoCliente = {
        pedido_id: String(final.pedido_id), itens: [{ produto_id: String(final.produto_id ?? ''), quantidade: num(final.quantidade), condicao: final.condicao as 'CONFORME' | 'DANIFICADA' | 'NAO_CONFERIDA' }],
        motivo: String(final.motivo ?? ''), recebedor_user_id: String(final.recebedor_user_id ?? ''), request_id: String(final.request_id ?? ''),
      };
      const r = planearDevolucaoCliente(entrada, {
        pedido_status: String(pedido?.status ?? ''), venda_anulada: store.todos('quero_vendas').some((v) => v.pedido_id === final.pedido_id && v.status === 'CANCELADA'),
        entregue: entreguePorProduto(resumo), ja_devolvido: ja,
        request_ids_registados: store.todos('quero_devolucoes_cliente').map((d) => String(d.request_id ?? '')),
        recebedor_perfil: recebedor ? String(recebedor.papel).toUpperCase() : null, recebedor_ativo: !!recebedor && !!recebedor.ativo,
      });
      if (!r.ok) return falhar(r.codigo, r.erro);
      if (r.valor.repetida) return falhar(409, 'Devolução já registada com este identificador.');
      const entrega = entregas.find((e) => ['ENTREGUE', 'ENCERRADA'].includes(String(e.status)) && e.local_saida_id);
      valores.local_id = entrega ? String(entrega.local_saida_id) : null; final.local_id = valores.local_id;
      valores.efeito_financeiro = r.valor.efeito_financeiro; final.efeito_financeiro = r.valor.efeito_financeiro;
      // Abate à venda confirmada: preço efetivo da linha, limitado ao saldo ainda de pé (só o conforme, só com efeito financeiro).
      const venda = store.todos('quero_vendas').find((v) => v.pedido_id === final.pedido_id && v.status === 'CONFIRMADA' && !v.arquivado);
      const linha = store.todos('quero_pedido_itens').find((i) => i.pedido_id === final.pedido_id && i.produto_id === final.produto_id && !i.arquivado);
      const abate = abaterDevolucaoNaVenda({
        quantidade: num(final.quantidade),
        valor_linha: linha ? num(linha.quantidade) * num(linha.preco_unitario_kz) - num(linha.desconto_kz) : 0,
        quantidade_linha: linha ? num(linha.quantidade) : 0,
        saldo_venda: venda && r.valor.efeito_financeiro ? saldoEventos(store.todos('quero_eventos_venda').filter((e) => e.venda_id === venda.id)) : null,
        venda_cancelada: !r.valor.efeito_financeiro,
      });
      valores.valor_abatido = abate.abatido; final.valor_abatido = abate.abatido;
      valores.aviso_financeiro = abate.aviso; final.aviso_financeiro = abate.aviso;
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma devolução registada não se arquiva.'); },
    depois({ acao, registro, usuario, servicos }) {
      if (acao !== 'criar') return;
      const abatido = num(registro.valor_abatido);
      if (abatido > 0) {
        const venda = servicos.store.todos('quero_vendas').find((v) => v.pedido_id === registro.pedido_id && v.status === 'CONFIRMADA' && !v.arquivado);
        if (venda) {
          const agora = new Date().toISOString();
          servicos.registros.criar(usuario, 'quero_eventos_venda', { empresa_id: registro.empresa_id }, { porServico: true, definir: {
            venda_id: venda.id, pedido_id: registro.pedido_id, tipo: 'DEVOLUCAO_RECEBIDA', valor: -abatido, mes: mesLuanda(agora), data_hora: agora,
            responsavel_id: usuario.id, motivo: `Devolução de cliente recebida pelo armazém: ${String(registro.motivo).slice(0, 150)}`, request_id: `DEVCLI-FIN:${String(registro.request_id)}`,
          } });
          const saldo = saldoEventos(servicos.store.todos('quero_eventos_venda').filter((e) => e.venda_id === venda.id));
          servicos.registros.atualizar(usuario, 'quero_vendas', String(venda.id), {}, { porServico: true, definir: { valor_liquido: Math.max(0, Math.round(saldo)) } });
        }
      }
      if (!registro.local_id) return;
      servicos.registros.criar(usuario, 'kubuka_movimentos_stock', { empresa_id: registro.empresa_id, produto_id: registro.produto_id, local_id: registro.local_id, tipo: 'DEVOLUCAO', quantidade: registro.quantidade, motivo: registro.motivo }, {
        porServico: true, requestId: `DEVCLI:${String(registro.request_id)}`, definir: { origem_modulo: 'QUERO', origem_tipo: 'quero_devolucoes_cliente', origem_id: registro.id },
      });
    },
  },
});
