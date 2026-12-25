'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { intervaloDaVisita, ordenarPresencas, resumoDePresencas, ROTULO_ESTADO_PRESENCA, type PresencaEcra } from '@/modulos/campo/presencas-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Presenças nas ações (réplica do app Campo): só leitura; o servidor decide o que cada pessoa vê e as decisões ficam nas ações do recurso. */
export function PaginaPresencasCampo() {
  const carga = useCarregar(() => recursos.listar('presencas_acao', { por_pagina: 200 }), []) as Carga<{ itens: PresencaEcra[]; total?: number }>;
  const presencas = ordenarPresencas(carga.dados?.itens ?? []);
  const r = resumoDePresencas(presencas);

  return (
    <div>
      <CabecalhoPagina titulo="Presenças do campo" descricao="Check-in e check-out por ação." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !presencas.length && <EstadoVazio titulo="Sem presenças" texto="As presenças visíveis para si aparecem aqui." acao={null} />}
      {presencas.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">{r.emVisita} em visita · {r.porAprovar} por aprovar · {r.comPendencias} com pendências · {r.fotoPendente} foto(s) pendente(s)</h2>
          <ul className="grid gap-2">
            {presencas.map((p) => (
              <li key={p.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{p.colaborador_nome ?? '—'} · {p.acao_nome ?? '—'}</p>
                <p className="text-muted-foreground text-xs">
                  {p.data ?? '—'} · {intervaloDaVisita(p)} · {ROTULO_ESTADO_PRESENCA[p.status] ?? p.status}
                  {p.checkout_com_pendencias ? ' · com pendências' : ''}{p.foto_checkin_pendente ? ' · foto pendente' : ''}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
