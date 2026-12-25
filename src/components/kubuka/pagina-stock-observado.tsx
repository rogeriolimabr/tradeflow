'use client';

import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { recursos } from '@/lib/api';
import { produtosEmRuptura, resumirObservado, ultimosObservados, type ObservadoEcra } from '@/modulos/kubuka/stock-observado-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Stock observado nas lojas (réplica de StockObservado, só leitura): produtos mais vistos em ruptura e os últimos registos. Não mexe no saldo. */
export function PaginaStockObservado() {
  const c = useCarregar(() => recursos.listar('kubuka_stock_observado', { por_pagina: 200 }), []) as Carga<{ itens: ObservadoEcra[]; total?: number }>;
  const itens = c.dados?.itens ?? [];
  const r = resumirObservado(itens);
  const ruptura = produtosEmRuptura(itens);
  const ultimos = ultimosObservados(itens);
  return (
    <div>
      <CabecalhoPagina titulo="Stock observado" descricao="O que a equipa viu nas lojas: rupturas e quantidades." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      <AvisoListaParcial total={c.dados?.total} carregados={c.dados?.itens?.length} />
      {c.erro && <ErroCarga erro={c.erro} aoTentar={c.recarregar} />}
      {c.carregando && !c.dados && !c.erro && <Carregando />}
      {c.dados && !r.registos && <EstadoVazio titulo="Sem observações" texto="O stock visto nas visitas às lojas aparece aqui." acao={null} />}
      {c.dados && r.registos > 0 && (
        <>
          <p className="mb-3 text-sm tabular-nums">{r.registos} registo(s) · {r.rupturas} ruptura(s) · {r.clientes} cliente(s) · {r.produtos} produto(s)</p>
          {ruptura.length > 0 && (
            <section className="mb-4">
              <h2 className="mb-2 text-sm font-medium">Produtos em ruptura</h2>
              <ul className="grid gap-2">
                {ruptura.map((p) => (
                  <li key={p.produto} className="bg-card flex items-center justify-between gap-3 rounded-xl border p-3">
                    <span className="truncate font-medium">{p.produto}</span>
                    <span className="text-muted-foreground shrink-0 text-xs tabular-nums">{p.vezes}× · última {p.ultima || '—'}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section>
            <h2 className="mb-2 text-sm font-medium">Últimos registos</h2>
            <ul className="grid gap-2">
              {ultimos.map((o) => (
                <li key={o.id} className="bg-card flex items-center justify-between gap-3 rounded-xl border p-3">
                  <div className="min-w-0">
                    <Link href={`/r/kubuka_stock_observado/${o.id}`} className="block truncate font-medium underline-offset-2 hover:underline">{o.produto_nome ?? o.sku ?? '—'}</Link>
                    <p className="text-muted-foreground truncate text-xs">{[o.data, o.cliente_nome, o.quantidade_obs != null ? `${o.quantidade_obs} un.` : null, o.concorrente].filter(Boolean).join(' · ')}</p>
                  </div>
                  {o.ruptura === true && <Badge variant="outline" className="shrink-0">Ruptura</Badge>}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
