'use client';

import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { recursos } from '@/lib/api';
import { formatarKz } from '@/nucleo/texto';
import { observacoesOrdenadas, resumirInteligencia, type ObservacaoEcra } from '@/modulos/crm/inteligencia-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type Lista<T> = { itens: T[]; total?: number };

/**
 * Inteligência de mercado (réplica de MarketIntelligence.jsx, só leitura): observações vigentes da concorrência por impacto,
 * com preço, diferença face ao nosso produto, promoção, ruptura e ponto extra. O servidor decide quem vê cada observação.
 */
export function PaginaInteligencia() {
  const obs = useCarregar(() => recursos.listar('crm_inteligencia_concorrente', { por_pagina: 200 }), []) as Carga<Lista<ObservacaoEcra>>;
  const agora = new Date();
  const itens = obs.dados ? observacoesOrdenadas(obs.dados.itens, agora) : [];
  const r = obs.dados ? resumirInteligencia(obs.dados.itens, agora) : null;

  return (
    <div>
      <CabecalhoPagina titulo="Inteligência de mercado" descricao="O que a concorrência faz nas lojas: preço, promoção, exposição e ruptura." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      <AvisoListaParcial total={obs.dados?.total} carregados={obs.dados?.itens?.length} />
      {obs.erro && <ErroCarga erro={obs.erro} aoTentar={obs.recarregar} />}
      {!obs.dados && !obs.erro && <Carregando />}
      {r && !itens.length && <EstadoVazio titulo="Sem observações vigentes" texto="As observações feitas em visita aparecem aqui durante 30 dias." acao={null} />}
      {r && itens.length > 0 && (
        <>
          <p className="mb-3 text-sm tabular-nums">
            {r.total} observação(ões) · {r.porImpacto.map((x) => `${x.impacto}: ${x.total}`).join(' · ')} · concorrente mais barato {r.maisBaratos} · com promoção {r.comPromocao} · ruptura {r.rupturas} · ponto extra {r.pontosExtra}
          </p>
          <ul className="grid gap-2">
            {itens.map((o) => (
              <li key={o.id} className="bg-card flex items-center justify-between gap-3 rounded-xl border p-3">
                <div className="min-w-0">
                  <Link href={`/r/crm_inteligencia_concorrente/${o.id}`} className="block truncate font-medium underline-offset-2 hover:underline">{o.produto_concorrente}</Link>
                  <p className="text-muted-foreground truncate text-xs tabular-nums">
                    {[o.marca_concorrente, o.loja, o.preco_observado != null ? formatarKz(o.preco_observado) : null, o.diferenca_preco_pct != null ? `${o.diferenca_preco_pct > 0 ? '+' : ''}${o.diferenca_preco_pct}% face ao nosso` : null, o.promocao === 'CONFIRMADA' ? 'promoção' : o.promocao === 'POSSIVEL' ? 'possível promoção' : null, o.ruptura ? 'ruptura' : null, o.ponto_extra ? 'ponto extra' : null].filter(Boolean).join(' · ') || '—'}
                  </p>
                </div>
                {o.impacto && <Badge variant="outline" className="shrink-0">{o.impacto}</Badge>}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
