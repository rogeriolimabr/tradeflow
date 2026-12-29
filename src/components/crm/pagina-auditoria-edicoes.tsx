'use client';

import { Badge } from '@/components/ui/badge';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarOperacoes, ordenarRegistos, resumoDaAuditoria, type OperacaoControloEcra, type RegistoAuditoriaEcra } from '@/modulos/crm/auditoria-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type Lista<T> = { itens: T[]; total?: number };

/** Auditoria de edições (réplica de LogAuditoria/OperacaoControlo): só leitura; o snapshot nunca se mostra. */
export function PaginaAuditoriaEdicoes() {
  const regs = useCarregar(() => recursos.listar('crm_log_auditoria', { por_pagina: 100 }), []) as Carga<Lista<RegistoAuditoriaEcra>>;
  const ops = useCarregar(() => recursos.listar('crm_operacoes_controlo', { por_pagina: 100 }), []) as Carga<Lista<OperacaoControloEcra>>;
  const erro = regs.erro ?? ops.erro;
  const pronto = regs.dados && ops.dados;
  const registos = pronto ? ordenarRegistos(regs.dados!.itens) : [];
  const operacoes = pronto ? ordenarOperacoes(ops.dados!.itens) : [];
  const r = resumoDaAuditoria(registos, operacoes);
  const aAtencao = operacoes.filter((o) => o.estado !== 'CONFIRMADA');

  return (
    <div>
      <CabecalhoPagina titulo="Auditoria de edições" descricao="Quem alterou influencers, campanhas, publicações e despesas, e edições por rever." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      <AvisoListaParcial total={regs.dados?.total} carregados={regs.dados?.itens?.length} />
      <AvisoListaParcial total={ops.dados?.total} carregados={ops.dados?.itens?.length} />
      {erro && <ErroCarga erro={erro} aoTentar={() => { regs.recarregar(); ops.recarregar(); }} />}
      {!pronto && !erro && <Carregando />}
      {pronto && !registos.length && !aAtencao.length && <EstadoVazio titulo="Sem edições auditadas" texto="Cada edição de marketing ou despesas deixa aqui o seu registo." acao={null} />}
      {pronto && (registos.length > 0 || aAtencao.length > 0) && (
        <>
          <p className="mb-3 text-sm tabular-nums">
            {r.registos} registo(s) · {r.manuais} para revisão manual · {r.pendentes} pendente(s) · {r.confirmadas} confirmada(s)
            {r.porEntidade.length > 0 && ` · ${r.porEntidade.map((e) => `${e.entidade} ${e.total}`).join(', ')}`}
          </p>
          {aAtencao.length > 0 && (
            <section className="mb-4" aria-label="Edições por rever">
              <h2 className="mb-2 text-sm font-medium">Por rever</h2>
              <ul className="grid gap-2">
                {aAtencao.map((o) => (
                  <li key={o.id} className="bg-card flex items-center justify-between gap-3 rounded-xl border p-3 text-sm">
                    <span className="min-w-0 truncate">{o.entidade ?? '—'}{o.motivo_manual ? ` · ${o.motivo_manual}` : ''}</span>
                    <Badge variant="outline" className="">{o.estado === 'MANUAL' ? 'Revisão manual' : 'Pendente'}</Badge>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <ul className="grid gap-2">
            {registos.map((g) => (
              <li key={g.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{g.tipo ?? 'Edição'} · {g.entidade ?? '—'}</p>
                {g.resumo && <p className="text-muted-foreground mt-1 text-xs">{g.resumo}</p>}
                <p className="text-muted-foreground mt-1 text-xs">{g.utilizador_nome ?? 'Sistema'}{g.data_hora ? ` · ${g.data_hora.slice(0, 16).replace('T', ' ')}` : ''}</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
