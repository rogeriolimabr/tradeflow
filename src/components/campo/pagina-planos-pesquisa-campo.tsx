'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarPlanosPesquisa, planoEmAtraso, resumoDePlanosPesquisa, ROTULO_ESTADO_PLANO, ROTULO_PRIORIDADE_PLANO, type PlanoPesquisaEcra } from '@/modulos/campo/planos-pesquisa-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Planos de ação da pesquisa (réplica de PlanoAcaoPesquisa): só leitura; por concluir primeiro, prioridade alta à frente. */
export function PaginaPlanosPesquisaCampo() {
  const carga = useCarregar(() => recursos.listar('planos_acao_pesquisa', { por_pagina: 200 }), []) as Carga<{ itens: PlanoPesquisaEcra[]; total?: number }>;
  const registos = ordenarPlanosPesquisa(carga.dados?.itens ?? []);
  const hoje = new Date().toISOString().slice(0, 10);
  const r = resumoDePlanosPesquisa(registos, hoje);

  return (
    <div>
      <CabecalhoPagina titulo="Planos de ação da pesquisa" descricao="Ações de melhoria nascidas das respostas da pesquisa semanal; só a gestão grava." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem planos" texto="Os planos de ação criados a partir da pesquisa aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.abertos} aberto(s) · {r.emCurso} em curso · {r.concluidos} concluído(s) · {r.emAtraso} em atraso</p>
          <ul className="grid gap-2">
            {registos.map((p) => (
              <li key={p.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{p.titulo || 'Plano sem título'} · {ROTULO_ESTADO_PLANO[p.status ?? ''] ?? 'Aberto'}{planoEmAtraso(p, hoje) ? ' · em atraso' : ''}</p>
                <p className="text-muted-foreground text-xs">Prioridade {ROTULO_PRIORIDADE_PLANO[p.prioridade ?? ''] ?? 'Média'} · {p.responsavel_nome || 'sem responsável'} · prazo {p.prazo ?? '—'}{p.semana ? ` · semana ${p.semana}` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
