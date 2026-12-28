'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useSessao } from '@/components/app/sessao';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { pode } from '@/nucleo/permissoes';
import { corDoAviso } from '@/modulos/campo/avisos-ecra';
import { hojeEmLuanda, type EventoRanking } from '@/modulos/campo/ranking-ecra';
import { agruparPorCanal, anunciosParaMostrar, eventosJaCobremOMes, melhorDoMes, resumoCurtidas, type AnuncioTvEcra, type ConteudoTvEcra, type CurtidaTvEcra } from '@/modulos/campo/tv-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type ErroDeApi = Error & { erros?: Record<string, string> };
const https = (s: string | null | undefined) => (s && /^https:\/\//.test(s) ? s : null);

/** TV TradeFlow (réplica de ConteudoTVCowbell/AnuncioTVCowbell): anúncios no período e conteúdos aprovados por canal; curtir uma vez por conteúdo. */
export function PaginaTv() {
  const { usuario } = useSessao();
  const userId = (usuario as { id?: string } | null)?.id ?? null;
  const veTodas = Boolean(usuario && pode(usuario, 'ver_equipa', 'campo'));
  const anuncios = useCarregar(() => recursos.listar('anuncios_tv', { por_pagina: 100 }), []) as Carga<{ itens: AnuncioTvEcra[]; total?: number }>;
  const conteudos = useCarregar(() => recursos.listar('conteudos_tv', { por_pagina: 200 }), []) as Carga<{ itens: ConteudoTvEcra[]; total?: number }>;
  const curtidas = useCarregar(() => recursos.listar('curtidas_tv', { por_pagina: 200 }), []) as Carga<{ itens: CurtidaTvEcra[]; total?: number }>;
  const listarPagina = recursos.listar; // várias páginas seguidas; o aviso de lista parcial usa o total acumulado abaixo
  // Pódio: eventos do mais recente para o mais antigo, página a página até cobrir o mês (máx. 10 páginas); inativos à parte.
  const eventos = useCarregar(async () => {
    if (!veTodas) return null;
    const itens: EventoRanking[] = [];
    let total: number | undefined;
    for (let pagina = 1; pagina <= 10; pagina++) {
      const r = (await listarPagina('eventos_performance_campo', { por_pagina: 200, pagina, ordem: '-data_hora' })) as { itens: EventoRanking[]; total?: number };
      itens.push(...r.itens); total = r.total;
      if (!r.itens.length || eventosJaCobremOMes(itens, total, hojeEmLuanda())) break;
    }
    return { itens, total };
  }, [veTodas]) as Carga<{ itens: EventoRanking[]; total?: number } | null>;
  const inativos = useCarregar(() => (veTodas ? recursos.listar('colaboradores', { status: 'INATIVO', arquivados: 'todos', por_pagina: 200 }) : Promise.resolve(null)), [veTodas]) as Carga<{ itens: { id: string }[]; total?: number } | null>;
  const [aCurtir, setACurtir] = useState('');
  const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'Africa/Luanda' });
  const avisos = anunciosParaMostrar(anuncios.dados?.itens ?? [], hoje);
  const canais = agruparPorCanal(conteudos.dados?.itens ?? []);
  const podioPronto = Boolean(eventos.dados && inativos.dados);
  const podio = podioPronto ? melhorDoMes(eventos.dados?.itens ?? [], hojeEmLuanda(), veTodas, new Set((inativos.dados?.itens ?? []).map((c) => c.id)), eventosJaCobremOMes(eventos.dados?.itens ?? [], eventos.dados?.total, hojeEmLuanda())) : [];

  async function curtir(id: string) {
    setACurtir(id);
    try {
      await recursos.criar('curtidas_tv', { conteudo_id: id });
      curtidas.recarregar();
    } catch (e) {
      toast.error((e as ErroDeApi).message || 'Não foi possível curtir.');
    } finally { setACurtir(''); }
  }

  return (
    <div>
      <CabecalhoPagina titulo="TV TradeFlow" descricao="Anúncios e conteúdos por canal." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {(conteudos.erro || anuncios.erro || eventos.erro || inativos.erro) && <ErroCarga erro={(conteudos.erro ?? anuncios.erro ?? eventos.erro ?? inativos.erro) as Error} aoTentar={() => { conteudos.recarregar(); anuncios.recarregar(); eventos.recarregar(); inativos.recarregar(); }} />}
      <AvisoListaParcial total={anuncios.dados?.total} carregados={anuncios.dados?.itens?.length} />
      <AvisoListaParcial total={conteudos.dados?.total} carregados={conteudos.dados?.itens?.length} />
      <AvisoListaParcial total={curtidas.dados?.total} carregados={curtidas.dados?.itens?.length} />
      {veTodas && <AvisoListaParcial total={eventos.dados?.total} carregados={eventos.dados?.itens?.length} />}
      {veTodas && <AvisoListaParcial total={inativos.dados?.total} carregados={inativos.dados?.itens?.length} />}
      {conteudos.carregando && !conteudos.dados && <Carregando />}
      {podio.length > 0 && (
        <section className="bg-card mb-4 rounded-xl border p-3">
          <h2 className="mb-2 text-sm font-semibold">🏆 Melhor do mês</h2>
          <ol className="grid gap-1">
            {podio.map((l) => (
              <li key={l.posicao + l.nome} className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate">{l.posicao}.º {l.nome}</span>
                <span className="tabular-nums">{l.pontos} pts</span>
              </li>
            ))}
          </ol>
        </section>
      )}
      {avisos.length > 0 && (
        <ul className="mb-4 grid gap-2">
          {avisos.map((a) => (
            <li key={a.id} className="bg-card rounded-xl border p-3">
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium">{a.titulo}</p>
                <Badge variant={corDoAviso(a.tipo)} className="">{a.tipo}</Badge>
              </div>
              <p className="text-sm whitespace-pre-line">{a.mensagem}</p>
            </li>
          ))}
        </ul>
      )}
      {conteudos.dados && !canais.length && <EstadoVazio titulo="Sem conteúdos" texto="Os conteúdos aprovados da TV aparecem aqui." acao={null} />}
      {canais.map((g) => (
        <section key={g.canal} className="mb-4">
          <h2 className="mb-2 text-sm font-semibold">{g.canal}</h2>
          <ul className="grid gap-2">
            {g.itens.map((c) => {
              const r = resumoCurtidas(curtidas.dados?.itens ?? [], c.id, userId, veTodas);
              const abrir = https(c.url_video) ?? https(c.url_documento) ?? https(c.link_externo);
              return (
                <li key={c.id} className="bg-card flex items-center gap-3 rounded-xl border p-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{c.destaque ? '⭐ ' : ''}{c.titulo}</p>
                    {c.descricao && <p className="text-muted-foreground line-clamp-2 text-xs">{c.descricao}</p>}
                    {abrir && <a href={abrir} target="_blank" rel="noopener noreferrer" className="text-primary text-xs underline">Abrir</a>}
                  </div>
                  <Button variant={r.curtiu ? 'default' : 'outline'} className="" size="sm" disabled={r.curtiu || aCurtir === c.id} onClick={() => curtir(c.id)}>
                    {r.curtiu ? '♥' : '♡'}{r.total === null ? '' : ` ${r.total}`}
                  </Button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
