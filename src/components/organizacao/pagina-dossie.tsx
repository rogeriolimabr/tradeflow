'use client';

import { useState, type ChangeEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useSessao } from '@/components/app/sessao';
import { useCarregar } from '@/hooks/use-carregar';
import { organizacao } from '@/lib/api';
import { formatarKz, formatarNumero } from '@/nucleo/texto';
import { tomConformidade, type Dossie } from '@/modulos/organizacao/dossie-executivo';

type Carga = { dados: Dossie | null; erro: Error | null; carregando: boolean; recarregar: () => void };
const TOM = { verde: 'verde', ambar: 'amarelo', vermelho: 'vermelho' } as const;
const aaaaMmDd = (d: Date): string => d.toISOString().slice(0, 10);

/** Dossiê executivo da empresa num período (réplica de ApresentacaoPromotor.jsx): números do servidor, só gestão. */
export function PaginaDossie() {
  const { empresaAtiva } = useSessao();
  const hoje = new Date();
  const [inicio, setInicio] = useState(aaaaMmDd(new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), 1))));
  const [fim, setFim] = useState(aaaaMmDd(hoje));
  const valido = /^\d{4}-\d{2}-\d{2}$/.test(inicio) && /^\d{4}-\d{2}-\d{2}$/.test(fim) && inicio <= fim;
  const { dados, erro, carregando, recarregar } = useCarregar(
    () => (valido ? organizacao.dossie({ empresa_id: empresaAtiva || undefined, data_inicio: inicio, data_fim: fim }) : Promise.resolve(null)),
    [empresaAtiva, inicio, fim, valido],
  ) as Carga;
  const cartoes = dados ? [
    { rotulo: 'Lojas cobertas', valor: `${formatarNumero(dados.lojasCobertas)} de ${formatarNumero(dados.totalLojas)}` },
    { rotulo: 'Rupturas sanadas', valor: `${formatarNumero(dados.rupturasSanadas)} (${formatarNumero(dados.pctRupturasSanadas)}%)` },
    { rotulo: 'Vendas', valor: formatarKz(dados.vendasTotal) },
    { rotulo: 'Tempo médio de resolução', valor: `${formatarNumero(dados.tempoMedioHoras, 1)} h` },
    { rotulo: 'Presença com GPS', valor: `${formatarNumero(dados.pctPresenca)}%` },
    { rotulo: 'Promotores', valor: formatarNumero(dados.totalPromotores) },
  ] : [];

  return (
    <div>
      <CabecalhoPagina titulo="Dossiê executivo" descricao="Conformidade, rupturas, vendas e presença da empresa no período escolhido." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      <div className="mb-4 grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="dossie-inicio" className="text-muted-foreground mb-1 block text-xs">De</label>
          <Input id="dossie-inicio" className="" type="date" value={inicio} onChange={(e: ChangeEvent<HTMLInputElement>) => setInicio(e.target.value)} />
        </div>
        <div>
          <label htmlFor="dossie-fim" className="text-muted-foreground mb-1 block text-xs">Até</label>
          <Input id="dossie-fim" className="" type="date" value={fim} onChange={(e: ChangeEvent<HTMLInputElement>) => setFim(e.target.value)} />
        </div>
      </div>
      {!valido && <EstadoVazio titulo="Período inválido" texto="A data inicial não pode ser depois da final." acao={null} />}
      {erro && <ErroCarga erro={erro} aoTentar={recarregar} />}
      {carregando && !dados && valido && <Carregando />}
      {dados && (
        <div className="grid gap-4">
          <div className="bg-card flex items-center justify-between rounded-xl border p-4">
            <div>
              <p className="text-muted-foreground text-xs">Índice de conformidade</p>
              <p className="text-3xl font-semibold tabular-nums">{formatarNumero(dados.indiceConformidade)}%</p>
            </div>
            <Badge variant={TOM[tomConformidade(dados.indiceConformidade)]} className="">{tomConformidade(dados.indiceConformidade) === 'verde' ? 'Bom' : tomConformidade(dados.indiceConformidade) === 'ambar' ? 'Atenção' : 'Crítico'}</Badge>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {cartoes.map((c) => (
              <div key={c.rotulo} className="bg-card rounded-xl border p-3">
                <p className="text-muted-foreground text-xs">{c.rotulo}</p>
                <p className="font-medium tabular-nums">{c.valor}</p>
              </div>
            ))}
          </div>
          <div>
            <h2 className="mb-2 text-sm font-medium">Rupturas em aberto mais graves</h2>
            {dados.topRupturas.length ? (
              <ul className="grid gap-2">
                {dados.topRupturas.map((o, i) => (
                  <li key={`${o.titulo ?? o.tipo}-${i}`} className="bg-card flex items-center justify-between gap-3 rounded-xl border p-3 text-sm">
                    <span className="min-w-0 truncate">{o.titulo ?? o.tipo}{(o.loja_nome ?? o.loja) ? ` · ${o.loja_nome ?? o.loja}` : ''}</span>
                    {o.prioridade && <Badge variant="cinza" className="">{o.prioridade}</Badge>}
                  </li>
                ))}
              </ul>
            ) : <EstadoVazio titulo="Sem rupturas em aberto" texto="Nenhuma ocorrência de ruptura por resolver no período." acao={null} />}
          </div>
        </div>
      )}
    </div>
  );
}
