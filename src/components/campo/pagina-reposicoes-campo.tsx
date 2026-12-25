'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarReposicoes, resumoDeReposicoes, type ReposicaoEcra } from '@/modulos/campo/reposicoes-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Pedidos de reposição da loja (réplica do app Campo): só leitura; abertos primeiro (atender e cancelar são do servidor). */
export function PaginaReposicoesCampo() {
  const carga = useCarregar(() => recursos.listar('pedidos_reposicao_loja', { por_pagina: 200 }), []) as Carga<{ itens: ReposicaoEcra[]; total?: number }>;
  const registos = ordenarReposicoes(carga.dados?.itens ?? []);
  const r = resumoDeReposicoes(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Pedidos de reposição" descricao="Produtos a repor nas lojas, pedidos por quem está no terreno." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem pedidos" texto="Os pedidos de reposição feitos nas lojas aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.abertos} aberto(s) · {r.atendidos} atendido(s) · {r.cancelados} cancelado(s)</p>
          <ul className="grid gap-2">
            {registos.map((p) => (
              <li key={p.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{p.produto_nome ?? 'Sem produto'} · {p.quantidade ?? 0}{p.unidade ? ` ${p.unidade}` : ''} · {p.status ?? '—'}</p>
                <p className="text-muted-foreground text-xs">{p.ponto ?? 'Sem loja'} · {p.acao_nome ?? 'Sem ação'} · {p.solicitado_por_nome ?? 'Sem autor'} · {p.data ?? '—'}</p>
                {p.motivo && <p className="text-muted-foreground mt-1 text-xs">{p.motivo}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
