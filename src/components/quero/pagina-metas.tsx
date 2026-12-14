'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { quero } from '@/lib/api';
import { formatarKz } from '@/nucleo/texto';
import { larguraBarra, mesVizinho, textoCumprimento } from '@/modulos/quero/metas-ecra';
import type { ResultadoApuramento } from '@/modulos/quero/metas-servidor';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/**
 * Metas comerciais do mês (réplica de Crescimento.jsx/metasOlive): resultado por vendedor contra a meta ativa.
 * O apuramento é do servidor (eventos de venda no mês de Luanda); o ecrã só mostra, nunca recalcula nem grava.
 */
export function PaginaMetas() {
  const [mes, setMes] = useState('');
  const apuramento = useCarregar(() => quero.metas(mes ? { mes } : {}), [mes]) as Carga<ResultadoApuramento>;
  const dados = apuramento.dados;
  const mesAtual = dados?.mes ?? mes;

  return (
    <div>
      <CabecalhoPagina titulo="Metas comerciais" descricao="Resultado do mês por vendedor (vendas menos devoluções e cancelamentos) contra a meta ativa." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {mesAtual && (
        <div className="mb-4 flex items-center gap-2">
          <Button variant="outline" className="" size="sm" onClick={() => setMes(mesVizinho(mesAtual, -1))}>Mês anterior</Button>
          <span className="min-w-20 text-center text-sm font-medium tabular-nums">{mesAtual}</span>
          <Button variant="outline" className="" size="sm" onClick={() => setMes(mesVizinho(mesAtual, 1))}>Mês seguinte</Button>
        </div>
      )}
      {apuramento.erro && <ErroCarga erro={apuramento.erro} aoTentar={apuramento.recarregar} />}
      {apuramento.carregando && !dados && <Carregando />}
      {dados && !dados.vendedores.length && <EstadoVazio titulo="Sem vendas neste mês" texto="Quando houver vendas reconhecidas, o resultado de cada vendedor aparece aqui." acao={null} />}
      {dados && dados.vendedores.length > 0 && (
        <>
          <p className="mb-3 text-sm">Total do mês: <span className="font-semibold tabular-nums">{formatarKz(dados.total)}</span></p>
          <ul className="grid gap-2">
            {dados.vendedores.map((v) => (
              <li key={v.user_id} className="bg-card rounded-xl border p-3">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="min-w-0 truncate font-medium">{v.nome ?? v.user_id}</p>
                  <p className="font-semibold tabular-nums">{formatarKz(v.resultado)}</p>
                </div>
                <div className="bg-muted mt-2 h-2 overflow-hidden rounded-full" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={larguraBarra(v.cumprimento_percent)}>
                  <div className="bg-primary h-full" style={{ width: `${larguraBarra(v.cumprimento_percent)}%` }} />
                </div>
                <p className="text-muted-foreground mt-1 text-xs tabular-nums">
                  {textoCumprimento(v)}{v.meta ? ` · meta ${formatarKz(v.meta.valor_meta)}` : ''} · vendas {formatarKz(v.reconhecido)} · devoluções {formatarKz(v.devolucoes)} · cancelamentos {formatarKz(v.cancelamentos)}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
