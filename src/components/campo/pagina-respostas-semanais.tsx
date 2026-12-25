'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarRespostasSemanais, resumoDeRespostasSemanais, type RespostaSemanalEcra } from '@/modulos/campo/respostas-semanais-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Respostas da pesquisa semanal (réplica do app Campo): só leitura; o servidor corrige e calcula aproveitamento e pontos. */
export function PaginaRespostasSemanais() {
  const carga = useCarregar(() => recursos.listar('respostas_pesquisa_semanal', { por_pagina: 100 }), []) as Carga<{ itens: RespostaSemanalEcra[]; total?: number }>;
  const respostas = ordenarRespostasSemanais(carga.dados?.itens ?? []);
  const r = resumoDeRespostasSemanais(respostas);

  return (
    <div>
      <CabecalhoPagina titulo="Pesquisa semanal" descricao="Respostas por semana, com o aproveitamento de cada pessoa." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !respostas.length && <EstadoVazio titulo="Sem respostas" texto="As respostas enviadas aparecem aqui." acao={null} />}
      {respostas.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">{r.total} resposta(s) · média {r.mediaAproveitamento}% · {r.pontos} ponto(s)</h2>
          <ul className="grid gap-2">
            {respostas.map((x) => (
              <li key={x.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{x.colaborador_nome ?? '—'}{x.funcao_alvo ? ` · ${x.funcao_alvo}` : ''}</p>
                <p className="text-muted-foreground text-xs">{x.semana ?? '—'} · {x.aproveitamento ?? 0}% · {x.pontos_ganhos ?? 0} ponto(s)</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
