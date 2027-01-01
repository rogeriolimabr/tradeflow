'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useSessao } from '@/components/app/sessao';
import { pode } from '@/nucleo/permissoes';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarPesquisasSemanais, podeSemear, resumoDePesquisasSemanais, textoPeriodoPesquisa, type PesquisaSemanalEcra } from '@/modulos/campo/pesquisas-semanais-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
/** Pesquisas semanais (réplica de PesquisaSemanalCampo): só leitura; ativas primeiro, a semana mais recente à frente. */
export function PaginaPesquisasSemanaisCampo() {
  const carga = useCarregar(() => recursos.listar('pesquisas_semanais_campo', { por_pagina: 200 }), []) as Carga<{ itens: PesquisaSemanalEcra[]; total?: number }>;
  const perguntas = useCarregar(() => recursos.listar('perguntas_pesquisa_semanal', { por_pagina: 200 }), []) as Carga<{ itens: { pesquisa_id?: string | null }[]; total?: number }>;
  const { usuario } = useSessao();
  const [aSemear, setASemear] = useState<string | null>(null);
  const podeEditar = pode(usuario, 'editar', 'pesquisas_semanais_campo');
  const idsComPerguntas = new Set((perguntas.dados?.itens ?? []).map((q) => String(q.pesquisa_id ?? '')));
  async function semear(id: string) {
    setASemear(id);
    try {
      await recursos.acao('pesquisas_semanais_campo', id, 'semear');
      toast.success('Perguntas semeadas do banco.');
      perguntas.recarregar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não foi possível semear as perguntas.');
    } finally {
      setASemear(null);
    }
  }
  const registos = ordenarPesquisasSemanais(carga.dados?.itens ?? []);
  const r = resumoDePesquisasSemanais(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Pesquisas semanais" descricao="Uma pesquisa por semana para a equipa de campo; só a gestão grava." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      <AvisoListaParcial total={perguntas.dados?.total} carregados={perguntas.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem pesquisas" texto="As pesquisas semanais aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.ativas} ativa(s) · {r.inativas} inativa(s)</p>
          <ul className="grid gap-2">
            {registos.map((p) => (
              <li key={p.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{p.titulo || 'Pesquisa sem título'}{p.ativo === false || p.ativo === 0 ? ' · inativa' : ''}</p>
                <p className="text-muted-foreground text-xs">{p.semana || 'Sem semana'} · {textoPeriodoPesquisa(p.data_inicio, p.data_fim)} · {p.pontos_por_acerto ?? 0} pontos por resposta</p>
                {podeEditar && podeSemear(p, idsComPerguntas) && (
                  <Button size="sm" variant="outline" className="mt-2" disabled={aSemear === p.id || perguntas.carregando} onClick={() => semear(p.id)}>{aSemear === p.id ? 'A semear…' : 'Semear perguntas do banco'}</Button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
