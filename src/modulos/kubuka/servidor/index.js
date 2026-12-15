// Parte de servidor do KubuKa: baixa de stock, entregas e saldos. Usado pelo QUERO e pelas ações das entregas.
// Cada função corre dentro de uma transação: ou tudo fica gravado (com auditoria e histórico), ou nada.
import { ErroHttp } from '../../../nucleo/servidor/http.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { proximoNumero } from '../regras.js';

export function criarServidorKubuka(nucleo) {
  const { store, registros } = nucleo; // nucleo.crm fica disponível depois de todos os módulos arrancarem
  const daEmpresa = (colecao, empresaId) => store.todos(colecao).filter((r) => r.empresa_id === empresaId);
  const itensDoPedido = (pedidoId) => store.todos('quero_pedido_itens').filter((i) => i.pedido_id === pedidoId && !i.arquivado);
  const itensDaEntrega = (entregaId) => store.todos('kubuka_entrega_itens').filter((i) => i.entrega_id === entregaId);

  function localPrincipal(empresaId) {
    const l = daEmpresa('kubuka_locais_stock', empresaId).find((x) => x.principal && !x.arquivado);
    if (!l) throw new ErroHttp(409, 'Defina o armazém principal em KUBUKA → Locais de stock antes de confirmar pedidos.');
    return l;
  }

  function movimento(usuario, empresaId, { produtoId, localId, tipo, quantidade, origemTipo, origemId, motivo = null }, requestId) {
    return registros.criar(usuario, 'kubuka_movimentos_stock', { empresa_id: empresaId, produto_id: produtoId, local_id: localId, tipo, quantidade, motivo }, {
      porServico: true, requestId, definir: { origem_modulo: origemTipo.startsWith('quero') ? 'QUERO' : 'KUBUKA', origem_tipo: origemTipo, origem_id: origemId },
    });
  }

  /** Quanto de cada linha do pedido ainda falta entregar (pedido − entregue nas entregas anteriores). */
  function pendentePorItem(pedidoId) {
    const entregas = store.todos('kubuka_entregas').filter((e) => e.pedido_id === pedidoId && ['ENTREGUE', 'PARCIAL'].includes(e.status));
    const entregue = new Map();
    for (const e of entregas) for (const i of itensDaEntrega(e.id)) entregue.set(i.pedido_item_id, (entregue.get(i.pedido_item_id) ?? 0) + Number(i.quantidade_entregue ?? 0));
    return itensDoPedido(pedidoId).map((i) => ({ item: i, quantidade: Number(i.quantidade) - (entregue.get(i.id) ?? 0) })).filter((x) => x.quantidade > 0);
  }

  /**
   * Planeia a entrega do que falta do pedido e BAIXA o stock do local de saída (uma baixa por linha da entrega:
   * a base recusa baixa dupla e stock negativo; stock nunca contado = saldo desconhecido, deixa baixar).
   */
  function planearEntrega(usuario, pedido, { localId, dataPrevista = null, requestId = null } = {}) {
    return store.transacao(() => {
      const local = localId ? store.obter('kubuka_locais_stock', localId) : localPrincipal(pedido.empresa_id);
      if (!local || local.empresa_id !== pedido.empresa_id) throw new ErroHttp(422, 'Local de saída inválido.');
      const pendentes = pendentePorItem(pedido.id);
      if (!pendentes.length) throw new ErroHttp(409, 'Não há nada por entregar neste pedido.');
      const numero = proximoNumero('E', daEmpresa('kubuka_entregas', pedido.empresa_id).map((e) => e.numero));
      const entrega = registros.criar(usuario, 'kubuka_entregas', {
        empresa_id: pedido.empresa_id, pedido_id: pedido.id, local_saida_id: local.id, endereco_entrega: pedido.endereco_entrega, data_prevista: dataPrevista,
      }, { porServico: true, requestId, definir: { numero, cliente_id: pedido.cliente_id, status: 'PLANEADA' } });
      for (const { item, quantidade } of pendentes) {
        const linha = registros.criar(usuario, 'kubuka_entrega_itens', { empresa_id: pedido.empresa_id }, {
          porServico: true, requestId, definir: { entrega_id: entrega.id, pedido_item_id: item.id, quantidade_prevista: quantidade },
        });
        movimento(usuario, pedido.empresa_id, { produtoId: item.produto_id, localId: local.id, tipo: 'SAIDA_VENDA', quantidade, origemTipo: 'kubuka_entrega_itens', origemId: linha.id }, requestId);
      }
      return entrega;
    });
  }

  function devolverStock(usuario, entrega, linhas, motivo, requestId) {
    for (const { linha, quantidade } of linhas) {
      if (!(quantidade > 0)) continue;
      const item = store.obter('quero_pedido_itens', linha.pedido_item_id);
      movimento(usuario, entrega.empresa_id, { produtoId: item.produto_id, localId: entrega.local_saida_id, tipo: 'DEVOLUCAO', quantidade, origemTipo: 'kubuka_entrega_itens', origemId: linha.id, motivo }, requestId);
    }
  }

  function obter(usuario, id, estados) {
    registros.exigir(usuario, 'editar', 'kubuka_entregas');
    const e = registros.obterNoEscopo(usuario, 'kubuka_entregas', id);
    if (!estados.includes(e.status)) throw new ErroHttp(409, 'A entrega já não está nesse estado. Recarregue a página.');
    return e;
  }
  const mudarPedido = (usuario, pedidoId, status, requestId) => {
    const p = store.obter('quero_pedidos', pedidoId);
    if (p.status !== status) registros.atualizar(usuario, 'quero_pedidos', pedidoId, {}, { porServico: true, requestId, definir: { status } });
  };
  const historico = (usuario, entrega, tipo, resumo, valorKz) => nucleo.crm.registrarInteracao(usuario, {
    empresaId: entrega.empresa_id, clienteId: entrega.cliente_id, tipo, origem: 'KUBUKA', recurso: 'kubuka_entregas', referenciaId: entrega.id, resumo, valorKz,
  });
  const valorDe = (linhas) => {
    let total = 0;
    for (const { linha, quantidade } of linhas) {
      const preco = store.obter('quero_pedido_itens', linha.pedido_item_id)?.preco_unitario_kz;
      if (preco === null || preco === undefined) return null; // valor desconhecido: não se inventa
      total += quantidade * preco;
    }
    return Math.round(total * 100) / 100;
  };

  function sair(usuario, id) {
    return store.transacao(() => {
      const e = obter(usuario, id, ['PLANEADA']);
      const r = registros.atualizar(usuario, 'kubuka_entregas', id, {}, { porServico: true, definir: { status: 'EM_ROTA', saida_em: new Date().toISOString() } });
      mudarPedido(usuario, e.pedido_id, 'EM_ENTREGA');
      return r;
    });
  }

  function entregar(usuario, id) {
    return store.transacao(() => {
      const e = obter(usuario, id, ['EM_ROTA']);
      const linhas = itensDaEntrega(id);
      const recusas = [];
      const entregues = [];
      for (const l of linhas) {
        const recusada = Number(l.quantidade_recusada ?? 0);
        const entregue = l.quantidade_entregue ?? l.quantidade_prevista - recusada;
        const naoEntregue = l.quantidade_prevista - entregue - recusada; // indicado a menos pelo motorista: também volta
        registros.atualizar(usuario, 'kubuka_entrega_itens', l.id, {}, { porServico: true, definir: { quantidade_entregue: entregue, quantidade_recusada: recusada + naoEntregue, entrega_id: l.entrega_id } });
        entregues.push({ linha: l, quantidade: entregue });
        if (recusada + naoEntregue > 0) recusas.push({ linha: l, quantidade: recusada + naoEntregue });
      }
      const parcial = recusas.length > 0;
      if (parcial && vazio(e.motivo)) throw new ErroHttp(422, 'Há quantidades recusadas: escreva o motivo na ficha da entrega e grave antes de confirmar.');
      devolverStock(usuario, e, recusas, e.motivo);
      const r = registros.atualizar(usuario, 'kubuka_entregas', id, {}, { porServico: true, definir: { status: parcial ? 'PARCIAL' : 'ENTREGUE', entregue_em: new Date().toISOString() } });
      mudarPedido(usuario, e.pedido_id, parcial ? 'PARCIAL' : 'ENTREGUE');
      historico(usuario, e, 'ENTREGA', `Entrega ${e.numero}${parcial ? ' (parcial)' : ''}`, valorDe(entregues));
      return r;
    });
  }

  function encerrarSemEntregar(usuario, id, estados, status) {
    return store.transacao(() => {
      const e = obter(usuario, id, estados);
      if (vazio(e.motivo)) throw new ErroHttp(422, 'Escreva o motivo na ficha da entrega e grave antes.');
      const linhas = itensDaEntrega(id);
      for (const l of linhas) registros.atualizar(usuario, 'kubuka_entrega_itens', l.id, {}, { porServico: true, definir: { quantidade_entregue: 0, quantidade_recusada: status === 'RECUSADA' ? l.quantidade_prevista : 0, entrega_id: l.entrega_id } });
      devolverStock(usuario, e, linhas.map((l) => ({ linha: l, quantidade: l.quantidade_prevista })), e.motivo);
      const r = registros.atualizar(usuario, 'kubuka_entregas', id, {}, { porServico: true, definir: { status } });
      mudarPedido(usuario, e.pedido_id, 'CONFIRMADO'); // à espera de nova entrega
      if (status === 'RECUSADA') historico(usuario, e, 'ENTREGA_RECUSADA', `Entrega ${e.numero} recusada: ${e.motivo}`, null);
      return r;
    });
  }

  /**
   * Reserva de stock do pedido aprovado (réplica de mapearEfeitoStock): um movimento RESERVA por linha do pedido no armazém principal.
   * Não mexe no saldo físico, só no reservado; a base recusa reservar mais do que o disponível conhecido e reservar duas vezes a mesma linha.
   */
  function reservarPedido(usuario, pedido, requestId = null) {
    const local = localPrincipal(pedido.empresa_id);
    for (const item of itensDoPedido(pedido.id)) {
      movimento(usuario, pedido.empresa_id, { produtoId: item.produto_id, localId: local.id, tipo: 'RESERVA', quantidade: Number(item.quantidade), origemTipo: 'quero_pedido_itens', origemId: item.id }, requestId);
    }
  }

  /**
   * Reservas em falta de um pedido já aprovado (Issue #241: pedidos APROVADOS antes do esquema 570 ficam sem reserva no livro).
   * Devolve as linhas sem movimento RESERVA; com `gravar` cria-as (cada uma na sua transação) e separa as que não cabem no disponível.
   */
  function reservasEmFalta(usuario, pedido, gravar = false) {
    const local = localPrincipal(pedido.empresa_id);
    const reservadas = new Set(store.todos('kubuka_movimentos_stock').filter((m) => m.tipo === 'RESERVA' && m.origem_tipo === 'quero_pedido_itens').map((m) => m.origem_id));
    const emFalta = itensDoPedido(pedido.id).filter((i) => !reservadas.has(i.id) && Number(i.quantidade) > 0);
    const criadas = [];
    const semDisponivel = [];
    for (const item of emFalta) {
      if (!gravar) continue;
      try {
        store.transacao(() => movimento(usuario, pedido.empresa_id, { produtoId: item.produto_id, localId: local.id, tipo: 'RESERVA', quantidade: Number(item.quantidade), origemTipo: 'quero_pedido_itens', origemId: item.id }, null));
        criadas.push(item.id);
      } catch (e) {
        if (!/dispon[ií]vel insuficiente/i.test(String(e?.message ?? e))) throw e;
        semDisponivel.push(item.id);
      }
    }
    return { em_falta: emFalta.map((i) => i.id), criadas, sem_disponivel: semDisponivel };
  }

  /** Liberta o que o pedido ainda tem reservado (confirmar, rejeitar, cancelar, anular); repetir não liberta duas vezes. */
  function libertarReservaPedido(usuario, pedido, requestId = null) {
    const ids = new Set(store.todos('quero_pedido_itens').filter((i) => i.pedido_id === pedido.id).map((i) => i.id));
    const doPedido = store.todos('kubuka_movimentos_stock').filter((m) => m.origem_tipo === 'quero_pedido_itens' && ids.has(m.origem_id));
    for (const r of doPedido.filter((m) => m.tipo === 'RESERVA')) {
      if (doPedido.some((m) => m.tipo === 'RESERVA_LIBERACAO' && m.origem_id === r.origem_id && m.local_id === r.local_id)) continue;
      movimento(usuario, pedido.empresa_id, { produtoId: r.produto_id, localId: r.local_id, tipo: 'RESERVA_LIBERACAO', quantidade: Number(r.quantidade), origemTipo: 'quero_pedido_itens', origemId: r.origem_id }, requestId);
    }
  }

  /** Saldos por produto e local (NULL = nunca contado), com o reservado pelos pedidos aprovados e o disponível (físico − reservado). */
  function saldos(usuario, { local_id: localId } = {}) {
    registros.exigir(usuario, 'ler', 'kubuka_movimentos_stock');
    const empresa = usuario.empresa_id;
    // sql-seguro: o trecho interpolado é texto fixo; o valor da empresa vai em '?'
    const linhas = store.db.prepare(`SELECT s.empresa_id, s.produto_id, s.local_id, s.saldo, s.ultimo_movimento_em, p.reservado, p.disponivel FROM kubuka_saldos s JOIN kubuka_posicoes p ON p.empresa_id = s.empresa_id AND p.produto_id = s.produto_id AND p.local_id = s.local_id ${empresa ? 'WHERE s.empresa_id = ?' : ''}`).all(...(empresa ? [empresa] : []));
    return linhas.filter((l) => !localId || l.local_id === localId).map((l) => ({
      ...l,
      produto: store.obter('produtos', l.produto_id)?.nome ?? l.produto_id,
      local: store.obter('kubuka_locais_stock', l.local_id)?.nome ?? l.local_id,
      empresa: store.obter('empresas', l.empresa_id)?.nome_curto ?? store.obter('empresas', l.empresa_id)?.nome ?? '',
    })).sort((a, b) => a.produto.localeCompare(b.produto));
  }

  return {
    nome: 'kubuka',
    servicos: {
      localPrincipal, planearEntrega, pendentePorItem, sair, entregar, saldos, reservarPedido, reservasEmFalta, libertarReservaPedido,
      recusar: (u, id) => encerrarSemEntregar(u, id, ['EM_ROTA'], 'RECUSADA'),
      cancelar: (u, id) => encerrarSemEntregar(u, id, ['PLANEADA'], 'CANCELADA'),
    },
  };
}
