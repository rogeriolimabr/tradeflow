'use client';

import { useState } from 'react';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { filtrarProdutosConcorrentes, ordenarProdutosConcorrentes, resumoDeProdutosConcorrentes, type ProdutoConcorrenteEcra } from '@/modulos/campo/produtos-concorrentes-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Produtos da concorrência (réplica de ProdutoConcorrente): só leitura, com pesquisa; por marca e nome. */
export function PaginaProdutosConcorrentesCampo() {
  const [termo, setTermo] = useState('');
  const carga = useCarregar(() => recursos.listar('produtos_concorrentes', { por_pagina: 200 }), []) as Carga<{ itens: ProdutoConcorrenteEcra[]; total?: number }>;
  const todos = carga.dados?.itens ?? [];
  const registos = ordenarProdutosConcorrentes(filtrarProdutosConcorrentes(todos, termo));
  const r = resumoDeProdutosConcorrentes(todos);

  return (
    <div>
      <CabecalhoPagina titulo="Produtos da concorrência" descricao="Produtos concorrentes cujo preço se acompanha nas lojas." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !todos.length && <EstadoVazio titulo="Sem produtos" texto="Os produtos da concorrência cadastrados aparecem aqui." acao={null} />}
      {todos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.total} produto(s) · {r.marcas} marca(s) · {r.semEan} sem EAN</p>
          <input type="search" value={termo} onChange={(e) => setTermo(e.target.value)} placeholder="Procurar por nome, marca, categoria ou EAN" aria-label="Procurar produto" className="bg-card rounded-xl border p-2 text-sm" />
          {!registos.length && <p className="text-muted-foreground text-sm">Nenhum produto corresponde à pesquisa.</p>}
          <ul className="grid gap-2">
            {registos.map((p) => (
              <li key={p.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{p.nome || 'Produto sem nome'}{p.marca ? ` · ${p.marca}` : ''}</p>
                <p className="text-muted-foreground text-xs">{[p.categoria, p.embalagem, p.peso_volume].filter(Boolean).join(' · ') || 'sem detalhes'}{p.ean ? ` · EAN ${p.ean}` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
