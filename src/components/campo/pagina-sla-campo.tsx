'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ambitoDaRegra, ordenarRegrasSla, resumoDeRegrasSla, ROTULO_ENTIDADE_SLA, ROTULO_PRIORIDADE_SLA, slaAtiva, textoPrazoSla, type SlaEcra } from '@/modulos/campo/sla-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** SLA de prazos (réplica de SlaConfig): só leitura; ativas primeiro, regras por tipo antes das de prioridade. */
export function PaginaSlaCampo() {
  const carga = useCarregar(() => recursos.listar('sla_config', { por_pagina: 200 }), []) as Carga<{ itens: (SlaEcra)[]; total?: number }>;
  const registos = ordenarRegrasSla(carga.dados?.itens ?? []);
  const r = resumoDeRegrasSla(registos);

  return (
    <div>
      <CabecalhoPagina titulo="SLA de prazos" descricao="Horas para resolver uma ocorrência; a regra por tipo vale mais do que a de prioridade." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem regras" texto="As regras de SLA configuradas aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.ativas} ativa(s) · {r.porTipo} por tipo · {r.porPrioridade} por prioridade</p>
          <ul className="grid gap-2">
            {registos.map((s) => (
              <li key={s.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{textoPrazoSla(s.sla_horas)} · {ROTULO_ENTIDADE_SLA[s.entidade ?? ''] ?? 'Ocorrência'}{slaAtiva(s) ? '' : ' · inativa'}</p>
                <p className="text-muted-foreground text-xs">{ambitoDaRegra(s) === 'TIPO' ? `Tipo ${s.categoria}` : 'Só por prioridade'}{s.prioridade ? ` · prioridade ${ROTULO_PRIORIDADE_SLA[s.prioridade] ?? s.prioridade}` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
