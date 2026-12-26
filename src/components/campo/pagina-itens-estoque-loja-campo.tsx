'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarItensEstoque, resumoDeItensEstoque, type ItemEstoqueEcra } from '@/modulos/campo/estoque-loja-itens-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Itens de stock da visita (réplica de EstoqueLojaItem): só leitura; em rutura primeiro. Stock, rutura e cobertura vêm do servidor. */
export function PaginaItensEstoqueLojaCampo() {
  const carga = useCarregar(() => recursos.listar('estoque_loja_itens', { por_pagina: 200 }), []) as Carga<{ itens: ItemEstoqueEcra[]; total?: number }>;
  const registos = ordenarItensEstoque(carga.dados?.itens ?? []);
  const r = resumoDeItensEstoque(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Itens de stock da visita" descricao="Stock, rutura e cobertura de cada produto contado na visita à loja." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem itens" texto="Os produtos contados nas visitas às lojas aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.total} item(ns) · {r.emRutura} em rutura · {r.acimaDoPvp} acima do PVP de referência</p>
          <ul className="grid gap-2">
            {registos.map((i) => (
              <li key={i.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{i.produto_nome ?? 'Sem produto'} · {i.rutura ? 'em rutura' : `${i.stock_unidades ?? 0} un`}</p>
                <p className="text-muted-foreground text-xs">{i.ponto ?? 'Sem loja'} · {i.data ?? '—'} · cobertura {i.dias_cobertura ?? '—'} dia(s){i.validade ? ` · validade ${i.validade}` : ''} · PVP {i.pvp_praticado ?? 0} Kz</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
