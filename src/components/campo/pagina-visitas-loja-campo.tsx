'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarVisitasLoja, resumoDeVisitasLoja, ROTULO_ESTADO_VISITA, type VisitaLojaEcra } from '@/modulos/campo/visitas-loja-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Resumo das visitas à loja (réplica de VisitaLoja): só leitura; concluídas por validar primeiro. Fechar e validar são do servidor. */
export function PaginaVisitasLojaCampo() {
  const carga = useCarregar(() => recursos.listar('visitas_loja', { por_pagina: 200 }), []) as Carga<{ itens: VisitaLojaEcra[]; total?: number }>;
  const registos = ordenarVisitasLoja(carga.dados?.itens ?? []);
  const r = resumoDeVisitasLoja(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Resumo das visitas" descricao="Fecho de cada visita à loja: relatório, índice de saúde, alertas e pontos." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem visitas" texto="O fecho das visitas às lojas aparece aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.total} visita(s) · {r.porValidar} por validar · {r.relatorioIncompleto} com relatório incompleto · {r.comRutura} com rutura</p>
          <ul className="grid gap-2">
            {registos.map((v) => (
              <li key={v.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{v.ponto ?? 'Sem loja'} · {ROTULO_ESTADO_VISITA[v.status ?? ''] ?? v.status ?? '—'}</p>
                <p className="text-muted-foreground text-xs">{v.acao_nome ?? 'Sem ação'} · {v.data ?? '—'} · saúde {v.indice_saude ?? 0} · {v.itens_em_rutura ?? 0} em rutura · {v.pontos_ganhos ?? 0} pontos</p>
                {v.relatorio_completo === false && v.relatorio_incompleto_motivo && <p className="text-muted-foreground mt-1 text-xs">Falta: {v.relatorio_incompleto_motivo}</p>}
                {v.alertas && <p className="text-muted-foreground mt-1 text-xs">{v.alertas}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
