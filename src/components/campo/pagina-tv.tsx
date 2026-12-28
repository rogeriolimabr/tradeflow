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
import { diariosFinalizadosDoMes } from './tv-diarios-carga';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { pode } from '@/nucleo/permissoes';
import { corDoAviso } from '@/modulos/campo/avisos-ecra';
import { agruparPorCanal, anunciosParaMostrar, diasRevertidos, listaCompleta, melhorDoMesParaTv, type PresencaRevertidaTv, type DiarioPodioTv, resumoCurtidas, type AnuncioTvEcra, type ConteudoTvEcra, type CurtidaTvEcra } from '@/modulos/campo/tv-ecra';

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
  const mes = new Date().toLocaleDateString('sv-SE', { timeZone: 'Africa/Luanda' }).slice(0, 7);
  const diarios = useCarregar(() => (veTodas ? diariosFinalizadosDoMes(mes) : Promise.resolve({ itens: [] as DiarioPodioTv[], total: 0 })), [veTodas, mes]) as Carga<{ itens: DiarioPodioTv[]; total?: number }>;
  const ativos = useCarregar(() => (veTodas ? recursos.listar('colaboradores', { status: 'ATIVO', por_pagina: 200 }) : Promise.resolve({ itens: [], total: 0 })), [veTodas]) as Carga<{ itens: { id: string }[]; total?: number }>;
  const revertidas = useCarregar(() => (veTodas ? recursos.listar('presencas_acao', { checkout_revertido: 'true', por_pagina: 200 }) : Promise.resolve({ itens: [], total: 0 })), [veTodas]) as Carga<{ itens: PresencaRevertidaTv[]; total?: number }>;
  const [aCurtir, setACurtir] = useState('');
  const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'Africa/Luanda' });
  const avisos = anunciosParaMostrar(anuncios.dados?.itens ?? [], hoje);
  const canais = agruparPorCanal(conteudos.dados?.itens ?? []);
  const erroPodio = diarios.erro ?? ativos.erro ?? revertidas.erro;
  const podioCarregado = Boolean(diarios.dados && ativos.dados && revertidas.dados);
  const podioCompleto = podioCarregado && [diarios.dados, ativos.dados, revertidas.dados].every((l) => listaCompleta(l?.total, l?.itens?.length ?? 0));
  const melhor = podioCompleto ? melhorDoMesParaTv(diarios.dados?.itens ?? [], hoje, veTodas, new Set((ativos.dados?.itens ?? []).map((c) => c.id)), diasRevertidos(revertidas.dados?.itens ?? [])) : null;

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
      {(conteudos.erro || anuncios.erro || erroPodio) && <ErroCarga erro={(conteudos.erro ?? anuncios.erro ?? erroPodio) as Error} aoTentar={() => { conteudos.recarregar(); anuncios.recarregar(); diarios.recarregar(); ativos.recarregar(); revertidas.recarregar(); }} />}
      <AvisoListaParcial total={anuncios.dados?.total} carregados={anuncios.dados?.itens?.length} />
      <AvisoListaParcial total={conteudos.dados?.total} carregados={conteudos.dados?.itens?.length} />
      <AvisoListaParcial total={diarios.dados?.total} carregados={diarios.dados?.itens?.length} />
      <AvisoListaParcial total={ativos.dados?.total} carregados={ativos.dados?.itens?.length} />
      <AvisoListaParcial total={revertidas.dados?.total} carregados={revertidas.dados?.itens?.length} />
      <AvisoListaParcial total={curtidas.dados?.total} carregados={curtidas.dados?.itens?.length} />
      {conteudos.carregando && !conteudos.dados && <Carregando />}
      {veTodas && podioCarregado && !podioCompleto && <p className="text-muted-foreground mb-4 text-sm">«Melhor do mês» indisponível: há mais registos do que os carregados.</p>}
      {melhor && (
        <section className="bg-card mb-4 rounded-xl border p-3">
          <h2 className="mb-2 text-sm font-semibold">Melhor do mês</h2>
          {melhor.sem_dados ? <p className="text-muted-foreground text-sm">Sem diários finalizados este mês.</p> : (
            <ol className="grid gap-1 text-sm">
              {melhor.podio.map((l, i) => (
                <li key={l.nome} className="flex items-center justify-between gap-2">
                  <span className="truncate">{['🥇', '🥈', '🥉'][i]} {l.nome}{l.loja ? ` · ${l.loja}` : ''}</span>
                  <span className="shrink-0 font-medium">{l.pontos} pts · {l.dias} d</span>
                </li>
              ))}
            </ol>
          )}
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
