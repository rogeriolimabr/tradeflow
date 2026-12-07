'use client';

import { useState } from 'react';
import { AlertTriangle, CalendarCheck, MapPinned, PackageX, ShoppingCart, UserX } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { CartaoIndicador } from '@/components/comum/cartao-indicador';
import { BarraDistribuicao } from '@/components/comum/barra-distribuicao';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { TabelaDados } from '@/components/comum/tabela-dados';
import { useCarregar } from '@/hooks/use-carregar';
import { campo } from '@/lib/api';
import { formatarNumero, formatarKz } from '@/nucleo/texto';
import { TIPO_OCORRENCIA } from '@/modulos/campo/opcoes';

const porcento = (v) => (v === null || v === undefined ? '—' : `${formatarNumero(v, v % 1 ? 1 : 0)}%`);
const diaCurto = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

/** Visitas por dia: colunas simples (altura relativa ao maior dia), com a ruptura na legenda de cada coluna. */
function VisitasPorDia({ dias }) {
  const maior = Math.max(1, ...dias.map((d) => d.visitas));
  return (
    <div className="flex h-40 items-end gap-1" role="img" aria-label="Visitas por dia">
      {dias.map((d) => (
        <div key={d.dia} className="flex h-full flex-1 flex-col justify-end" title={`${diaCurto(d.dia)}: ${d.visitas} visitas · ruptura ${porcento(d.ruptura_pct)}`}>
          <div className="bg-primary min-h-px rounded-t" style={{ height: `${(d.visitas / maior) * 100}%` }} />
          {dias.length <= 31 && <span className="text-muted-foreground mt-1 truncate text-center text-[10px]">{d.dia.slice(8, 10)}</span>}
        </div>
      ))}
    </div>
  );
}

/** Relatório de execução: um período, todos os números calculados no servidor a partir dos registos. */
export function PaginaRelatorio() {
  const [periodo, setPeriodo] = useState({ de: '', ate: '' });
  const { dados: r, erro, carregando, recarregar } = useCarregar(() => campo.relatorio(periodo), [periodo.de, periodo.ate]);
  const mudar = (chave) => (e) => setPeriodo((p) => ({ ...p, [chave]: e.target.value }));
  const s = r?.resumo;

  return (
    <div className="flex flex-col gap-6">
      <CabecalhoPagina titulo="Relatório de execução" descricao="Visitas, presença no PDV, rupturas, ocorrências, ponto e vendas do período (padrão: últimos 30 dias)." />
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5"><Label htmlFor="rel-de">De</Label><Input id="rel-de" type="date" value={periodo.de || r?.de || ''} onChange={mudar('de')} /></div>
        <div className="flex flex-col gap-1.5"><Label htmlFor="rel-ate">Até</Label><Input id="rel-ate" type="date" value={periodo.ate || r?.ate || ''} onChange={mudar('ate')} /></div>
      </div>
      {erro && <ErroCarga erro={erro} aoTentar={recarregar} />}
      {carregando && !r && <Carregando />}
      {s && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <CartaoIndicador titulo="Visitas" icone={CalendarCheck} valor={formatarNumero(s.visitas)} detalhe={`${formatarNumero(s.concluidas)} concluídas · ${formatarNumero(s.sem_checkout)} sem checkout · duração média ${s.duracao_media_min ?? '—'} min`} href="/r/visitas" />
            <CartaoIndicador titulo="Check-in dentro do raio" icone={MapPinned} valor={porcento(s.dentro_raio_pct)} progresso={s.dentro_raio_pct ?? undefined} detalhe="Só visitas com GPS registado." />
            <CartaoIndicador titulo="Ruptura" icone={PackageX} valor={porcento(s.ruptura_pct)} progresso={s.ruptura_pct ?? undefined} detalhe={`${formatarNumero(s.levantamentos)} produtos levantados`} href="/r/levantamentos" />
            <CartaoIndicador titulo="Ocorrências abertas" icone={AlertTriangle} valor={formatarNumero(s.ocorrencias_abertas)} detalhe={`${formatarNumero(s.ocorrencias_por_validar)} à espera de validação`} href="/r/ocorrencias" />
            <CartaoIndicador titulo="Ponto" icone={UserX} valor={formatarNumero(s.faltas)} detalhe={`faltas · ${formatarNumero(s.presencas)} dias normais`} href="/r/ponto" />
            <CartaoIndicador titulo="Vendas QUERO" icone={ShoppingCart} valor={s.vendas_kz === null ? '—' : formatarKz(s.vendas_kz)} detalhe={`${formatarNumero(s.pedidos)} pedidos confirmados`} href="/r/quero_pedidos" />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader><CardTitle className="text-base">Visitas por dia</CardTitle></CardHeader>
              <CardContent>{r.por_dia.some((d) => d.visitas) ? <VisitasPorDia dias={r.por_dia} /> : <p className="text-muted-foreground text-sm">Sem visitas no período.</p>}</CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base">Ocorrências abertas por tipo</CardTitle></CardHeader>
              <CardContent>
                {r.ocorrencias_por_tipo.length
                  ? <BarraDistribuicao itens={r.ocorrencias_por_tipo.map((o) => { const t = TIPO_OCORRENCIA.find((x) => x.valor === o.tipo); return { rotulo: t?.rotulo ?? o.tipo, total: o.total, cor: t?.cor }; })} />
                  : <p className="text-muted-foreground text-sm">Nenhuma ocorrência aberta.</p>}
              </CardContent>
            </Card>
          </div>

          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold">Promotores</h2>
            {r.por_promotor.length ? (
              <TabelaDados
                linhas={r.por_promotor}
                colunas={[
                  { chave: 'nome', rotulo: 'Promotor', principal: true, render: (l) => l.nome },
                  { chave: 'visitas', rotulo: 'Visitas', render: (l) => `${formatarNumero(l.concluidas)} / ${formatarNumero(l.visitas)}` },
                  { chave: 'horas', rotulo: 'Horas em loja', render: (l) => formatarNumero(l.horas, 1) },
                  { chave: 'raio', rotulo: 'Dentro do raio', render: (l) => porcento(l.dentro_raio_pct) },
                  { chave: 'faltas', rotulo: 'Faltas', render: (l) => formatarNumero(l.faltas) },
                ]}
                hrefLinha={(l) => `/r/visitas?colaborador_id=${encodeURIComponent(l.id)}`}
              />
            ) : <EstadoVazio titulo="Sem visitas no período" texto="Escolha outras datas." />}
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold">Lojas (maior ruptura primeiro)</h2>
            {r.por_loja.length ? (
              <TabelaDados
                linhas={r.por_loja}
                colunas={[
                  { chave: 'nome', rotulo: 'Loja', principal: true, render: (l) => l.nome },
                  { chave: 'visitas', rotulo: 'Visitas', render: (l) => formatarNumero(l.visitas) },
                  { chave: 'lev', rotulo: 'Produtos levantados', render: (l) => formatarNumero(l.levantamentos) },
                  { chave: 'ruptura', rotulo: 'Ruptura', render: (l) => <span className={l.ruptura_pct >= 20 ? 'text-destructive font-medium' : ''}>{porcento(l.ruptura_pct)}</span> },
                ]}
                hrefLinha={(l) => `/r/levantamentos?loja_id=${encodeURIComponent(l.id)}`}
              />
            ) : <EstadoVazio titulo="Sem lojas visitadas no período" texto="Escolha outras datas." />}
          </section>
        </>
      )}
    </div>
  );
}
