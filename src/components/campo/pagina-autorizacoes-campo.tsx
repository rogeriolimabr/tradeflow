'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarAutorizacoes, resumoDeAutorizacoes, rotuloDoTipo, type AutorizacaoEcra } from '@/modulos/campo/autorizacoes-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Autorizações de check-in (réplica do app Campo): só leitura; pendentes primeiro (aprovar ou recusar é do servidor, só da supervisão). */
export function PaginaAutorizacoesCampo() {
  const carga = useCarregar(() => recursos.listar('autorizacoes_checkin', { por_pagina: 200 }), []) as Carga<{ itens: AutorizacaoEcra[]; total?: number }>;
  const registos = carga.dados?.itens ?? [];
  const r = resumoDeAutorizacoes(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Autorizações de check-in" descricao="Pedidos de check-in fora do horário e de saída antecipada." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem pedidos" texto="Os pedidos de autorização aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">{r.pendentes} por decidir ({r.saidasAntecipadas} saída(s) antecipada(s)) · {r.aprovadas} aprovada(s) · {r.recusadas} recusada(s)</h2>
          <ul className="grid gap-2">
            {ordenarAutorizacoes(registos).map((a) => (
              <li key={a.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{a.data} · {a.colaborador_nome ?? 'Sem nome'} · {rotuloDoTipo(a.tipo)}</p>
                <p className="text-muted-foreground text-xs">{a.acao_nome ?? 'Sem ação'}{a.ponto ? ` · ${a.ponto}` : ''} · {a.status}{a.motivo ? ` · ${a.motivo}` : ''}{a.decidido_por_nome ? ` · decidido por ${a.decidido_por_nome}` : ''}{a.motivo_decisao ? ` (${a.motivo_decisao})` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
