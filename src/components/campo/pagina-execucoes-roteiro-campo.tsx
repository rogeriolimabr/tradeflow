'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarExecucoes, resumoDeExecucoes, type ExecucaoRoteiroEcra } from '@/modulos/campo/execucoes-roteiro-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
/** Execuções do roteiro: só leitura. */
export function PaginaExecucoesRoteiroCampo() {
  const carga = useCarregar(() => recursos.listar('execucoes_roteiro_campo', { por_pagina: 200 }), []) as Carga<{ itens: ExecucaoRoteiroEcra[]; total?: number }>;
  const registos = ordenarExecucoes(carga.dados?.itens ?? []);
  const r = resumoDeExecucoes(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Execuções do roteiro" descricao="Passos do roteiro executados pelas promotoras; por concluir primeiro." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem execuções" texto="Os passos executados aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.concluidas} concluída(s) · {r.porConcluir} por concluir · {r.corrigidas} corrigida(s) · {r.pontos} pontos</p>
          <ul className="grid gap-2">
            {registos.map((p) => (
              <li key={p.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{p.roteiro_titulo || 'Passo sem título'}</p>
                <p className="text-muted-foreground text-xs">{p.pessoa_nome || 'Sem promotora'} · {p.concluido === true || p.concluido === 1 ? 'concluído' : 'por concluir'}{p.corrigido === true || p.corrigido === 1 ? ' · corrigido' : ''} · {p.pontos_ganhos ?? 0} pontos</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
