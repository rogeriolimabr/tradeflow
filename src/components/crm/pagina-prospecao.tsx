'use client';

import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { recursos } from '@/lib/api';
import { concluidasSemResultado, resumirProspecao, visitasPorExecutarPorDia, type AprovacaoEcra, type ClassificacaoEcra, type TarefaEcra } from '@/modulos/crm/prospecao-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type Lista<T> = { itens: T[]; total?: number };

/**
 * Prospeção (réplica de TarefasProspeccao.jsx e AprovacoesProspeccao.jsx, só leitura): visitas por executar por dia, concluídas
 * sem resultado e aprovações por decidir. O servidor decide quem vê cada tarefa; a decisão das aprovações é feita na ficha.
 */
export function PaginaProspecao() {
  const tarefas = useCarregar(() => recursos.listar('crm_tarefas_prospeccao', { por_pagina: 200 }), []) as Carga<Lista<TarefaEcra>>;
  const aprovacoes = useCarregar(() => recursos.listar('crm_aprovacoes_prospeccao', { por_pagina: 200 }), []) as Carga<Lista<AprovacaoEcra>>;
  const classificacoes = useCarregar(() => recursos.listar('crm_classificacoes_visita', { por_pagina: 200 }), []) as Carga<Lista<ClassificacaoEcra>>;
  const erro = tarefas.erro ?? aprovacoes.erro ?? classificacoes.erro;
  const pronto = tarefas.dados && aprovacoes.dados && classificacoes.dados;
  const r = pronto ? resumirProspecao(tarefas.dados!.itens, aprovacoes.dados!.itens, classificacoes.dados!.itens) : null;
  const grupos = tarefas.dados ? visitasPorExecutarPorDia(tarefas.dados.itens) : [];
  const semResultado = tarefas.dados ? concluidasSemResultado(tarefas.dados.itens) : [];

  return (
    <div>
      <CabecalhoPagina titulo="Prospeção" descricao="Visitas a prospetos, resultados por registar e cadastros por aprovar." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      <AvisoListaParcial total={tarefas.dados?.total} carregados={tarefas.dados?.itens?.length} />
      <AvisoListaParcial total={aprovacoes.dados?.total} carregados={aprovacoes.dados?.itens?.length} />
      <AvisoListaParcial total={classificacoes.dados?.total} carregados={classificacoes.dados?.itens?.length} />
      {erro && <ErroCarga erro={erro} aoTentar={() => { tarefas.recarregar(); aprovacoes.recarregar(); classificacoes.recarregar(); }} />}
      {!pronto && !erro && <Carregando />}
      {r && !r.total && !r.aprovacoesPorDecidir && <EstadoVazio titulo="Sem prospeção" texto="As visitas a prospetos e os cadastros por aprovar aparecem aqui." acao={null} />}
      {r && (r.total > 0 || r.aprovacoesPorDecidir > 0) && (
        <>
          <p className="mb-3 text-sm tabular-nums">
            {r.porExecutar} por executar · {r.concluidas} concluída(s) · {r.semResultado} sem resultado · {r.naoLocalizadas} não localizada(s) · {r.aprovacoesPorDecidir} cadastro(s) por aprovar{r.scoreMedio != null ? ` · score médio ${r.scoreMedio}` : ''}
          </p>
          {r.aprovacoesPorDecidir > 0 && (
            <p className="mb-3 text-sm"><Link href="/r/crm_aprovacoes_prospeccao" className="underline-offset-2 hover:underline">Ver os {r.aprovacoesPorDecidir} cadastro(s) por decidir</Link></p>
          )}
          {grupos.map((g) => (
            <section key={g.data || 'sem-data'} className="mb-4">
              <h2 className="mb-2 text-sm font-medium">{g.data || 'Sem data'}</h2>
              <ul className="grid gap-2">
                {g.tarefas.map((t) => (
                  <li key={t.id} className="bg-card flex items-center justify-between gap-3 rounded-xl border p-3">
                    <div className="min-w-0">
                      <Link href={`/r/crm_tarefas_prospeccao/${t.id}`} className="block truncate font-medium underline-offset-2 hover:underline">{t.cliente_nome ?? '—'}</Link>
                      <p className="text-muted-foreground truncate text-xs">{[t.vendedor_nome, t.objetivo].filter(Boolean).join(' · ') || '—'}</p>
                    </div>
                    <Badge variant="outline" className="shrink-0">{t.status}</Badge>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {semResultado.length > 0 && (
            <section className="mb-4">
              <h2 className="mb-2 text-sm font-medium">Concluídas sem resultado</h2>
              <ul className="grid gap-2">
                {semResultado.map((t) => (
                  <li key={t.id} className="bg-card rounded-xl border p-3">
                    <Link href={`/r/crm_tarefas_prospeccao/${t.id}`} className="block truncate font-medium underline-offset-2 hover:underline">{t.cliente_nome ?? '—'}</Link>
                    <p className="text-muted-foreground truncate text-xs">{[t.data, t.vendedor_nome].filter(Boolean).join(' · ') || '—'}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
