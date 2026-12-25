'use client';

import { useMemo, useState } from 'react';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { hojeEmLuanda, PERIODOS_RANKING, quadroRanking, type EventoRanking, type PeriodoRanking } from '@/modulos/campo/ranking-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Ranking de pontos do campo (réplica de Ranking/RankingDiario): só leitura; quem não vê a equipa só vê os seus próprios pontos (filtro do servidor). */
export function PaginaRanking() {
  const lista = useCarregar(() => recursos.listar('eventos_performance_campo', { por_pagina: 200, ordem: '-data_hora' }), []) as Carga<{ itens: EventoRanking[]; total?: number }>;
  const [periodo, setPeriodo] = useState<PeriodoRanking>('dia');
  const [dia, setDia] = useState(() => hojeEmLuanda());
  const linhas = useMemo(() => quadroRanking(lista.dados?.itens ?? [], periodo, dia || hojeEmLuanda()), [lista.dados, periodo, dia]);
  const entrada = 'border-input bg-background h-9 rounded-md border px-3 text-sm';

  return (
    <div>
      <CabecalhoPagina titulo="Ranking do campo" descricao="Pontos por pessoa no dia, na semana ou no mês." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {lista.erro && <ErroCarga erro={lista.erro} aoTentar={lista.recarregar} />}
      <AvisoListaParcial total={lista.dados?.total} carregados={lista.dados?.itens?.length} />
      {lista.carregando && !lista.dados && <Carregando />}
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <div>
          <label htmlFor="rk-periodo" className="text-muted-foreground mb-1 block text-xs">Período</label>
          <select id="rk-periodo" className={entrada} value={periodo} onChange={(e) => setPeriodo(e.target.value as PeriodoRanking)}>
            {PERIODOS_RANKING.map((p) => <option key={p.valor} value={p.valor}>{p.rotulo}</option>)}
          </select>
        </div>
        <div><label htmlFor="rk-dia" className="text-muted-foreground mb-1 block text-xs">Dia de referência</label><input id="rk-dia" type="date" className={entrada} value={dia} onChange={(e) => setDia(e.target.value)} /></div>
      </div>
      {lista.dados && !linhas.length && <EstadoVazio titulo="Sem pontos" texto="Os pontos ganhos no período aparecem aqui." acao={null} />}
      <ol className="grid gap-2">
        {linhas.map((l) => (
          <li key={l.colaboradorId} className="bg-card flex items-center justify-between gap-3 rounded-xl border p-3 text-sm">
            <span><strong>{l.posicao}.º</strong> {l.nome}</span>
            <span className="text-right">
              <strong>{l.total}</strong> pts
              <span className="text-muted-foreground block text-xs">Operação {l.operacao} · Formação {l.treinamento} · Mérito {l.merito}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
