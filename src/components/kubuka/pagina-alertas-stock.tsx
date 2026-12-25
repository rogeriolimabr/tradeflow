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
import { alertasAbertos, alertasFechados, resumirAlertas, type AlertaEcra } from '@/modulos/kubuka/alertas-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Alertas de stock (réplica de Alertas.jsx, só leitura): abertos por gravidade e os últimos fechados; tratar e resolver faz-se na ficha. */
export function PaginaAlertasStock() {
  const c = useCarregar(() => recursos.listar('kubuka_alertas', { por_pagina: 200 }), []) as Carga<{ itens: AlertaEcra[]; total?: number }>;
  const itens = c.dados?.itens ?? [];
  const r = resumirAlertas(itens);
  const abertos = alertasAbertos(itens);
  const fechados = alertasFechados(itens);
  const linha = (a: AlertaEcra) => (
    <li key={a.id} className="bg-card flex items-center justify-between gap-3 rounded-xl border p-3">
      <div className="min-w-0">
        <Link href={`/r/kubuka_alertas/${a.id}`} className="block truncate font-medium underline-offset-2 hover:underline">{a.titulo ?? '—'}</Link>
        <p className="text-muted-foreground truncate text-xs">{[a.tipo, a.gravidade].filter(Boolean).join(' · ')}</p>
      </div>
      <Badge variant="outline" className="shrink-0">{a.status}</Badge>
    </li>
  );
  return (
    <div>
      <CabecalhoPagina titulo="Alertas de stock" descricao="Rupturas e mercadoria em quarentena por tratar." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      <AvisoListaParcial total={c.dados?.total} carregados={c.dados?.itens?.length} />
      {c.erro && <ErroCarga erro={c.erro} aoTentar={c.recarregar} />}
      {c.carregando && !c.dados && !c.erro && <Carregando />}
      {c.dados && !abertos.length && !fechados.length && <EstadoVazio titulo="Sem alertas" texto="Os alertas de ruptura e de quarentena aparecem aqui." acao={null} />}
      {c.dados && (abertos.length > 0 || fechados.length > 0) && (
        <>
          <p className="mb-3 text-sm tabular-nums">{r.abertos} aberto(s) · {r.novos} novo(s) · {r.altos} de gravidade alta · {r.rupturas} ruptura(s) · {r.quarentenas} quarentena(s)</p>
          {abertos.length > 0 && <ul className="mb-4 grid gap-2">{abertos.map(linha)}</ul>}
          {fechados.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-medium">Fechados recentemente</h2>
              <ul className="grid gap-2">{fechados.map(linha)}</ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
