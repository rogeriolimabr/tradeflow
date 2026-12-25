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
import { avancoAbertura, ordenarAberturas, resumirAberturas, type AberturaEcra } from '@/modulos/kubuka/aberturas-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Aberturas de stock (réplica de oliveAbertura, só leitura): lotes por aplicar primeiro; aplicar o lote faz-se na ficha. */
export function PaginaAberturasStock() {
  const c = useCarregar(() => recursos.listar('kubuka_aberturas_stock', { por_pagina: 200 }), []) as Carga<{ itens: AberturaEcra[]; total?: number }>;
  const itens = c.dados?.itens ?? [];
  const r = resumirAberturas(itens);
  const lista = ordenarAberturas(itens);
  return (
    <div>
      <CabecalhoPagina titulo="Aberturas de stock" descricao="Lotes com o saldo inicial por produto." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      <AvisoListaParcial total={c.dados?.total} carregados={c.dados?.itens?.length} />
      {c.erro && <ErroCarga erro={c.erro} aoTentar={c.recarregar} />}
      {c.carregando && !c.dados && !c.erro && <Carregando />}
      {c.dados && !lista.length && <EstadoVazio titulo="Sem aberturas" texto="Os lotes de abertura de stock aparecem aqui." acao={null} />}
      {c.dados && lista.length > 0 && (
        <>
          <p className="mb-3 text-sm tabular-nums">{r.lotes} lote(s) · {r.porAplicar} por aplicar · {r.aplicados} aplicado(s) · {r.comFalha} com falha · {r.unidadesAplicadas} un. aplicadas</p>
          <ul className="grid gap-2">
            {lista.map((a) => (
              <li key={a.id} className="bg-card flex items-center justify-between gap-3 rounded-xl border p-3">
                <div className="min-w-0">
                  <Link href={`/r/kubuka_aberturas_stock/${a.id}`} className="block truncate font-medium underline-offset-2 hover:underline">{a.lote_id ?? '—'}</Link>
                  <p className="text-muted-foreground truncate text-xs">{[a.data_referencia, `${a.total_un ?? 0} un.`, `linhas ${avancoAbertura(a)}`, a.is_teste ? 'teste' : null].filter(Boolean).join(' · ')}</p>
                </div>
                <Badge variant="outline" className="shrink-0">{a.status}</Badge>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
