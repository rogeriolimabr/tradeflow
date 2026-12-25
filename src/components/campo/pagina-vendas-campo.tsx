'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { nomeDoProduto, ordenarVendas, resumoDeVendas, ROTULO_ESTADO_VENDA, type VendaEcra } from '@/modulos/campo/vendas-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Vendas diárias da loja (réplica de VendaCampo): só leitura; por rever primeiro. O total e a ação vêm do servidor. */
export function PaginaVendasCampo() {
  const carga = useCarregar(() => recursos.listar('vendas', { por_pagina: 200 }), []) as Carga<{ itens: VendaEcra[]; total?: number }>;
  const registos = ordenarVendas(carga.dados?.itens ?? []);
  const r = resumoDeVendas(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Vendas diárias" descricao="Quantidade vendida por produto, loja e dia, declarada pela equipa de campo." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem vendas" texto="As vendas declaradas pela equipa aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.total}{(carga.dados?.total ?? 0) > r.total ? ` de ${carga.dados?.total}` : ''} venda(s) · {r.porRever} por rever · {r.foraCatalogo} fora do catálogo · {r.valorKz} Kz</p>
          <ul className="grid gap-2">
            {registos.map((v) => (
              <li key={v.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{nomeDoProduto(v)} · {ROTULO_ESTADO_VENDA[v.estado_validacao ?? ''] ?? v.estado_validacao ?? '—'}</p>
                <p className="text-muted-foreground text-xs">{v._ref?.loja_id?.titulo ? `${v._ref.loja_id.titulo} · ` : ''}{v.data ?? '—'} · {v.quantidade ?? 0} un · {v.valor_total_kz ?? 0} Kz{v.produto_id ? '' : ' · fora do catálogo'}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
