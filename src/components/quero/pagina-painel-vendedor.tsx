'use client';

import Link from 'next/link';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { useCarregar } from '@/hooks/use-carregar';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { recursos } from '@/lib/api';
import { acoesAtrasadas, contarPedidos, dataLuanda, proximasAcoes, type OportunidadeEcra, type PedidoEcra } from '@/modulos/quero/painel-vendedor-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type Lista<T> = { itens: T[]; total?: number };

function Cartao({ rotulo, valor, para }: { rotulo: string; valor: number; para: string }) {
  return (
    <Link href={para} className="bg-card rounded-xl border p-3">
      <p className="text-2xl font-semibold tabular-nums">{valor}</p>
      <p className="text-muted-foreground text-xs">{rotulo}</p>
    </Link>
  );
}

/**
 * Painel do vendedor (réplica de PainelVendedor.jsx): carteira, próximas ações do CRM e pedidos próprios.
 * Só mostra: cada lista já vem limitada pelo servidor ao que a pessoa pode ver; nada é calculado a favor do utilizador.
 */
export function PaginaPainelVendedor() {
  const clientes = useCarregar(() => recursos.listar('crm_clientes', { por_pagina: 1 }), []) as Carga<Lista<{ id: string }>>;
  const ops = useCarregar(() => recursos.listar('crm_oportunidades', { por_pagina: 200 }), []) as Carga<Lista<OportunidadeEcra>>;
  const pedidos = useCarregar(() => recursos.listar('quero_pedidos', { por_pagina: 200 }), []) as Carga<Lista<PedidoEcra>>;
  const hoje = dataLuanda(new Date());
  const listaOps = ops.dados?.itens ?? [];
  const contagens = contarPedidos(pedidos.dados?.itens ?? []);
  const erro = clientes.erro ?? ops.erro ?? pedidos.erro;
  const recarregar = () => { clientes.recarregar(); ops.recarregar(); pedidos.recarregar(); };

  return (
    <div>
      <CabecalhoPagina titulo="Painel do vendedor" descricao="Carteira, próximas ações e pedidos. Cada número vem do servidor para o seu perfil." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      <AvisoListaParcial total={ops.dados?.total} carregados={ops.dados?.itens?.length} />
      <AvisoListaParcial total={pedidos.dados?.total} carregados={pedidos.dados?.itens?.length} />
      {erro && <ErroCarga erro={erro} aoTentar={recarregar} />}
      {(clientes.carregando || ops.carregando || pedidos.carregando) && !ops.dados && <Carregando />}
      {!erro && ops.dados && pedidos.dados && (
        <div className="grid max-w-3xl gap-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Cartao rotulo="Clientes na carteira" valor={clientes.dados?.total ?? clientes.dados?.itens.length ?? 0} para="/r/crm_clientes" />
            <Cartao rotulo="Ações atrasadas" valor={acoesAtrasadas(listaOps, hoje)} para="/r/crm_oportunidades" />
            <Cartao rotulo="Pedidos em preparação" valor={contagens.RASCUNHO ?? 0} para="/r/quero_pedidos" />
            <Cartao rotulo="Pedidos enviados" valor={contagens.ENVIADO ?? 0} para="/r/quero_pedidos" />
          </div>
          <section className="bg-card grid gap-2 rounded-xl border p-4">
            <h2 className="text-base font-semibold">Próximas ações (CRM)</h2>
            {!proximasAcoes(listaOps).length && <p className="text-muted-foreground text-sm">Sem ações de CRM em aberto.</p>}
            {proximasAcoes(listaOps).map((o) => (
              <div key={o.id} className="flex items-baseline justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium">{o.titulo}</p>
                  <p className="text-muted-foreground text-xs">{o.etapa} · {o.proxima_acao || 'sem próxima ação'}</p>
                </div>
                <span className={`shrink-0 text-xs font-semibold tabular-nums ${o.proxima_data && o.proxima_data < hoje ? 'text-destructive' : ''}`}>{o.proxima_data || '—'}</span>
              </div>
            ))}
          </section>
        </div>
      )}
    </div>
  );
}
