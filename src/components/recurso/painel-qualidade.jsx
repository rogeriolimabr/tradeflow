'use client';

import Link from 'next/link';
import { AlertTriangle, CopyCheck, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { CartaoIndicador } from '@/components/comum/cartao-indicador';
import { BarraDistribuicao } from '@/components/comum/barra-distribuicao';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { HistoricoRegistros } from '@/components/recurso/historico-registros';
import { iconeDoRecurso } from '@/components/recurso/icones';
import { useSessao } from '@/components/app/sessao';
import { useCarregar } from '@/hooks/use-carregar';
import { painel } from '@/lib/api';
import { RECURSOS } from '@/nucleo/registro';
import { pode } from '@/nucleo/permissoes';
import { formatarNumero } from '@/nucleo/texto';
import { rotaFicha, rotaLista } from '@/lib/rotas';

/** Painel de cadastros: totais, qualidade, pendências, duplicados e atividade recente. */
export function PainelQualidade() {
  const { usuario, empresaAtiva, empresas, admin } = useSessao();
  const { dados, erro, recarregar } = useCarregar(() => painel({ empresa_id: empresaAtiva || undefined }), [empresaAtiva]);
  const nomeEmpresa = admin ? empresas.find((e) => e.id === empresaAtiva)?.titulo ?? 'Todas as empresas' : usuario.empresa?.nome_curto ?? usuario.empresa?.nome;

  if (erro) return <ErroCarga erro={erro} aoTentar={recarregar} />;
  if (!dados) return <Carregando linhas={10} />;

  const pendencias = dados.recursos.flatMap((r) => r.pendencias.map((p) => ({ ...p, recurso: r.recurso, rotuloRecurso: r.rotulo })));

  return (
    <>
      <CabecalhoPagina titulo="Qualidade dos dados" descricao={`Cadastros com dados em falta ou possíveis duplicados · ${nomeEmpresa}`} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        <CartaoIndicador titulo="Qualidade geral" valor={`${dados.qualidade_geral}%`} progresso={dados.qualidade_geral} icone={ShieldCheck} detalhe="registros sem pendências" />
        {dados.recursos.map((r) => (
          <CartaoIndicador key={r.recurso} titulo={r.rotulo} valor={formatarNumero(r.total)} icone={iconeDoRecurso(RECURSOS[r.recurso])} detalhe={`${r.qualidade}% completos`} href={rotaLista(r.recurso)} />
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="gap-4 lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><AlertTriangle className="size-4" /> O que precisa de atenção</CardTitle>
            <CardDescription>Toque para abrir a lista já filtrada e corrigir.</CardDescription>
          </CardHeader>
          <CardContent>
            {pendencias.length ? (
              <ul className="divide-y divide-dashed">
                {pendencias.sort((a, b) => b.total - a.total).map((p) => (
                  <li key={`${p.recurso}-${p.chave}`}>
                    <Link href={rotaLista(p.recurso, { pendencia: p.chave })} className="hover:bg-muted/50 flex items-center justify-between gap-3 rounded-md px-2 py-2.5 text-sm">
                      <span><span className="text-muted-foreground">{p.rotuloRecurso} · </span>{p.rotulo}</span>
                      <Badge variant="amarelo" className="tabular-nums">{formatarNumero(p.total)}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <EstadoVazio icone={ShieldCheck} titulo="Tudo em ordem" texto="Nenhuma pendência nos cadastros." />}
          </CardContent>
        </Card>

        <div className="flex flex-col gap-4">
          {dados.distribuicoes.map((d) => (
            <Card key={`${d.recurso}-${d.titulo}`} className="gap-4">
              <CardHeader><CardTitle>{d.titulo}</CardTitle></CardHeader>
              <CardContent><BarraDistribuicao itens={d.itens} /></CardContent>
            </Card>
          ))}
        </div>

        <Card className="gap-4 lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><CopyCheck className="size-4" /> Possíveis duplicados</CardTitle>
            <CardDescription>Confira e arquive o registro repetido.</CardDescription>
          </CardHeader>
          <CardContent>
            {dados.duplicados.length ? (
              <ul className="flex flex-col gap-3">
                {dados.duplicados.slice(0, 15).map((g, i) => (
                  <li key={i} className="rounded-lg border border-dashed p-3 text-sm">
                    <p className="text-muted-foreground mb-1.5 text-xs">{RECURSOS[g.recurso]?.rotulo} · {g.motivo}</p>
                    <div className="flex flex-wrap gap-2">
                      {g.itens.map((it) => (
                        <Link key={it.id} href={rotaFicha(g.recurso, it.id)} className="hover:bg-muted rounded-md border px-2 py-1">
                          {it.titulo}{admin && it.empresa ? <span className="text-muted-foreground"> · {it.empresa}</span> : null}
                        </Link>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            ) : <p className="text-muted-foreground text-sm">Nenhum duplicado encontrado.</p>}
          </CardContent>
        </Card>

        {pode(usuario, 'ler', 'auditoria') && (
          <Card className="gap-4">
            <CardHeader><CardTitle>Atividade recente</CardTitle></CardHeader>
            <CardContent><HistoricoRegistros filtro={{ empresa_id: empresaAtiva || undefined }} porPagina={6} /></CardContent>
          </Card>
        )}
      </div>
    </>
  );
}
