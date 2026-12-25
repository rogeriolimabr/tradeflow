'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarVencimentos, resumoDeVencimentos, ROTULO_VENCIMENTO, type VencimentoEcra } from '@/modulos/campo/vencimentos-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Vencimentos (réplica do app Campo): só leitura; dias e estado vêm calculados do servidor e só a gestão marca «resolvido». */
export function PaginaVencimentos() {
  const carga = useCarregar(() => recursos.listar('vencimentos', { por_pagina: 200 }), []) as Carga<{ itens: VencimentoEcra[]; total?: number }>;
  const registos = ordenarVencimentos(carga.dados?.itens ?? []);
  const r = resumoDeVencimentos(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Vencimentos" descricao="Produtos vencidos ou perto de vencer, os mais urgentes primeiro." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem vencimentos" texto="Os produtos com validade registados aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">{r.vencidos} vencido(s) · {r.emAlerta} em alerta · {r.unidadesEmRisco} unidade(s) em risco</h2>
          <ul className="grid gap-2">
            {registos.map((v) => (
              <li key={v.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{v.produto_nome || 'Produto do catálogo'}{v.lote ? ` · lote ${v.lote}` : ''}</p>
                <p className="text-muted-foreground text-xs">{ROTULO_VENCIMENTO[String(v.status)] ?? v.status} · validade {v.data_validade ?? 'n/d'}{v.dias_para_vencer != null ? ` (${v.dias_para_vencer} dia(s))` : ''} · {Number(v.quantidade ?? 0)} unidade(s)</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
