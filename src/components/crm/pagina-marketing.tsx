'use client';

import Link from 'next/link';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { formatarKz } from '@/nucleo/texto';
import { publicacoesParaAprovar, resumirCampanhas, totaisAtivas, type CampanhaEcra, type InfluencerEcra, type PublicacaoEcra } from '@/modulos/crm/marketing-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type Lista<T> = { itens: T[] };

/**
 * Marketing (réplica de Marketing.jsx): campanhas com orçamento, influenciadores e publicações por aprovar.
 * Aprovar publicação chama a ação `aprovar` do recurso; o servidor decide a permissão e as travas (cancelada, já aprovada).
 */
export function PaginaMarketing() {
  const camps = useCarregar(() => recursos.listar('crm_campanhas', { limite: 100 }), []) as Carga<Lista<CampanhaEcra>>;
  const infs = useCarregar(() => recursos.listar('crm_influencers', { limite: 200 }), []) as Carga<Lista<InfluencerEcra>>;
  const pubs = useCarregar(() => recursos.listar('crm_publicacoes', { limite: 200 }), []) as Carga<Lista<PublicacaoEcra>>;
  const erro = camps.erro ?? infs.erro ?? pubs.erro;
  const pronto = camps.dados && infs.dados && pubs.dados;
  const resumos = pronto ? resumirCampanhas(camps.dados!.itens, infs.dados!.itens, pubs.dados!.itens) : [];
  const t = totaisAtivas(resumos);
  const aprovar = async (id: string) => {
    try { await recursos.acao('crm_publicacoes', id, 'aprovar'); toast.success('Publicação aprovada.'); pubs.recarregar(); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Não foi possível aprovar.'); }
  };
  const recarregar = () => { camps.recarregar(); infs.recarregar(); pubs.recarregar(); };

  return (
    <div>
      <CabecalhoPagina titulo="Marketing" descricao="Campanhas, influenciadores e publicações por aprovar." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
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
                  <Badge variant="outline" className="">{r.status}</Badge>
                </div>
                <div className="bg-muted mt-2 h-2 overflow-hidden rounded-full" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={r.executadoPercent}>
                  <div className="bg-primary h-full" style={{ width: `${r.executadoPercent}%` }} />
                </div>
                <p className="text-muted-foreground mt-1 text-xs tabular-nums">
                  executado {formatarKz(r.executado)} de {formatarKz(r.previsto)} · publicações {r.publicacoes} ({r.publicadas} publicadas, {r.aprovadas} aprovadas, {r.porAprovar} por aprovar)
                </p>
                {r.influencers.length > 0 && <p className="text-muted-foreground mt-1 text-xs">Influenciadores: {r.influencers.join(', ')} · fees {formatarKz(r.feeTotal)}</p>}
                {publicacoesParaAprovar(r.id, pubs.dados!.itens).length > 0 && (
                  <ul className="mt-2 grid gap-1">
                    {publicacoesParaAprovar(r.id, pubs.dados!.itens).map((p) => (
                      <li key={p.id} className="flex items-center justify-between gap-2 text-xs">
                        <span className="min-w-0 truncate">{p.canal || 'Publicação'} · {p.status}</span>
                        <Button size="sm" variant="outline" className="" onClick={() => aprovar(p.id)}>Aprovar</Button>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
