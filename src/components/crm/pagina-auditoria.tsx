'use client';

import { Badge } from '@/components/ui/badge';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { contarOperacoes, ordenarAuditoria, ordenarOperacoes, rotuloEntidade, type OperacaoControloEcra, type RegistoAuditoriaEcra } from '@/modulos/crm/auditoria-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type Lista<T> = { itens: T[]; total?: number };
type Operacao = OperacaoControloEcra & { motivo_manual?: string | null };

const ESTADOS: Record<string, string> = { MANUAL: 'Revisão manual', PENDENTE: 'Pendente', CONFIRMADA: 'Confirmada' };

/**
 * Registo de auditoria (réplica de LogAuditoria/OperacaoControlo, só leitura): quem alterou influenciadores, campanhas, publicações
 * e despesas, e as operações de controlo por rever primeiro. O servidor só devolve o que a pessoa pode ler.
 */
export function PaginaAuditoria() {
  const regs = useCarregar(() => recursos.listar('crm_log_auditoria', { por_pagina: 100 }), []) as Carga<Lista<RegistoAuditoriaEcra>>;
  const ops = useCarregar(() => recursos.listar('crm_operacoes_controlo', { por_pagina: 100 }), []) as Carga<Lista<Operacao>>;
  const erro = regs.erro ?? ops.erro;
  const pronto = regs.dados && ops.dados;
  const registos = pronto ? ordenarAuditoria(regs.dados!.itens) : [];
  const operacoes = pronto ? ordenarOperacoes(ops.dados!.itens) : [];
  const c = pronto ? contarOperacoes(ops.dados!.itens) : { manuais: 0, pendentes: 0, confirmadas: 0 };
  const recarregar = () => { regs.recarregar(); ops.recarregar(); };

  return (
    <div>
      <CabecalhoPagina titulo="Registo de auditoria" descricao="Quem alterou influenciadores, campanhas, publicações e despesas, e quando." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      <AvisoListaParcial total={regs.dados?.total} carregados={regs.dados?.itens?.length} />
      <AvisoListaParcial total={ops.dados?.total} carregados={ops.dados?.itens?.length} />
      {erro && <ErroCarga erro={erro} aoTentar={recarregar} />}
      {!pronto && !erro && <Carregando />}
      {pronto && !registos.length && !operacoes.length && <EstadoVazio titulo="Sem registos" texto="Quando alguém editar marketing ou despesas, a alteração aparece aqui." acao={null} />}
      {pronto && (registos.length > 0 || operacoes.length > 0) && (
        <div className="grid max-w-3xl gap-4">
          <p className="text-sm tabular-nums">{c.manuais} por rever à mão · {c.pendentes} pendente(s) · {c.confirmadas} confirmada(s)</p>
          {operacoes.length > 0 && (
            <section className="grid gap-2">
              <h2 className="font-medium">Operações de controlo</h2>
              <ul className="grid gap-2">
                {operacoes.map((o) => (
                  <li key={o.id} className="bg-card flex items-center justify-between gap-3 rounded-xl border p-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{rotuloEntidade(o.entidade)}</p>
                      {o.motivo_manual && <p className="text-muted-foreground truncate text-xs">{o.motivo_manual}</p>}
                    </div>
                    <Badge variant={o.estado === 'MANUAL' ? 'destructive' : 'outline'} className="shrink-0">{ESTADOS[String(o.estado ?? '')] ?? String(o.estado ?? '—')}</Badge>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {registos.length > 0 && (
            <section className="grid gap-2">
              <h2 className="font-medium">Alterações</h2>
              <ul className="grid gap-2">
                {registos.map((r) => (
                  <li key={r.id} className="bg-card rounded-xl border p-3">
                    <p className="truncate font-medium">{rotuloEntidade(r.entidade)}{r.tipo ? ` · ${r.tipo}` : ''}</p>
                    {r.resumo && <p className="text-sm">{r.resumo}</p>}
                    <p className="text-muted-foreground truncate text-xs tabular-nums">{[r.utilizador_nome, r.data_hora].filter(Boolean).join(' · ') || '—'}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
