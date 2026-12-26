'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { equipaPorAcao, resumoDeEquipaAcoes, type MembroAcaoEcra } from '@/modulos/campo/equipa-acoes-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type Nome = { id: string; nome?: string | null };
/** Equipa das ações: só leitura; o custo previsto vem do servidor. */
export function PaginaEquipaAcoesCampo() {
  const carga = useCarregar(() => recursos.listar('equipa_acao', { por_pagina: 200 }), []) as Carga<{ itens: MembroAcaoEcra[]; total?: number }>;
  const acoes = useCarregar(() => recursos.listar('acoes_campo', { por_pagina: 200 }), []) as Carga<{ itens: Nome[]; total?: number }>;
  const pessoas = useCarregar(() => recursos.listar('colaboradores', { por_pagina: 200 }), []) as Carga<{ itens: Nome[]; total?: number }>;
  const nomesAcao = new Map((acoes.dados?.itens ?? []).map((a) => [a.id, a.nome ?? '']));
  const nomesPessoa = new Map((pessoas.dados?.itens ?? []).map((p) => [p.id, p.nome ?? '']));
  const registos = carga.dados?.itens ?? [];
  const r = resumoDeEquipaAcoes(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Equipa das ações" descricao="Quem está em cada ação, com função, período e custo previsto." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      <AvisoListaParcial total={acoes.dados?.total} carregados={acoes.dados?.itens?.length} nomes="ações" />
      <AvisoListaParcial total={pessoas.dados?.total} carregados={pessoas.dados?.itens?.length} nomes="colaboradores" />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem equipa" texto="Os membros alocados às ações aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.membros} membro(s) em {r.acoes} ação(ões) · custo previsto {r.custoPrevisto.toLocaleString('pt-PT')} Kz</p>
          <ul className="grid gap-2">
            {equipaPorAcao(registos, (id) => nomesAcao.get(id)).map((g) => (
              <li key={g.acaoId} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{g.nome}</p>
                <p className="text-muted-foreground text-xs">{g.itens.length} membro(s) · {g.custo.toLocaleString('pt-PT')} Kz previstos</p>
                <ul className="text-muted-foreground mt-1 text-xs">
                  {g.itens.map((m) => <li key={m.id}>{nomesPessoa.get(String(m.colaborador_id ?? '')) || 'Colaborador'} · {m.funcao ?? '—'}{m.data_inicio ? ` · ${m.data_inicio}` : ''}{m.data_fim ? ` → ${m.data_fim}` : ''}</li>)}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
