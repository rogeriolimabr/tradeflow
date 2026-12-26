'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { alocacoesPorAcao, resumoDeAlocacoes, type AlocacaoEcra } from '@/modulos/campo/alocacoes-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type AcaoNome = { id: string; nome?: string | null };

/** Alocações às ações (réplica do app Campo): só leitura; quem está em cada ação, ativas primeiro (as regras são do servidor). */
export function PaginaAlocacoesCampo() {
  const carga = useCarregar(() => recursos.listar('alocacoes_acao', { por_pagina: 200 }), []) as Carga<{ itens: AlocacaoEcra[]; total?: number }>;
  const acoes = useCarregar(() => recursos.listar('acoes_campo', { por_pagina: 200 }), []) as Carga<{ itens: AcaoNome[]; total?: number }>;
  const nomes = new Map((acoes.dados?.itens ?? []).map((a) => [a.id, a.nome ?? '']));
  const registos = carga.dados?.itens ?? [];
  const r = resumoDeAlocacoes(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Alocações às ações" descricao="Quem está em cada ação e em que estado." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      <AvisoListaParcial total={acoes.dados?.total} carregados={acoes.dados?.itens?.length} nomes="ações" />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem alocações" texto="As pessoas alocadas às ações aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">{r.ativas} ativa(s) · {r.reservas} reserva(s) · {r.encerradas} encerrada(s) · {r.porAbandono} por abandono</h2>
          <ul className="grid gap-2">
            {alocacoesPorAcao(registos, (id) => nomes.get(id)).map((g) => (
              <li key={g.acaoId} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{g.nome}</p>
                <p className="text-muted-foreground text-xs">{g.ativas} ativa(s) · {g.itens.length} no total</p>
                <ul className="text-muted-foreground mt-1 text-xs">
                  {g.itens.map((a) => <li key={a.id}>{a.pessoa_nome ?? 'Sem nome'} · {a.pessoa_tipo ?? '—'} · {a.status}{a.principal ? ' · principal' : ''}{a.ponto_principal ? ` · ${a.ponto_principal}` : ''}{a.data_inicio ? ` · desde ${a.data_inicio}` : ''}{a.data_fim ? ` até ${a.data_fim}` : ''}</li>)}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
