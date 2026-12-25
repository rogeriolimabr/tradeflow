'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarAtribuicoes, resumoDeAtribuicoes, type AtribuicaoEcra } from '@/modulos/campo/atribuicoes-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
/** Atribuições a confirmar: só leitura (a decisão faz-se no recurso, só a equipa). */
export function PaginaAtribuicoesCampo() {
  const carga = useCarregar(() => recursos.listar('atribuicoes_confirmar', { por_pagina: 200 }), []) as Carga<{ itens: AtribuicaoEcra[]; total?: number }>;
  const registos = ordenarAtribuicoes(carga.dados?.itens ?? []);
  const r = resumoDeAtribuicoes(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Atribuições a confirmar" descricao="Lojas escolhidas fora do histórico da pessoa: por confirmar primeiro." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem atribuições" texto="As lojas fora do histórico aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.porConfirmar} por confirmar · {r.lojasNaoListadas} loja(s) não listada(s) · {r.confirmadas} confirmada(s) · {r.corrigidas} corrigida(s)</p>
          <ul className="grid gap-2">
            {registos.map((a) => (
              <li key={a.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{a.loja_nome || 'Loja sem nome'}{a.loja_nao_listada ? ' · não cadastrada' : ''}</p>
                <p className="text-muted-foreground text-xs">{a.modulo ?? 'sem módulo'} · {a.status ?? 'PENDENTE'}{a.acao_tomada ? ` · ${a.acao_tomada}` : ''}{a.data ? ` · ${a.data}` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
