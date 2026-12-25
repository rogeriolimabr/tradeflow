'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { curtidasPorCategoria, ordenarCurtidasTv, type CurtidaTvGestaoEcra } from '@/modulos/campo/curtidas-tv-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Curtidas dos conteúdos da TV (réplica de CurtidaTVCowbell): só leitura; recentes primeiro. O e-mail não se mostra. */
export function PaginaCurtidasTvCampo() {
  const carga = useCarregar(() => recursos.listar('curtidas_tv', { por_pagina: 200 }), []) as Carga<{ itens: CurtidaTvGestaoEcra[]; total?: number }>;
  const registos = ordenarCurtidasTv(carga.dados?.itens ?? []);
  const porCategoria = curtidasPorCategoria(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Curtidas da TV" descricao="Quem curtiu os conteúdos da TV TradeFlow; cada pessoa vê as suas e a supervisão vê todas." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem curtidas" texto="As curtidas aos conteúdos da TV aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{registos.length} curtida(s) · {porCategoria.map((c) => `${c.categoria}: ${c.total}`).join(' · ')}</p>
          <ul className="grid gap-2">
            {registos.map((c) => (
              <li key={c.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{c.user_nome || 'Pessoa sem nome'}</p>
                <p className="text-muted-foreground text-xs">{c.categoria || 'Sem categoria'} · {c.data_hora ?? '—'}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
