'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { agruparSortido, resumoDeSortido, type SortidoEcra } from '@/modulos/campo/sortido-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Sortido da rede (réplica do app Campo): só leitura; o da loja tem prioridade sobre o da rede e só o administrador grava. */
export function PaginaSortidoCampo() {
  const carga = useCarregar(() => recursos.listar('sortido_rede', { por_pagina: 200 }), []) as Carga<{ itens: SortidoEcra[]; total?: number }>;
  const registos = carga.dados?.itens ?? [];
  const grupos = agruparSortido(registos);
  const r = resumoDeSortido(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Sortido da rede" descricao="Produtos que cada rede ou loja deve ter na gôndola." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !grupos.length && <EstadoVazio titulo="Sem sortido" texto="O sortido configurado aparece aqui." acao={null} />}
      {grupos.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">{r.produtos} produto(s) · {r.redes} rede(s) · {r.lojas} loja(s) com sortido próprio</h2>
          <ul className="grid gap-2">
            {grupos.map((g) => (
              <li key={g.chave} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{g.titulo}</p>
                <p className="text-muted-foreground text-xs">{g.itens.map((i) => i.produto_nome ?? 'Produto').join(' · ')}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
