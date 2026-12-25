'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { conquistaPorConfirmar, ordenarReabastecimentos, resumoDeReabastecimentos, ROTULO_OPERACAO, type ReabastecimentoEcra } from '@/modulos/campo/reabastecimentos-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Reabastecimentos e conquistas de espaço (réplica do app Campo): só leitura; o servidor carimba data e hora. */
export function PaginaReabastecimentos() {
  const carga = useCarregar(() => recursos.listar('reabastecimentos', { por_pagina: 200 }), []) as Carga<{ itens: ReabastecimentoEcra[]; total?: number }>;
  const registos = ordenarReabastecimentos(carga.dados?.itens ?? []);
  const r = resumoDeReabastecimentos(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Reabastecimentos" descricao="Reposição na prateleira e conquista de espaço, as conquistas por confirmar primeiro." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem reabastecimentos" texto="As reposições registadas no campo aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">{r.reposicoes} reposição(ões) · {r.conquistas} conquista(s) · {r.porConfirmar} por confirmar · {r.unidades} unidade(s)</h2>
          <ul className="grid gap-2">
            {registos.map((x) => (
              <li key={x.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{x.produto_nome || 'Produto'}{x.loja_nome ? ` · ${x.loja_nome}` : ''}</p>
                <p className="text-muted-foreground text-xs">{ROTULO_OPERACAO[String(x.tipo_operacao)] ?? x.tipo_operacao} · {Number(x.quantidade_reposta ?? 0)} unidade(s) · {x.data ?? 'n/d'} {x.hora ?? ''}{conquistaPorConfirmar(x) ? ' · por confirmar' : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
