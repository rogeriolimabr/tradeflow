'use client';

import { useState } from 'react';
import { AlertTriangle, ExternalLink, Link2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { DialogoSegredo } from '@/components/comum/dialogo-segredo';
import { ValorCampo } from '@/components/recurso/valor-campo';
import { AcoesRegistro } from '@/components/recurso/acoes-registro';
import { HistoricoRegistros } from '@/components/recurso/historico-registros';
import { useSessao } from '@/components/app/sessao';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { RECURSOS, secoesDe } from '@/nucleo/registro';
import { pode } from '@/nucleo/permissoes';
import { formatarDataHora, vazio } from '@/nucleo/texto';
import { rotaLista } from '@/lib/rotas';

/** Ficha (detalhe) de qualquer registro do schema. */
export function FichaRecurso({ recurso, id }) {
  const def = RECURSOS[recurso];
  const { usuario, admin } = useSessao();
  const [segredo, setSegredo] = useState(null);
  const { dados: r, erro, recarregar } = useCarregar(() => recursos.obter(recurso, id), [recurso, id]);

  if (erro) return <ErroCarga erro={erro} aoTentar={recarregar} />;
  if (!r) return <Carregando linhas={8} />;

  const secoes = secoesDe(def.campos.filter((c) => !c.oculto));
  const coords = def.campos.filter((c) => c.tipo === 'coordenada');
  const temMapa = coords.length === 2 && !vazio(r[coords[0].nome]) && !vazio(r[coords[1].nome]);

  return (
    <>
      <CabecalhoPagina
        titulo={r[def.campoTitulo]}
        voltarPara={rotaLista(recurso)}
        acoes={<AcoesRegistro recurso={recurso} registro={r} aoMudar={recarregar} aoSegredo={setSegredo} />}
      >
        <div className="mt-2 flex flex-wrap gap-2 text-xs">
          <Badge variant="outline">{def.singular}</Badge>
          {r._empresa && admin && <Badge variant="secondary">{r._empresa}</Badge>}
          {r.arquivado && <Badge variant="cinza">Arquivado</Badge>}
          <span className="text-muted-foreground">Atualizado em {formatarDataHora(r.atualizado_em)}</span>
        </div>
      </CabecalhoPagina>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="flex flex-col gap-4 lg:col-span-2">
          {secoes.map((s) => (
            <Card key={s.titulo} className="gap-4">
              <CardHeader><CardTitle>{s.titulo}</CardTitle></CardHeader>
              <CardContent>
                <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                  {s.campos.map((c) => (
                    <div key={c.nome} className={c.tipo === 'textoLongo' ? 'sm:col-span-2' : ''}>
                      <dt className="text-muted-foreground text-xs">{c.rotulo}</dt>
                      <dd className="mt-1 text-sm break-words"><ValorCampo campo={c} registro={r} /></dd>
                    </div>
                  ))}
                </dl>
                {temMapa && s.campos.some((c) => c.tipo === 'coordenada') && (
                  <Button asChild variant="outline" size="sm" className="mt-4">
                    <a href={`https://www.google.com/maps?q=${r[coords[0].nome]},${r[coords[1].nome]}`} target="_blank" rel="noreferrer"><ExternalLink /> Abrir no mapa</a>
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="flex flex-col gap-4">
          <Card className="gap-3">
            <CardHeader><CardTitle className="flex items-center gap-2"><AlertTriangle className="size-4" /> Pendências</CardTitle></CardHeader>
            <CardContent>
              {r._pendencias?.length ? (
                <ul className="flex flex-col gap-2">{r._pendencias.map((p) => <li key={p.chave}><Badge variant="amarelo">{p.rotulo}</Badge></li>)}</ul>
              ) : <p className="text-muted-foreground text-sm">Cadastro completo.</p>}
            </CardContent>
          </Card>
          <Card className="gap-3">
            <CardHeader><CardTitle className="flex items-center gap-2"><Link2 className="size-4" /> Onde é usado</CardTitle></CardHeader>
            <CardContent>
              {r._usos?.length ? (
                <ul className="flex flex-col gap-1 text-sm">{r._usos.map((u) => <li key={u.rotulo}>{u.total} · {u.rotulo}</li>)}</ul>
              ) : <p className="text-muted-foreground text-sm">Não está ligado a outros registros.</p>}
            </CardContent>
          </Card>
          {pode(usuario, 'ler', 'auditoria') && (
            <Card className="gap-3">
              <CardHeader><CardTitle>Histórico</CardTitle></CardHeader>
              <CardContent><HistoricoRegistros filtro={{ recurso, registro_id: r.id }} porPagina={10} mostrarRegistro={false} /></CardContent>
            </Card>
          )}
        </div>
      </div>
      <DialogoSegredo dados={segredo} aoFechar={() => setSegredo(null)} />
    </>
  );
}
