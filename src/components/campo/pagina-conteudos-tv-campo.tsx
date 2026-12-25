'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarConteudosTvGestao, resumoDeConteudosTvGestao, type ConteudoTvGestaoEcra } from '@/modulos/campo/conteudos-tv-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Conteúdos da TV para a gestão (réplica de ConteudoTVCowbell): só leitura; por aprovar primeiro. */
export function PaginaConteudosTvCampo() {
  const carga = useCarregar(() => recursos.listar('conteudos_tv', { por_pagina: 200 }), []) as Carga<{ itens: ConteudoTvGestaoEcra[]; total?: number }>;
  const registos = ordenarConteudosTvGestao(carga.dados?.itens ?? []);
  const r = resumoDeConteudosTvGestao(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Conteúdos da TV" descricao="Todos os conteúdos da TV TradeFlow, com os enviados pela equipa por aprovar em primeiro." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem conteúdos" texto="Os conteúdos da TV aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.porAprovar} por aprovar · {r.ativos} ativo(s) de {r.total} · {r.destaques} em destaque</p>
          <ul className="grid gap-2">
            {registos.map((c) => (
              <li key={c.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{c.titulo || 'Conteúdo sem título'}{c.pendente_aprovacao ? ' · por aprovar' : c.ativo === false ? ' · inativo' : ''}{c.destaque ? ' · destaque' : ''}</p>
                <p className="text-muted-foreground text-xs">{c.categoria || 'Sem categoria'} · {c.canal || 'Institucional'}{c.criado_por_nome ? ` · enviado por ${c.criado_por_nome}` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
