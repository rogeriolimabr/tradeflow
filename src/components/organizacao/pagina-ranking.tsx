'use client';

import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { organizacao, recursos } from '@/lib/api';
import { formatarNumero } from '@/nucleo/texto';
import type { LinhaRanking } from '@/modulos/organizacao/ranking-mais-ativo';

type Pagina<T> = { itens: T[]; total?: number };
type Campanha = { id: string; nome: string };
type Colaborador = { id: string; nome: string };
type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/**
 * Ranking "Mais ativo" de uma campanha (réplica de CampanhasGamificacao.jsx). Os pontos vêm do servidor
 * (visitas, check-ins, fotos, vendas, assiduidade); o ecrã só mostra, nunca recalcula nem grava.
 */
export function PaginaRanking() {
  const campanhas = useCarregar(() => recursos.listar('campanhas_gamificacao', { tipo: 'MAIS_ATIVO', por_pagina: 100 }), []) as Carga<Pagina<Campanha>>;
  const nomes = useCarregar(() => recursos.listar('colaboradores', { por_pagina: 100 }), []) as Carga<Pagina<Colaborador>>;
  const [escolhida, setEscolhida] = useState('');
  const itens = campanhas.dados?.itens ?? [];
  const campanhaId = escolhida || itens[0]?.id || '';
  const ranking = useCarregar(() => (campanhaId ? organizacao.ranking({ campanha_id: campanhaId }) : Promise.resolve(null)), [campanhaId]) as Carga<{ campanha_id: string; linhas: LinhaRanking[] } | null>;
  const nomePorId = useMemo(() => new Map((nomes.dados?.itens ?? []).map((c): [string, string] => [c.id, c.nome])), [nomes.dados]);
  const linhas = ranking.dados?.linhas ?? [];

  return (
    <div>
      <CabecalhoPagina titulo="Ranking das campanhas" descricao="Pontos do Mais ativo: visitas, check-ins, fotos, vendas e assiduidade, calculados no servidor." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      <AvisoListaParcial total={campanhas.dados?.total} carregados={campanhas.dados?.itens?.length} />
      <AvisoListaParcial total={nomes.dados?.total} carregados={nomes.dados?.itens?.length} />
      {campanhas.erro && <ErroCarga erro={campanhas.erro} aoTentar={campanhas.recarregar} />}
      {campanhas.carregando && !campanhas.dados && <Carregando />}
      {campanhas.dados && !itens.length && <EstadoVazio titulo="Sem campanhas Mais ativo" texto="Crie uma campanha do tipo Mais ativo em Campanhas para ver o ranking." acao={null} />}
      {itens.length > 0 && (
        <div className="mb-4">
          <label htmlFor="campanha-ranking" className="text-muted-foreground mb-1 block text-xs">Campanha</label>
          <select id="campanha-ranking" className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm" value={campanhaId} onChange={(e) => setEscolhida(e.target.value)}>
            {itens.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </div>
      )}
      {ranking.erro && <ErroCarga erro={ranking.erro} aoTentar={ranking.recarregar} />}
      {ranking.carregando && !ranking.dados && campanhaId && <Carregando />}
      {ranking.dados && !linhas.length && <EstadoVazio titulo="Ninguém pontuou ainda" texto="Só colaboradores ativos da empresa entram no ranking." acao={null} />}
      {linhas.length > 0 && (
        <ol className="grid gap-2">
          {linhas.map((l) => (
            <li key={l.user_id} className="bg-card flex items-center gap-3 rounded-xl border p-3">
              <Badge variant={l.posicao <= 3 ? 'verde' : 'cinza'} className="min-w-8 justify-center">{l.posicao}</Badge>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{nomePorId.get(l.user_id) ?? l.user_id}</p>
                <p className="text-muted-foreground text-xs tabular-nums">
                  {formatarNumero(l.visitas)} visitas · {formatarNumero(l.checkins)} check-ins · {formatarNumero(l.fotos)} fotos · {formatarNumero(l.vendas_kz)} Kz · {formatarNumero(l.dias_ponto)} dias de ponto
                </p>
              </div>
              <p className="text-lg font-semibold tabular-nums">{formatarNumero(l.total)}<span className="text-muted-foreground ml-1 text-xs font-normal">pts</span></p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
