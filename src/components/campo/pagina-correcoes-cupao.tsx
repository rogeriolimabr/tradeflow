'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { descreverCorrecao, ordenarCorrecoesCupao, resumoDeCorrecoesCupao, ROTULO_ESTADO_CORRECAO, ROTULO_MOTIVO_CORRECAO, type CorrecaoCupaoEcra } from '@/modulos/campo/correcoes-cupao-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Correções de cupão (réplica do app Campo): só leitura; pendentes primeiro (aprovar ou recusar é do servidor, só da supervisão). */
export function PaginaCorrecoesCupao() {
  const carga = useCarregar(() => recursos.listar('pedidos_correcao_cupao', { por_pagina: 200 }), []) as Carga<{ itens: CorrecaoCupaoEcra[]; total?: number }>;
  const registos = carga.dados?.itens ?? [];
  const r = resumoDeCorrecoesCupao(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Correções de cupões" descricao="Pedidos das promotoras para corrigir o número de um cupão." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem pedidos" texto="Os pedidos de correção de cupões aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">{r.pendentes} por decidir ({r.semNumeroNovo} sem número novo) · {r.aprovadas} aprovado(s) · {r.recusadas} recusado(s)</h2>
          <ul className="grid gap-2">
            {ordenarCorrecoesCupao(registos).map((c) => (
              <li key={c.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{descreverCorrecao(c)} · {ROTULO_ESTADO_CORRECAO[c.status] ?? c.status}</p>
                <p className="text-muted-foreground text-xs">{c.colaborador_nome ?? 'Sem nome'} · {c.loja_nome ?? 'Sem loja'}{c.acao_nome ? ` · ${c.acao_nome}` : ''} · {ROTULO_MOTIVO_CORRECAO[c.motivo ?? ''] ?? c.motivo ?? '—'}{c.detalhe ? ` (${c.detalhe})` : ''}{c.decidido_por_nome ? ` · decidido por ${c.decidido_por_nome}` : ''}{c.motivo_decisao ? ` (${c.motivo_decisao})` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
