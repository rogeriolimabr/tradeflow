'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarEventosPerformance, pontosPorPessoa, type EventoPerformanceEcra } from '@/modulos/campo/eventos-performance-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Eventos de performance (réplica do app Campo): só leitura; pontos por pessoa e os eventos mais recentes (os pontos são do servidor). */
export function PaginaEventosPerformanceCampo() {
  const carga = useCarregar(() => recursos.listar('eventos_performance_campo', { por_pagina: 200 }), []) as Carga<{ itens: EventoPerformanceEcra[]; total?: number }>;
  const registos = ordenarEventosPerformance(carga.dados?.itens ?? []);

  return (
    <div>
      <CabecalhoPagina titulo="Eventos de performance" descricao="Pontos ganhos ou perdidos pelas pessoas do campo." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem eventos" texto="Os pontos lançados no campo aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <ul className="grid gap-1 text-sm">
            {pontosPorPessoa(registos).map((t) => <li key={t.pessoa}>{t.pessoa}: {t.pontos} ponto(s) em {t.eventos} evento(s)</li>)}
          </ul>
          <ul className="grid gap-2">
            {registos.map((e) => (
              <li key={e.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{e.pessoa_nome ?? 'Sem nome'} · {e.pontos ?? 0} ponto(s) · {e.tipo ?? '—'}</p>
                <p className="text-muted-foreground text-xs">{e.data_hora ?? '—'}{e.motivo ? ` · ${e.motivo}` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
