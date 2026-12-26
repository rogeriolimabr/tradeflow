'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ambitoDaRegra, ordenarRegras, resumoDaRegra, type RegraEcra } from '@/modulos/campo/regras-pontuacao-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type AcaoNome = { id: string; nome?: string | null };

/** Regras de pontuação do campo (réplica de RegraPontuacaoCampo): só leitura; ativas primeiro, por ação ou para toda a empresa. */
export function PaginaRegrasPontuacao() {
  const carga = useCarregar(() => recursos.listar('regras_pontuacao_campo', { por_pagina: 200 }), []) as Carga<{ itens: RegraEcra[]; total?: number }>;
  const acoes = useCarregar(() => recursos.listar('acoes_campo', { por_pagina: 200 }), []) as Carga<{ itens: AcaoNome[]; total?: number }>;
  const nomes = new Map((acoes.dados?.itens ?? []).map((a) => [a.id, a.nome ?? '']));
  const registos = ordenarRegras(carga.dados?.itens ?? []);

  return (
    <div>
      <CabecalhoPagina titulo="Regras de pontuação" descricao="Pontos do ranking: sem regra, valem os valores padrão." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      <AvisoListaParcial total={acoes.dados?.total} carregados={acoes.dados?.itens?.length} nomes="ações" />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem regras" texto="Sem regra, o check-in dá 5 pontos (+3 pontual) e o check-out 5 (+2)." acao={null} />}
      {registos.length > 0 && (
        <ul className="grid gap-2">
          {registos.map((r) => (
            <li key={r.id} className="bg-card rounded-xl border p-3">
              <p className="text-sm font-medium">{r.nome || 'Regra'} · {ambitoDaRegra(r, (id) => nomes.get(id))}{r.ativo === false || r.ativo === 0 ? ' · inativa' : ''}</p>
              <p className="text-muted-foreground text-xs">{resumoDaRegra(r)}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
