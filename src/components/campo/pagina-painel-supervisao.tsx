'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { useCarregar } from '@/hooks/use-carregar';
import { campo } from '@/lib/api';
import type { LinhaPainelSupervisao } from '@/modulos/campo/presenca-supervisor';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type Api = { meuDiaSupervisor: (q?: Record<string, string>) => Promise<{ data: string; supervisores: LinhaPainelSupervisao[] }> };

/** Painel da gestão (réplica de painel de presencaSupervisorCampo do Base44): só leitura; quem ainda não fez check-in vem primeiro. */
export function PaginaPainelSupervisao() {
  const chamar = campo as unknown as Api; // tipo-unknown: o cliente da API é JavaScript
  const r = useCarregar(() => chamar.meuDiaSupervisor({ painel: '1' }), []) as Carga<{ data: string; supervisores: LinhaPainelSupervisao[] }>;
  return (
    <div>
      <CabecalhoPagina titulo="Painel da supervisão" descricao="Supervisores e coordenadores ativos: estado de hoje." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {r.erro && <ErroCarga erro={r.erro} aoTentar={r.recarregar} />}
      {r.carregando && !r.dados && <Carregando />}
      {r.dados && !r.dados.supervisores.length && <p className="text-muted-foreground text-sm">Sem supervisores ativos.</p>}
      <ul className="grid gap-2">
        {(r.dados?.supervisores ?? []).map((s) => (
          <li key={s.colaborador_id} className="bg-card rounded-xl border p-3 text-sm">
            {s.nome} · {s.funcao} · {s.checkin_hora ? `${s.checkin_hora}–${s.checkout_hora || 'em curso'}` : 'sem check-in'} · lojas {s.lojas_visitadas}/{s.lojas_total}
            <span className="text-muted-foreground block text-xs">Entrada: {s.checkin_loja || '—'} · Saída: {s.checkout_loja || '—'}</span>
            {s.pendencias.length > 0 && <span className="text-muted-foreground block text-xs">Pendências: {s.pendencias.join('; ')}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
