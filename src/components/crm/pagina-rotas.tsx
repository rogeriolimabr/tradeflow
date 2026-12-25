'use client';

import { useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useSessao } from '@/components/app/sessao';
import { pode } from '@/nucleo/permissoes';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { recursos } from '@/lib/api';
import { dataLuanda } from '@/modulos/quero/painel-vendedor-ecra';
import { useConfirmar } from '@/components/app/confirmacao';
import { acaoDaRota, agruparRotas, confirmacaoDaAcaoRota, contarRotas, type RotaEcra } from '@/modulos/crm/rotas-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type Lista<T> = { itens: T[]; total?: number };

const ROTULO_ACAO = { iniciar: 'Iniciar', concluir: 'Concluir' } as const;
const ROTULO_ESTADO: Record<string, string> = { PLANEADA: 'Planeada', INICIADA: 'Iniciada', CONCLUIDA: 'Concluída' };

/**
 * Rotas (réplica de Rotas.jsx): rotas de visita e prospeção por grupo (em curso, hoje, próximas, anteriores) com os botões
 * Iniciar e Concluir (ações do recurso `crm_rotas`). O servidor limita as rotas ao que a pessoa vê e valida cada passo.
 */
export function PaginaRotas() {
  const { usuario } = useSessao();
  const confirmar = useConfirmar() as ((o: { titulo: string; texto: string; rotulo: string }) => Promise<boolean>) | null;
  const [aExecutar, setAExecutar] = useState<string | null>(null);
  const rotas = useCarregar(() => recursos.listar('crm_rotas', { por_pagina: 200 }), []) as Carga<Lista<RotaEcra>>;
  const podeEditar = pode(usuario, 'editar', 'crm_rotas');
  const podeCriar = pode(usuario, 'criar', 'crm_rotas');
  const lista = rotas.dados?.itens ?? [];
  const grupos = agruparRotas(lista, dataLuanda(new Date()));
  const c = contarRotas(lista);

  const executar = async (id: string, acao: 'iniciar' | 'concluir') => {
    const pedido = confirmacaoDaAcaoRota(acao);
    if (pedido && confirmar && !(await confirmar(pedido))) return;
    setAExecutar(id);
    try {
      await recursos.acao('crm_rotas', id, acao);
      toast.success(acao === 'iniciar' ? 'Rota iniciada.' : 'Rota concluída.');
      rotas.recarregar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não foi possível atualizar a rota.');
    } finally {
      setAExecutar(null);
    }
  };

  return (
    <div>
      <CabecalhoPagina titulo="Rotas" descricao="Rotas de visita e prospeção: inicie e conclua no dia." voltarPara={null} acoes={podeCriar ? <Link href="/r/crm_rotas/novo" className="text-sm underline-offset-2 hover:underline">Nova rota</Link> : null}>{null}</CabecalhoPagina>
      <AvisoListaParcial total={rotas.dados?.total} carregados={rotas.dados?.itens?.length} />
      {rotas.erro && <ErroCarga erro={rotas.erro} aoTentar={rotas.recarregar} />}
      {!rotas.dados && !rotas.erro && <Carregando />}
      {rotas.dados && !grupos.length && <EstadoVazio titulo="Sem rotas" texto="Quando houver rotas atribuídas a si, aparecem aqui." acao={null} />}
      {rotas.dados && grupos.length > 0 && (
        <div className="grid max-w-3xl gap-4">
          <p className="text-sm tabular-nums">{c.PLANEADA} planeada(s) · {c.INICIADA} em curso · {c.CONCLUIDA} concluída(s)</p>
          {grupos.map((g) => (
            <section key={g.chave} className="grid gap-2">
              <h2 className="text-base font-semibold">{g.rotulo}</h2>
              <ul className="grid gap-2">
                {g.rotas.map((r) => {
                  const acao = podeEditar ? acaoDaRota(r) : null;
                  return (
                    <li key={r.id} className="bg-card flex items-center justify-between gap-3 rounded-xl border p-3">
                      <div className="min-w-0">
                        <Link href={`/r/crm_rotas/${r.id}`} className="block truncate font-medium underline-offset-2 hover:underline">{r.nome || r.codigo}</Link>
                        <p className="text-muted-foreground text-xs tabular-nums">{r.codigo} · {r.data || 'sem data'}{r.vendedor_nome ? ` · ${r.vendedor_nome}` : ''}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Badge variant="outline" className="">{ROTULO_ESTADO[String(r.status_execucao)] ?? r.status_execucao}</Badge>
                        {acao && <Button size="sm" variant="default" className="" disabled={aExecutar === r.id} onClick={() => executar(r.id, acao)}>{ROTULO_ACAO[acao]}</Button>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
