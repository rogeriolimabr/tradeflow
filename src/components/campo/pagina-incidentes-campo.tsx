'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarIncidentes, resumoDeIncidentes, ROTULO_ESTADO_INCIDENTE, ROTULO_RISCO, type IncidenteEcra } from '@/modulos/campo/incidentes-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Incidentes operacionais (réplica do app Campo): só leitura; o servidor valida as transições e a trava de regressão. */
export function PaginaIncidentesCampo() {
  const carga = useCarregar(() => recursos.listar('incidentes_operacionais', { por_pagina: 100 }), []) as Carga<{ itens: IncidenteEcra[]; total?: number }>;
  const incidentes = ordenarIncidentes(carga.dados?.itens ?? []);
  const r = resumoDeIncidentes(incidentes);

  return (
    <div>
      <CabecalhoPagina titulo="Incidentes operacionais" descricao="Incidentes em aberto primeiro, por nível de risco." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !incidentes.length && <EstadoVazio titulo="Sem incidentes" texto="Os incidentes registados aparecem aqui." acao={null} />}
      {incidentes.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">{r.abertos} em aberto · {r.criticos} crítico(s) · {r.reincidentes} reincidente(s)</h2>
          <ul className="grid gap-2">
            {incidentes.map((i) => (
              <li key={i.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{i.titulo}</p>
                <p className="text-muted-foreground text-xs">{ROTULO_RISCO[i.nivel_risco] ?? i.nivel_risco} · {ROTULO_ESTADO_INCIDENTE[i.status] ?? i.status}{i.modulo ? ` · ${i.modulo}` : ''}{Number(i.num_reincidencias ?? 0) > 0 ? ` · ${i.num_reincidencias} reincidência(s)` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
