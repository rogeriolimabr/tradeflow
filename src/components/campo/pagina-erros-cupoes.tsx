'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { diferencaDaPendencia, ordenarErrosCupao, ordenarPendenciasCupao, resumoDeErrosCupao, ROTULO_ESTADO_ERRO, ROTULO_SEVERIDADE, type ErroCupaoEcra, type PendenciaCupaoEcra } from '@/modulos/campo/erros-cupoes-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Erros e pendências dos cupões (réplica do app Campo): só leitura; por tratar primeiro (tratar é do servidor, só da supervisão). */
export function PaginaErrosCupoes() {
  const erros = useCarregar(() => recursos.listar('erros_cupao_detectado', { por_pagina: 200 }), []) as Carga<{ itens: ErroCupaoEcra[]; total?: number }>;
  const pendencias = useCarregar(() => recursos.listar('pendencias_cupao', { por_pagina: 200 }), []) as Carga<{ itens: PendenciaCupaoEcra[]; total?: number }>;
  const listaErros = erros.dados?.itens ?? [];
  const listaPend = pendencias.dados?.itens ?? [];
  const r = resumoDeErrosCupao(listaErros, listaPend);

  return (
    <div>
      <CabecalhoPagina titulo="Erros dos cupões" descricao="Erros detetados nos cupões e pendências de conferência." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {erros.erro && <ErroCarga erro={erros.erro} aoTentar={erros.recarregar} />}
      <AvisoListaParcial total={erros.dados?.total} carregados={erros.dados?.itens?.length} />
      <AvisoListaParcial total={pendencias.dados?.total} carregados={pendencias.dados?.itens?.length} />
      {pendencias.erro && <ErroCarga erro={pendencias.erro} aoTentar={pendencias.recarregar} />}
      {(erros.carregando && !erros.dados) && <Carregando />}
      {erros.dados && !listaErros.length && !listaPend.length && <EstadoVazio titulo="Sem erros" texto="Os erros e pendências dos cupões aparecem aqui." acao={null} />}
      {(listaErros.length > 0 || listaPend.length > 0) && (
        <h2 className="mb-1 text-sm font-medium">{r.porTratar} por tratar ({r.criticosPorTratar} crítico(s)) · {r.tratados} tratado(s) · {r.pendenciasPorResolver} pendência(s) por resolver</h2>
      )}
      {listaErros.length > 0 && (
        <section className="mb-4">
          <h3 className="text-muted-foreground mb-1 text-xs font-medium uppercase">Erros detetados</h3>
          <ul className="grid gap-2">
            {ordenarErrosCupao(listaErros).map((e) => (
              <li key={e.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{e.tipo_erro ?? 'Erro'} · {ROTULO_SEVERIDADE[e.severidade ?? ''] ?? e.severidade ?? '—'} · {ROTULO_ESTADO_ERRO[e.status] ?? e.status}</p>
                <p className="text-muted-foreground text-xs">{e.acao_nome ?? 'Sem ação'}{e.loja_nome ? ` · ${e.loja_nome}` : ''}{e.promotora_nome ? ` · ${e.promotora_nome}` : ''}{e.numero_afetado ? ` · nº ${e.numero_afetado}` : ''}{e.descricao ? ` · ${e.descricao}` : ''}{e.corrigido_por_nome ? ` · tratado por ${e.corrigido_por_nome}` : ''}{e.nota_correcao ? ` (${e.nota_correcao})` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {listaPend.length > 0 && (
        <section>
          <h3 className="text-muted-foreground mb-1 text-xs font-medium uppercase">Pendências</h3>
          <ul className="grid gap-2">
            {ordenarPendenciasCupao(listaPend).map((p) => {
              const dif = diferencaDaPendencia(p);
              return (
                <li key={p.id} className="bg-card rounded-xl border p-3">
                  <p className="text-sm font-medium">{p.data ?? 'Sem dia'} · {p.promotora_nome ?? 'Sem nome'} · {p.resolvido ? 'Resolvida' : 'Por resolver'}</p>
                  <p className="text-muted-foreground text-xs">{p.acao_nome ?? 'Sem ação'}{p.loja_nome ? ` · ${p.loja_nome}` : ''}{p.mensagem ? ` · ${p.mensagem}` : ''}{dif !== null ? ` · diferença ${dif}` : ''}{p.resolvido_por_nome ? ` · resolvida por ${p.resolvido_por_nome}` : ''}</p>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
