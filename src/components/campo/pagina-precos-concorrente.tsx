'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { agruparPrecosPorLoja, resumoDePrecos, type PrecoConcorrenteEcra } from '@/modulos/campo/precos-concorrente-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Preços da concorrência por loja (réplica do app Campo): só leitura; o histórico e o autor ficam no servidor. */
export function PaginaPrecosConcorrente() {
  const carga = useCarregar(() => recursos.listar('precos_concorrente_loja', { por_pagina: 200 }), []) as Carga<{ itens: PrecoConcorrenteEcra[]; total?: number }>;
  const registos = carga.dados?.itens ?? [];
  const grupos = agruparPrecosPorLoja(registos);
  const r = resumoDePrecos(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Preços da concorrência" descricao="Último preço visto de cada produto concorrente, por loja." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !grupos.length && <EstadoVazio titulo="Sem preços" texto="Os preços registados nas visitas aparecem aqui." acao={null} />}
      {grupos.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">{r.precos} preço(s) · {r.lojas} loja(s) · {r.semNaLoja} produto(s) que a loja não tem</h2>
          <ul className="grid gap-2">
            {grupos.map((g) => (
              <li key={g.chave} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{g.titulo}</p>
                <ul className="text-muted-foreground text-xs">
                  {g.itens.map((i) => (
                    <li key={i.id}>{[i.marca, i.produto_concorrente_nome].filter(Boolean).join(' ') || 'Produto'} · {i.nao_tem_na_loja ? 'a loja não tem' : `${Number(i.preco ?? 0)} Kz`}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
