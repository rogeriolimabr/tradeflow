'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { canalAtivo, ordenarCanaisTv, resumoDeCanaisTv, type CanalTvEcra } from '@/modulos/campo/canais-tv-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Canais da TV TradeFlow (réplica de CanalTVTradeFlow): só leitura; ativos primeiro. */
export function PaginaCanaisTvCampo() {
  const carga = useCarregar(() => recursos.listar('canais_tv', { por_pagina: 200 }), []) as Carga<{ itens: CanalTvEcra[]; total?: number }>;
  const registos = ordenarCanaisTv(carga.dados?.itens ?? []);
  const r = resumoDeCanaisTv(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Canais da TV" descricao="Canais onde se publicam os conteúdos da TV TradeFlow; só a gestão grava." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem canais" texto="Os canais criados para a TV aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.ativos} ativo(s) de {r.total} · {r.institucionais} institucional(is)</p>
          <ul className="grid gap-2">
            {registos.map((c) => (
              <li key={c.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{c.nome || 'Canal sem nome'}{canalAtivo(c) ? '' : ' · inativo'}</p>
                <p className="text-muted-foreground text-xs">Ordem {c.ordem ?? 0}{c.acao_nome ? ` · ${c.acao_nome}` : ''}{c.institucional ? ' · institucional' : ''}{c.card_melhor_mes ? ' · card «Melhor do mês»' : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
