'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { useCarregar } from '@/hooks/use-carregar';
import { campo } from '@/lib/api';
import type { DiaAnteriorSupervisor } from '@/modulos/campo/presenca-supervisor';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type MeuDia = {
  data: string; sem_rota: boolean; pendencias: string[]; trocas_total: number; contagens_total: number;
  rota: { loja: string; visitada: boolean; trocas: number; contagens: number; faturas_revisao: number; em_curso: boolean }[];
  atividades: { total: number; concluidas: number; pendentes: { id: string; titulo: string }[] };
};
type Api = { meuDiaSupervisor: (q?: Record<string, string>) => Promise<MeuDia & { dias: DiaAnteriorSupervisor[] }> };

/** O meu dia da supervisão (réplica de MeuDiaSupervisor do Base44): só leitura; pendências, rota de hoje e dias anteriores. */
export function PaginaMeuDiaSupervisor() {
  const chamar = campo as unknown as Api; // tipo-unknown: o cliente da API é JavaScript
  const hoje = useCarregar(() => chamar.meuDiaSupervisor(), []) as Carga<MeuDia>;
  const antes = useCarregar(() => chamar.meuDiaSupervisor({ anteriores: '1' }), []) as Carga<{ dias: DiaAnteriorSupervisor[] }>;
  const d = hoje.dados;
  return (
    <div>
      <CabecalhoPagina titulo="O meu dia" descricao="Pendências, rota de hoje e os últimos 30 dias da supervisão." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {hoje.erro && <ErroCarga erro={hoje.erro} aoTentar={hoje.recarregar} />}
      {hoje.carregando && !d && <Carregando />}
      {d && (
        <>
          <section className="mb-4">
            <h2 className="mb-1 text-sm font-medium">{d.data} · {d.trocas_total} troca(s) · {d.contagens_total} contagem(ns)</h2>
            {d.pendencias.length ? <ul className="text-sm">{d.pendencias.map((p) => <li key={p}>• {p}</li>)}</ul> : <p className="text-muted-foreground text-sm">Nada pendente.</p>}
          </section>
          <section className="mb-4">
            <h2 className="mb-1 text-sm font-medium">Rota de hoje</h2>
            {d.sem_rota && <p className="text-muted-foreground text-sm">Sem lojas atribuídas.</p>}
            <ul className="grid gap-2">
              {d.rota.map((r) => (
                <li key={r.loja} className="bg-card rounded-xl border p-3 text-sm">
                  {r.loja}{r.em_curso ? ' · em curso' : ''} · {r.visitada ? 'visitada' : 'por visitar'}
                  <span className="text-muted-foreground block text-xs">{r.trocas} troca(s) · {r.contagens} contagem(ns) · {r.faturas_revisao} fatura(s) em revisão</span>
                </li>
              ))}
            </ul>
          </section>
          <section className="mb-4">
            <h2 className="mb-1 text-sm font-medium">Atividades do roteiro: {d.atividades.concluidas}/{d.atividades.total}</h2>
            <ul className="text-sm">{d.atividades.pendentes.map((a) => <li key={a.id}>• {a.titulo}</li>)}</ul>
          </section>
        </>
      )}
      <section>
        <h2 className="mb-1 text-sm font-medium">Dias anteriores</h2>
        {antes.dados && !antes.dados.dias.length && <p className="text-muted-foreground text-sm">Sem atividade nos últimos 30 dias.</p>}
        <ul className="grid gap-2">
          {(antes.dados?.dias ?? []).map((x) => (
            <li key={x.data} className="bg-card rounded-xl border p-3 text-sm">
              {x.data} · {x.entrada || '—'}–{x.saida || '—'} · atividades {x.atividades_concluidas}/{x.atividades_total}
              <span className="text-muted-foreground block text-xs">Visitadas: {x.lojas_visitadas.join(', ') || '—'} · Falhadas: {x.lojas_falhadas.join(', ') || '—'}</span>
              {x.pendencias.length > 0 && <span className="text-muted-foreground block text-xs">Pendências: {x.pendencias.join('; ')}</span>}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
