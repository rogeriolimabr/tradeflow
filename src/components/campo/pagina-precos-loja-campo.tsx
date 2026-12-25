'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { diferencaDePreco, ordenarPrecosLoja, resumoDePrecosLoja, ROTULO_ORIGEM_PRECO, type PrecoLojaEcra } from '@/modulos/campo/precos-loja-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Preços por loja e produto (réplica de PrecoLojaCampo): só leitura; estimados e mais caros que o concorrente à frente (quem atualizou e quando são do servidor). */
export function PaginaPrecosLojaCampo() {
  const carga = useCarregar(() => recursos.listar('precos_loja_campo', { por_pagina: 200 }), []) as Carga<{ itens: PrecoLojaEcra[]; total?: number }>;
  const registos = ordenarPrecosLoja(carga.dados?.itens ?? []);
  const r = resumoDePrecosLoja(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Preços por loja" descricao="O nosso preço e o do concorrente por loja e produto, em Kz." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem preços" texto="Os preços registados por loja aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.total} preço(s) · {r.estimados} estimado(s) · {r.maisCaros} mais caro(s) que o concorrente · {r.maisBaratos} mais barato(s)</p>
          <ul className="grid gap-2">
            {registos.map((p) => {
              const d = diferencaDePreco(p);
              return (
                <li key={p.id} className="bg-card rounded-xl border p-3">
                  <p className="text-sm font-medium">{p.produto_nome || 'Produto sem nome'} · {p.loja ?? '—'} · {ROTULO_ORIGEM_PRECO[p.origem ?? ''] ?? p.origem ?? '—'}</p>
                  <p className="text-muted-foreground text-xs">Nosso {p.preco_nosso ?? 0} Kz · concorrente {p.preco_concorrente ?? 0} Kz{p.marca_concorrente ? ` (${p.marca_concorrente})` : ''}{d !== null ? ` · diferença ${d > 0 ? '+' : ''}${d} Kz` : ''}</p>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
