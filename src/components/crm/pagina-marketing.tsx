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
import { formatarKz } from '@/nucleo/texto';
import { publicacoesPorAprovar, resumirCampanhas, totaisAtivas, type CampanhaEcra, type InfluencerEcra, type PublicacaoEcra } from '@/modulos/crm/marketing-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type Lista<T> = { itens: T[]; total?: number };

/**
 * Marketing (réplica de Marketing.jsx): campanhas com orçamento, influenciadores e publicações por aprovar.
 * Mostra e aprova publicações (ação `aprovar` do recurso, só quem pode editar); o servidor decide tudo.
 */
export function PaginaMarketing() {
  const { usuario } = useSessao();
  const [aAprovar, setAAprovar] = useState<string | null>(null);
  const camps = useCarregar(() => recursos.listar('crm_campanhas', { por_pagina: 100 }), []) as Carga<Lista<CampanhaEcra>>;
  const infs = useCarregar(() => recursos.listar('crm_influencers', { por_pagina: 200 }), []) as Carga<Lista<InfluencerEcra>>;
  const pubs = useCarregar(() => recursos.listar('crm_publicacoes', { por_pagina: 200 }), []) as Carga<Lista<PublicacaoEcra>>;
  const erro = camps.erro ?? infs.erro ?? pubs.erro;
  const pronto = camps.dados && infs.dados && pubs.dados;
  const resumos = pronto ? resumirCampanhas(camps.dados!.itens, infs.dados!.itens, pubs.dados!.itens) : [];
  const t = totaisAtivas(resumos);
  const porAprovar = pronto ? publicacoesPorAprovar(camps.dados!.itens, pubs.dados!.itens) : [];
  const podeAprovar = pode(usuario, 'editar', 'crm_publicacoes');
  const podeEditarCampanha = pode(usuario, 'editar', 'crm_campanhas');
  const aprovar = async (id: string) => {
    setAAprovar(id);
    try {
      await recursos.acao('crm_publicacoes', id, 'aprovar');
      toast.success('Publicação aprovada.');
      pubs.recarregar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não foi possível aprovar.');
    } finally {
      setAAprovar(null);
    }
  };
  const recarregar = () => { camps.recarregar(); infs.recarregar(); pubs.recarregar(); };

  return (
    <div>
      <CabecalhoPagina titulo="Marketing" descricao="Campanhas, influenciadores e publicações por aprovar." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      <AvisoListaParcial total={camps.dados?.total} carregados={camps.dados?.itens?.length} />
      <AvisoListaParcial total={infs.dados?.total} carregados={infs.dados?.itens?.length} />
      <AvisoListaParcial total={pubs.dados?.total} carregados={pubs.dados?.itens?.length} />
      {erro && <ErroCarga erro={erro} aoTentar={recarregar} />}
      {!pronto && !erro && <Carregando />}
      {pronto && !resumos.length && <EstadoVazio titulo="Sem campanhas" texto="Crie campanhas em Campanhas de marketing; o resumo aparece aqui." acao={null} />}
      {pronto && resumos.length > 0 && (
        <>
          <p className="mb-3 text-sm tabular-nums">
            {t.campanhas} ativa(s) · previsto {formatarKz(t.previsto)} · executado {formatarKz(t.executado)} · {t.porAprovar} publicação(ões) por aprovar
          </p>
          <ul className="grid gap-2">
            {resumos.map((r) => (
              <li key={r.id} className="bg-card rounded-xl border p-3">
                <div className="flex items-baseline justify-between gap-3">
                  <Link href={`/r/crm_campanhas/${r.id}`} className="min-w-0 truncate font-medium underline-offset-2 hover:underline">{r.nome}</Link>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge variant="outline" className="">{r.status}</Badge>
                    {podeEditarCampanha && <Link href={`/r/crm_campanhas/${r.id}/editar`} className="text-xs underline-offset-2 hover:underline">Editar</Link>}
                  </div>
                </div>
                <div className="bg-muted mt-2 h-2 overflow-hidden rounded-full" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={r.executadoPercent}>
                  <div className="bg-primary h-full" style={{ width: `${r.executadoPercent}%` }} />
                </div>
                <p className="text-muted-foreground mt-1 text-xs tabular-nums">
                  executado {formatarKz(r.executado)} de {formatarKz(r.previsto)} · publicações {r.publicacoes} ({r.publicadas} publicadas, {r.aprovadas} aprovadas, {r.porAprovar} por aprovar)
                </p>
                {r.influencers.length > 0 && <p className="text-muted-foreground mt-1 text-xs">Influenciadores: {r.influencers.join(', ')} · fees {formatarKz(r.feeTotal)}</p>}
              </li>
            ))}
          </ul>
          {porAprovar.length > 0 && (
            <section className="mt-4" aria-label="Publicações por aprovar">
              <h2 className="mb-2 text-sm font-medium">Por aprovar</h2>
              <ul className="grid gap-2">
                {porAprovar.map((p) => (
                  <li key={p.id} className="bg-card flex items-center justify-between gap-3 rounded-xl border p-3 text-sm">
                    <span className="min-w-0 truncate">{p.campanha} · {p.canal}</span>
                    {podeAprovar && <Button size="sm" variant="default" className="" disabled={aAprovar === p.id} onClick={() => aprovar(p.id)}>Aprovar</Button>}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
