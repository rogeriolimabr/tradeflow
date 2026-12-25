'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarSessoesTv, resumoDeSessoesTv, textoDuracaoTv, type SessaoTvEcra } from '@/modulos/campo/sessoes-tv-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Sessões de visualização da TV (réplica de SessaoTVTradeFlow): só leitura; ativas primeiro. O e-mail e o identificador da sessão não se mostram. */
export function PaginaSessoesTvCampo() {
  const carga = useCarregar(() => recursos.listar('sessoes_tv', { por_pagina: 200 }), []) as Carga<{ itens: SessaoTvEcra[]; total?: number }>;
  const registos = ordenarSessoesTv(carga.dados?.itens ?? []);
  const r = resumoDeSessoesTv(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Sessões da TV" descricao="Quem está a ver a TV TradeFlow e durante quanto tempo." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem sessões" texto="As sessões de visualização da TV aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.ativas} ativa(s) de {r.total} · {textoDuracaoTv(r.segundosVistos)} vistos</p>
          <ul className="grid gap-2">
            {registos.map((s) => (
              <li key={s.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{s.user_nome || 'Pessoa sem nome'} · {s.status === 'ENCERRADA' ? 'Encerrada' : 'Ativa'}</p>
                <p className="text-muted-foreground text-xs">{s.canal || 'Sem canal'} · entrou {s.entrou_em ?? '—'} · {textoDuracaoTv(s.duracao_segundos)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
