'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarDiarios, resumoDeDiarios, ROTULO_ESTADO_DIARIO, type RegistoDiarioEcra } from '@/modulos/campo/diario-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Diário do campo (réplica do app Campo): só leitura; o servidor decide quem vê cada dia, fecha-o e calcula os pontos. */
export function PaginaDiarioCampo() {
  const carga = useCarregar(() => recursos.listar('registos_diarios', { por_pagina: 100 }), []) as Carga<{ itens: RegistoDiarioEcra[]; total?: number }>;
  const registos = ordenarDiarios(carga.dados?.itens ?? []);
  const r = resumoDeDiarios(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Diário do campo" descricao="Dias abertos, sem check-out e finalizados." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem registos" texto="Os dias registados aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">{r.abertos} aberto(s) · {r.semCheckout} sem check-out · {r.finalizados} fechado(s) · {r.pontos} ponto(s)</h2>
          <ul className="grid gap-2">
            {registos.map((d) => (
              <li key={d.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{d.colaborador_nome ?? '—'}{d.acao_nome ? ` · ${d.acao_nome}` : ''}</p>
                <p className="text-muted-foreground text-xs">{(d.data ?? '').slice(0, 10) || '—'} · {ROTULO_ESTADO_DIARIO[d.status] ?? d.status} · {d.pontos_ganhos ?? 0} ponto(s){d.motivo_fechamento ? ` · ${d.motivo_fechamento}` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
