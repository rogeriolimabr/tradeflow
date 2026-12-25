'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarOcorrencias, resumoDeOcorrencias, type OcorrenciaEcra } from '@/modulos/campo/ocorrencias-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
const PRAZO: Record<string, string> = { NO_PRAZO: 'no prazo', PROXIMO_VENCIMENTO: 'perto de vencer', VENCIDO: 'vencida' };
/** Ocorrências do campo: só leitura. */
export function PaginaOcorrenciasCampo() {
  const carga = useCarregar(() => recursos.listar('ocorrencias', { por_pagina: 200 }), []) as Carga<{ itens: OcorrenciaEcra[]; total?: number }>;
  const registos = ordenarOcorrencias(carga.dados?.itens ?? []);
  const r = resumoDeOcorrencias(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Ocorrências do campo" descricao="Abertas primeiro: vencidas, depois perto de vencer, por prioridade." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem ocorrências" texto="As ocorrências do campo aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.abertas} aberta(s) · {r.vencidas} vencida(s) · {r.criticas} crítica(s) · {r.semResponsavel} sem responsável</p>
          <ul className="grid gap-2">
            {registos.map((p) => (
              <li key={p.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{p.titulo || 'Ocorrência sem título'}</p>
                <p className="text-muted-foreground text-xs">{p.loja_nome || 'Sem loja'} · {p.tipo ?? 'sem tipo'} · {p.prioridade ?? 'sem prioridade'} · {p.status ?? 'sem estado'}{p.status_prazo ? ` · ${PRAZO[p.status_prazo] ?? p.status_prazo}` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
