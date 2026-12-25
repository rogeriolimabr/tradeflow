'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { materialAtivo, ordenarMateriais, resumoDeMateriais, type MaterialCatalogoEcra } from '@/modulos/campo/catalogo-materiais-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
/** Catálogo de materiais: só leitura. */
export function PaginaCatalogoMateriaisVisibilidade() {
  const carga = useCarregar(() => recursos.listar('vis_materiais', { por_pagina: 200 }), []) as Carga<{ itens: MaterialCatalogoEcra[]; total?: number }>;
  const registos = ordenarMateriais(carga.dados?.itens ?? []);
  const r = resumoDeMateriais(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Catálogo de materiais" descricao="Materiais de merchandising que a empresa pode aplicar nas lojas; só a gestão grava." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem materiais" texto="Os materiais do catálogo aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.ativos} ativo(s) · {r.inativos} inativo(s)</p>
          <ul className="grid gap-2">
            {registos.map((p) => (
              <li key={p.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{p.nome || 'Material sem nome'}{materialAtivo(p) ? '' : ' · inativo'}</p>
                <p className="text-muted-foreground text-xs">{p.codigo || 'Sem código'} · {p.categoria || 'Sem categoria'} · stock mínimo {p.stock_minimo ?? 0} {p.unidade || 'un.'} · {p.custo_unitario_kz ?? 0} Kz</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
