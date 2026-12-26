'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarMembrosVis, resumoDeMembrosVis, type MembroVisEcra } from '@/modulos/campo/membros-vis-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type PessoaNome = { id: string; nome?: string | null };

/** Membros do módulo de visibilidade (réplica do app Campo): só leitura; ativos primeiro (conceder e revogar é do servidor). */
export function PaginaMembrosVisibilidade() {
  const carga = useCarregar(() => recursos.listar('vis_membros', { por_pagina: 200 }), []) as Carga<{ itens: MembroVisEcra[]; total?: number }>;
  const pessoas = useCarregar(() => recursos.listar('usuarios', { por_pagina: 200 }), []) as Carga<{ itens: PessoaNome[]; total?: number }>;
  const nomes = new Map((pessoas.dados?.itens ?? []).map((p) => [p.id, p.nome ?? '']));
  const registos = ordenarMembrosVis(carga.dados?.itens ?? []);
  const r = resumoDeMembrosVis(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Membros da visibilidade" descricao="Quem pode executar visitas de visibilidade, e com que papel." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      <AvisoListaParcial total={pessoas.dados?.total} carregados={pessoas.dados?.itens?.length} nomes="utilizadores" />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem membros" texto="As pessoas com acesso à visibilidade aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.total} membro(s) · {r.ativos} ativo(s) · {r.revogados} revogado(s)</p>
          <ul className="grid gap-2">
            {registos.map((m) => (
              <li key={m.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{(m.usuario_id && nomes.get(m.usuario_id)) || 'Pessoa sem nome'} · {m.papel ?? '—'}{m.ativo === false ? ' · revogado' : ''}</p>
                <p className="text-muted-foreground text-xs">Concedido em {m.concedido_em ?? '—'}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
