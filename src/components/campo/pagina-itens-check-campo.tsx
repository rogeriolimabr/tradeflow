'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarItensCheck, resumoDeItensCheck, type ItemCheckEcra } from '@/modulos/campo/itens-check-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
/** Itens do check: só leitura (a edição faz-se no recurso, só a equipa). */
export function PaginaItensCheckCampo() {
  const carga = useCarregar(() => recursos.listar('check_itens', { por_pagina: 200 }), []) as Carga<{ itens: ItemCheckEcra[]; total?: number }>;
  const registos = ordenarItensCheck(carga.dados?.itens ?? []);
  const r = resumoDeItensCheck(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Itens do check" descricao="Produtos vistos nas lojas: problemas de stock primeiro." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem itens" texto="Os itens dos checks aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.rupturas} em ruptura · {r.baixos} baixo(s) · {r.vencidos} vencido(s) · {r.proximosVencimento} a vencer</p>
          <ul className="grid gap-2">
            {registos.map((a) => (
              <li key={a.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{a.produto || 'Produto sem nome'}</p>
                <p className="text-muted-foreground text-xs">{a.status ?? 'sem estado'} · stock {a.estoque_qtd ?? 0} · frente {a.frente ?? 0}{a.preco != null ? ` · ${a.preco} Kz` : ''}{a.validade ? ` · validade ${a.validade}` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
