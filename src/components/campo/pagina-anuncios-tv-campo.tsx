'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { estadoDoAnuncioTv, ordenarAnunciosTvGestao, resumoDeAnunciosTvGestao, type AnuncioTvGestaoEcra, type EstadoAnuncioTv } from '@/modulos/campo/anuncios-tv-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
const TEXTO_ESTADO: Record<EstadoAnuncioTv, string> = { EM_EXIBICAO: 'em exibição', AGENDADO: 'agendado', INATIVO: 'inativo', EXPIRADO: 'expirado' };

/** Anúncios da TV (réplica de AnuncioTVCowbell): só leitura; em exibição primeiro. */
export function PaginaAnunciosTvCampo() {
  const carga = useCarregar(() => recursos.listar('anuncios_tv', { por_pagina: 200 }), []) as Carga<{ itens: AnuncioTvGestaoEcra[]; total?: number }>;
  const hoje = new Date().toISOString().slice(0, 10);
  const registos = ordenarAnunciosTvGestao(carga.dados?.itens ?? [], hoje);
  const r = resumoDeAnunciosTvGestao(registos, hoje);

  return (
    <div>
      <CabecalhoPagina titulo="Anúncios da TV" descricao="Avisos e promoções da TV TradeFlow e o período em que passam; só a gestão grava." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem anúncios" texto="Os anúncios da TV aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.EM_EXIBICAO} em exibição · {r.AGENDADO} agendado(s) · {r.EXPIRADO} expirado(s) · {r.INATIVO} inativo(s)</p>
          <ul className="grid gap-2">
            {registos.map((a) => (
              <li key={a.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{a.titulo || 'Anúncio sem título'} · {TEXTO_ESTADO[estadoDoAnuncioTv(a, hoje)]}{a.destaque ? ' · destaque' : ''}</p>
                <p className="text-muted-foreground text-xs">{a.tipo || 'info'} · {a.exibe_de ?? 'sem início'} → {a.exibe_ate ?? 'sem fim'}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
