'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { hojeEmLuanda } from '@/modulos/campo/ranking-ecra';
import { diaAberto, diaSemSaida, ordenarPresencasSupervisor, pendenciasDaPresenca, periodoDaPresenca, resumoDePresencasSupervisor, type PresencaSupervisorEcra } from '@/modulos/campo/presencas-supervisor-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Presença da supervisão (réplica do app Campo): só leitura; dias recentes e abertos primeiro (check-in e check-out são do servidor). */
export function PaginaPresencasSupervisorCampo() {
  const carga = useCarregar(() => recursos.listar('presencas_supervisor_campo', { por_pagina: 200 }), []) as Carga<{ itens: PresencaSupervisorEcra[]; total?: number }>;
  const registos = carga.dados?.itens ?? [];
  const hoje = hojeEmLuanda();
  const r = resumoDePresencasSupervisor(registos, hoje);

  return (
    <div>
      <CabecalhoPagina titulo="Presença da supervisão" descricao="Entrada e saída do dia de supervisores e coordenadores." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem presenças" texto="Os check-ins da supervisão aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">{r.abertas} em curso · {r.semSaida} sem saída · {r.fechadas} fechada(s) · {r.comPendencias} com pendências</h2>
          <ul className="grid gap-2">
            {ordenarPresencasSupervisor(registos, hoje).map((p) => {
              const pendencias = pendenciasDaPresenca(p);
              return (
                <li key={p.id} className="bg-card rounded-xl border p-3">
                  <p className="text-sm font-medium">{p.data ?? '—'} · {p.colaborador_nome ?? 'Sem nome'}{diaAberto(p, hoje) ? ' · em curso' : diaSemSaida(p, hoje) ? ' · sem saída' : ''}</p>
                  <p className="text-muted-foreground text-xs">{periodoDaPresenca(p, hoje)} · entrada: {p.checkin_loja || 'sem loja'} · saída: {p.checkout_loja || 'sem loja'}</p>
                  {pendencias.length > 0 && <p className="text-muted-foreground text-xs">Pendências: {pendencias.join('; ')}</p>}
                  {p.observacoes && <p className="text-muted-foreground text-xs">{p.observacoes}</p>}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
