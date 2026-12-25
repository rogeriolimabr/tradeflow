'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import {
  ordenarPedidos, ordenarTarefas, quantidadeComUnidade, resumoDePedidos, resumoDeTarefas, ROTULO_ESTADO_PEDIDO, ROTULO_ORIGEM_TAREFA,
  type PedidoMaterialEcra, type TarefaEcra,
} from '@/modulos/campo/tarefas-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Tarefas do dia e pedidos de material (réplica do app Campo): só leitura; o servidor decide o que cada pessoa vê. */
export function PaginaTarefasCampo() {
  const tarefasCarga = useCarregar(() => recursos.listar('tarefas_diarias_campo', { por_pagina: 200 }), []) as Carga<{ itens: TarefaEcra[]; total?: number }>;
  const pedidosCarga = useCarregar(() => recursos.listar('solicitacoes_material', { por_pagina: 200 }), []) as Carga<{ itens: PedidoMaterialEcra[]; total?: number }>;
  const tarefas = ordenarTarefas(tarefasCarga.dados?.itens ?? []);
  const pedidos = ordenarPedidos(pedidosCarga.dados?.itens ?? []);
  const rt = resumoDeTarefas(tarefas);
  const rp = resumoDePedidos(pedidos);
  const erro = tarefasCarga.erro ?? pedidosCarga.erro;
  const recarregar = () => { tarefasCarga.recarregar(); pedidosCarga.recarregar(); };

  return (
    <div>
      <CabecalhoPagina titulo="Tarefas do campo" descricao="Tarefas do dia e pedidos de material." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {erro && <ErroCarga erro={erro} aoTentar={recarregar} />}
      <AvisoListaParcial total={tarefasCarga.dados?.total} carregados={tarefasCarga.dados?.itens?.length} />
      <AvisoListaParcial total={pedidosCarga.dados?.total} carregados={pedidosCarga.dados?.itens?.length} />
      {(tarefasCarga.carregando || pedidosCarga.carregando) && !tarefasCarga.dados && !pedidosCarga.dados && <Carregando />}
      {tarefasCarga.dados && pedidosCarga.dados && !tarefas.length && !pedidos.length && (
        <EstadoVazio titulo="Sem tarefas nem pedidos" texto="As tarefas e os pedidos de material visíveis para si aparecem aqui." acao={null} />
      )}
      {tarefas.length > 0 && (
        <section className="mb-4">
          <h2 className="mb-1 text-sm font-medium">Tarefas ({rt.pendentes} pendente(s) · {rt.concluidas} concluída(s))</h2>
          <ul className="grid gap-2">
            {tarefas.map((t) => (
              <li key={t.id} className="bg-card rounded-xl border p-3">
                <p className={`text-sm font-medium ${t.status === 'PENDENTE' ? '' : 'text-muted-foreground line-through'}`}>{t.tarefa}</p>
                <p className="text-muted-foreground text-xs">
                  {t.colaborador_nome ?? '—'} · {t.data ?? '—'}{t.prazo ? ` até ${t.prazo}` : ''}{t.origem ? ` · ${ROTULO_ORIGEM_TAREFA[t.origem] ?? t.origem}` : ''}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {pedidos.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">Pedidos de material ({rp.porDecidir} por decidir · {rp.porAtender} por atender)</h2>
          <ul className="grid gap-2">
            {pedidos.map((p) => (
              <li key={p.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{p.material_nome} · {quantidadeComUnidade(p)} · {ROTULO_ESTADO_PEDIDO[p.status] ?? p.status}</p>
                <p className="text-muted-foreground text-xs">{p.colaborador_nome ?? '—'}{p.acao_nome ? ` · ${p.acao_nome}` : ''} · {p.data ?? '—'}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
