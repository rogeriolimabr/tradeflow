'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarPedidos, resumoDePedidos, ROTULO_PEDIDO, type PedidoConfirmacaoEcra } from '@/modulos/campo/pedidos-confirmacao-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Pedidos de confirmação do supervisor (réplica do app Campo): só leitura; aprovar e recusar continuam nas fichas e o servidor decide. */
export function PaginaPedidosConfirmacao() {
  const carga = useCarregar(() => recursos.listar('pedidos_confirmacao', { por_pagina: 100 }), []) as Carga<{ itens: PedidoConfirmacaoEcra[]; total?: number }>;
  const pedidos = ordenarPedidos(carga.dados?.itens ?? []);
  const r = resumoDePedidos(pedidos);

  return (
    <div>
      <CabecalhoPagina titulo="Pedidos de confirmação" descricao="Pedidos por decidir primeiro, por prioridade." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !pedidos.length && <EstadoVazio titulo="Sem pedidos" texto="Os pedidos da equipa de campo aparecem aqui." acao={null} />}
      {pedidos.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">{r.porDecidir} por decidir · {r.urgentes} urgente(s) · {r.aprovados} aprovado(s) · {r.recusados} recusado(s)</h2>
          <ul className="grid gap-2">
            {pedidos.map((p) => (
              <li key={p.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{p.titulo}</p>
                <p className="text-muted-foreground text-xs">{ROTULO_PEDIDO[p.status] ?? p.status}{p.prioridade ? ` · ${p.prioridade}` : ''}{p.colaborador_nome ? ` · ${p.colaborador_nome}` : ''}{p.loja_nome ? ` · ${p.loja_nome}` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
