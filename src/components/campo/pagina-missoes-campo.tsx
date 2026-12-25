'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarMissoes, resumoDeMissoes, ROTULO_ESTADO_MISSAO, type MissaoEcra } from '@/modulos/campo/missoes-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Missões diárias do campo (réplica do app Campo): só leitura; o servidor decide quem vê cada missão e valida a evidência. */
export function PaginaMissoesCampo() {
  const carga = useCarregar(() => recursos.listar('missoes_diarias', { por_pagina: 100 }), []) as Carga<{ itens: MissaoEcra[]; total?: number }>;
  const missoes = ordenarMissoes(carga.dados?.itens ?? []);
  const r = resumoDeMissoes(missoes);

  return (
    <div>
      <CabecalhoPagina titulo="Missões do dia" descricao="Missões por fazer, em validação e concluídas." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !missoes.length && <EstadoVazio titulo="Sem missões" texto="As missões atribuídas a si aparecem aqui." acao={null} />}
      {missoes.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">{r.porFazer} por fazer · {r.porValidar} por validar · {r.concluidas} concluída(s)</h2>
          <ul className="grid gap-2">
            {missoes.map((m) => (
              <li key={m.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{m.titulo}</p>
                <p className="text-muted-foreground text-xs">{(m.data ?? '').slice(0, 10) || '—'} · {ROTULO_ESTADO_MISSAO[m.status] ?? m.status}{m.loja_nome ? ` · ${m.loja_nome}` : ''}{m.exige_evidencia ? ' · exige evidência' : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
