'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { contagensAConfirmar, resumoDeStock, ROTULO_MOTIVO_CONFIRMAR, stockPorAcao, type ContagemEcra } from '@/modulos/campo/stock-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Stock contado nas lojas das ações (só leitura): última contagem por produto; as «a confirmar» ficam fora dos totais. */
export function PaginaStockCampo() {
  const lista = useCarregar(() => recursos.listar('contagens_stock_campo', { por_pagina: 200 }), []) as Carga<{ itens: ContagemEcra[]; total?: number }>;
  const contagens = lista.dados?.itens ?? [];
  const resumo = resumoDeStock(contagens);
  const acoes = stockPorAcao(contagens);
  const pendentes = contagensAConfirmar(contagens, 15);

  return (
    <div>
      <CabecalhoPagina titulo="Stock do campo" descricao="Contagens das promotoras por loja e produto." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {lista.erro && <ErroCarga erro={lista.erro} aoTentar={lista.recarregar} />}
      <AvisoListaParcial total={lista.dados?.total} carregados={lista.dados?.itens?.length} />
      {lista.carregando && !lista.dados && <Carregando />}
      {lista.dados && !contagens.length && <EstadoVazio titulo="Sem contagens" texto="As contagens de stock visíveis para si aparecem aqui." acao={null} />}
      {contagens.length > 0 && (
        <>
          <p className="text-muted-foreground mb-3 text-sm">
            {resumo.unidades} unidade(s) em {resumo.lojas} loja(s){resumo.aConfirmar > 0 ? ` · ${resumo.aConfirmar} a confirmar` : ''}
          </p>
          {pendentes.length > 0 && (
            <section className="mb-4">
              <h2 className="mb-2 text-sm font-medium">A confirmar ({pendentes.length})</h2>
              <ul className="grid gap-2">
                {pendentes.map((p) => (
                  <li key={p.id} className="bg-card rounded-xl border p-3">
                    <p className="text-sm font-medium">{p.produto} · {p.quantidade}</p>
                    <p className="text-muted-foreground text-xs">
                      {p.loja_nome} · {p.data} {p.hora ?? ''} · {ROTULO_MOTIVO_CONFIRMAR[p.a_confirmar_motivo ?? ''] ?? 'A confirmar'}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {acoes.map((a) => (
            <section key={a.acao_id} className="mb-4">
              <h2 className="mb-2 text-sm font-medium">{a.acao} · {a.totalUnidades} un.</h2>
              <ul className="grid gap-2">
                {a.lojas.map((l) => (
                  <li key={l.loja} className="bg-card rounded-xl border p-3">
                    <p className="text-sm font-medium">{l.loja} · {l.totalUnidades} un.{l.aConfirmar > 0 ? ` (+${l.aConfirmar} a confirmar)` : ''}</p>
                    <p className="text-muted-foreground text-xs">{l.produtos.map((p) => `${p.produto}: ${p.quantidade}${p.aConfirmar ? '*' : ''}`).join(' · ')}</p>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
