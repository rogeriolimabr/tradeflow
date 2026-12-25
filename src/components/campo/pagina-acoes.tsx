'use client';

import { Badge } from '@/components/ui/badge';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { acaoAtrasada, COR_ESTADO_ACAO, diasParaFim, execucaoLimitada, gruposDeAcoes, resumoDeAcoes, type AcaoEcra } from '@/modulos/campo/acoes-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

const kz = (n: number) => `${n.toLocaleString('pt-PT')} Kz`;

/** Ações do campo (réplica de Acao): só leitura; o servidor decide o que cada pessoa vê e calcula orçamento, custo e ROI. */
export function PaginaAcoes() {
  const lista = useCarregar(() => recursos.listar('acoes_campo', { por_pagina: 200 }), []) as Carga<{ itens: AcaoEcra[]; total?: number }>;
  const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'Africa/Luanda' });
  const acoes = lista.dados?.itens ?? [];
  const grupos = gruposDeAcoes(acoes);
  const resumo = resumoDeAcoes(acoes, hoje);

  return (
    <div>
      <CabecalhoPagina titulo="Ações do campo" descricao="Campanhas com período, execução e custo." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {lista.erro && <ErroCarga erro={lista.erro} aoTentar={lista.recarregar} />}
      <AvisoListaParcial total={lista.dados?.total} carregados={lista.dados?.itens?.length} />
      {lista.carregando && !lista.dados && <Carregando />}
      {lista.dados && !acoes.length && <EstadoVazio titulo="Sem ações" texto="As ações visíveis para si aparecem aqui." acao={null} />}
      {acoes.length > 0 && (
        <p className="text-muted-foreground mb-3 text-sm">
          {resumo.ativas} ativa(s){resumo.atrasadas > 0 ? ` · ${resumo.atrasadas} fora do prazo` : ''} · custo {kz(resumo.custo)} de {kz(resumo.orcamento)}
        </p>
      )}
      {grupos.map((g) => (
        <section key={g.estado} className="mb-4">
          <h2 className="mb-2 text-sm font-medium">{g.titulo} ({g.acoes.length})</h2>
          <ul className="grid gap-2">
            {g.acoes.map((a) => {
              const falta = diasParaFim(a, hoje);
              const pct = execucaoLimitada(a);
              return (
                <li key={a.id} className="bg-card rounded-xl border p-3">
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-medium">{a.nome}</p>
                    <Badge variant={COR_ESTADO_ACAO[a.status] ?? 'cinza'} className="">{a.tipo ?? a.status}</Badge>
                  </div>
                  <p className="text-muted-foreground text-xs">
                    {a.data_inicio ?? '—'} → {a.data_fim ?? '—'}
                    {a.status === 'ativa' && falta !== null ? (acaoAtrasada(a, hoje) ? ` · passou há ${-falta} dia(s)` : ` · faltam ${falta} dia(s)`) : ''}
                  </p>
                  <div className="bg-muted mt-2 h-1.5 overflow-hidden rounded-full" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Execução">
                    <div className="bg-primary h-full" style={{ width: `${pct}%` }} />
                  </div>
                  <p className="text-muted-foreground mt-1 text-xs">
                    Execução {pct}%{typeof a.roi === 'number' ? ` · ROI ${Math.round(a.roi)}%` : ''}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
