'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { intervaloDoDia, ordenarPresencasSupervisor, pendenciasDaPresenca, resumoDePresencasSupervisor, type PresencaSupervisorEcra } from '@/modulos/campo/presencas-supervisor-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Presença diária da supervisão (réplica do app Campo): só leitura; o check-in e o check-out fazem-se pelo recurso. */
export function PaginaPresencasSupervisorCampo() {
  const carga = useCarregar(() => recursos.listar('presencas_supervisor_campo', { por_pagina: 200 }), []) as Carga<{ itens: PresencaSupervisorEcra[]; total?: number }>;
  const presencas = ordenarPresencasSupervisor(carga.dados?.itens ?? []);
  const r = resumoDePresencasSupervisor(presencas);

  return (
    <div>
      <CabecalhoPagina titulo="Presença da supervisão" descricao="Check-in e check-out do dia de supervisores e coordenadores." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !presencas.length && <EstadoVazio titulo="Sem presenças" texto="As presenças visíveis para si aparecem aqui." acao={null} />}
      {presencas.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">{r.emCurso} em curso · {r.fechados} fechado(s) · {r.comPendencias} com pendências</h2>
          <ul className="grid gap-2">
            {presencas.map((p) => (
              <li key={p.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{p.colaborador_nome ?? '—'}</p>
                <p className="text-muted-foreground text-xs">
                  {p.data ?? '—'} · {intervaloDoDia(p)}
                  {p.checkin_loja ? ` · entrada: ${p.checkin_loja}` : ''}{p.checkout_loja ? ` · saída: ${p.checkout_loja}` : ''}
                </p>
                {pendenciasDaPresenca(p).length > 0 && <p className="text-xs">Pendências: {pendenciasDaPresenca(p).join('; ')}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
