'use client';

import { useState } from 'react';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { textoListaParcial } from '@/lib/lista-parcial';
import { filtrarMovimentos, idsAnulados, lacunasPorPromotora, lojasDosMovimentos, relatorioCupoesCsv, resumoDeCupoes, resumoPorDia, resumoPorLoja, resumoPorPromotora, ROTULO_TIPO_CUPAO, saldosPorPessoa, ultimosMovimentos, type MovimentoEcra } from '@/modulos/campo/cupoes-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Cupões de troca (réplica do razão do app Campo): só leitura; o servidor decide o que cada pessoa vê e calcula os saldos. */
export function PaginaCupoes() {
  const lista = useCarregar(() => recursos.listar('movimentos_cupao', { por_pagina: 200 }), []) as Carga<{ itens: MovimentoEcra[]; total?: number }>;
  const movimentos = lista.dados?.itens ?? [];
  const resumo = resumoDeCupoes(movimentos);
  const saldos = saldosPorPessoa(movimentos);
  const anulados = idsAnulados(movimentos);
  const [de, setDe] = useState('');
  const [ate, setAte] = useState('');
  const [lojaSel, setLojaSel] = useState('');
  const filtrados = filtrarMovimentos(movimentos, { de, ate, loja: lojaSel });
  const nomesLojas = lojasDosMovimentos(movimentos);
  const lojas = resumoPorLoja(filtrados);
  const promotoras = resumoPorPromotora(movimentos);
  const lacunas = lacunasPorPromotora(movimentos);
  const dias = resumoPorDia(filtrados);
  const descarregar = () => {
    const url = URL.createObjectURL(new Blob([relatorioCupoesCsv(filtrados, textoListaParcial(lista.dados?.total, lista.dados?.itens?.length))], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = `cupoes-${de || 'inicio'}-${ate || 'hoje'}.csv`; a.click();
    URL.revokeObjectURL(url);
  };
  const recentes = ultimosMovimentos(filtrados, 15);

  return (
    <div>
      <CabecalhoPagina titulo="Cupões" descricao="Saldo de cada promotora e últimos movimentos." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {lista.erro && <ErroCarga erro={lista.erro} aoTentar={lista.recarregar} />}
      <AvisoListaParcial total={lista.dados?.total} carregados={lista.dados?.itens?.length} />
      {lista.carregando && !lista.dados && <Carregando />}
      {lista.dados && !movimentos.length && <EstadoVazio titulo="Sem movimentos" texto="Os movimentos de cupões visíveis para si aparecem aqui." acao={null} />}
      {movimentos.length > 0 && (
        <>
          <p className="text-muted-foreground mb-3 text-sm">
            {resumo.emMaos} cupão(ões) em mãos{resumo.negativos > 0 ? ` · ${resumo.negativos} saldo(s) negativo(s)` : ''}{resumo.perdas > 0 ? ` · ${resumo.perdas} perdido(s)` : ''}
          </p>
          <section className="mb-4">
            <h2 className="mb-2 text-sm font-medium">Período e loja</h2>
            <p className="text-muted-foreground mb-2 text-xs">Aplica-se a «Por loja», «Por dia» e «Últimos movimentos»; saldos, «Por promotora» e auditoria usam todos os movimentos carregados.</p>
            <div className="flex flex-wrap items-end gap-2">
              <label className="text-xs">De<input type="date" value={de} onChange={(e) => setDe(e.target.value)} className="bg-card mt-1 block rounded-md border p-2 text-sm" /></label>
              <label className="text-xs">Até<input type="date" value={ate} onChange={(e) => setAte(e.target.value)} className="bg-card mt-1 block rounded-md border p-2 text-sm" /></label>
              <label className="text-xs">Loja
                <select value={lojaSel} onChange={(e) => setLojaSel(e.target.value)} className="bg-card mt-1 block rounded-md border p-2 text-sm">
                  <option value="">Todas</option>
                  {nomesLojas.map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
              <button type="button" onClick={descarregar} className="bg-card rounded-md border p-2 text-sm">Descarregar CSV (Excel)</button>
            </div>
          </section>
          <section className="mb-4">
            <h2 className="mb-2 text-sm font-medium">Saldo por pessoa ({saldos.length})</h2>
            <ul className="grid gap-2">
              {saldos.map((p) => (
                <li key={p.promotora_id} className="bg-card flex items-center justify-between gap-2 rounded-xl border p-3">
                  <p className="text-sm font-medium">{p.nome}</p>
                  <p className={`text-sm ${p.saldo < 0 ? 'text-destructive' : ''}`}>{p.saldo}</p>
                </li>
              ))}
            </ul>
          </section>
          <section className="mb-4">
            <h2 className="mb-2 text-sm font-medium">Por promotora ({promotoras.length})</h2>
            <ul className="grid gap-2">
              {promotoras.map((p) => (
                <li key={p.promotora_id} className="bg-card rounded-xl border p-3">
                  <p className="text-sm font-medium">{p.nome}</p>
                  <p className="text-muted-foreground text-xs">{p.recebidos} recebido(s) · {p.entregues} entregue(s) ao consumidor · {p.perdidos} perdido(s) · {p.devolvidos} devolvido(s) · saldo {p.saldo}</p>
                </li>
              ))}
            </ul>
          </section>
          <section className="mb-4">
            <h2 className="mb-2 text-sm font-medium">Auditoria de séries ({lacunas.length})</h2>
            <ul className="grid gap-2">
              {lacunas.map((l) => (
                <li key={l.promotora_id} className="bg-card rounded-xl border p-3">
                  <p className="text-sm font-medium">{l.nome}</p>
                  <p className="text-muted-foreground text-xs">
                    {l.semSerie ? `${l.consumidos} entregue(s) ao consumidor · sem série numérica recebida` : `${l.entregues} recebido(s) · ${l.consumidos} entregue(s) · ${l.emFalta} número(s) sem entrega${l.primeirosEmFalta.length ? ` (${l.primeirosEmFalta.join(', ')}${l.emFalta > l.primeirosEmFalta.length ? '…' : ''})` : ''}${l.truncado ? ' · faixa grande não verificada' : ''}`}
                  </p>
                </li>
              ))}
            </ul>
          </section>
          <section className="mb-4">
            <h2 className="mb-2 text-sm font-medium">Por loja ({lojas.length})</h2>
            <ul className="grid gap-2">
              {lojas.map((l) => (
                <li key={l.loja} className="bg-card rounded-xl border p-3">
                  <p className="text-sm font-medium">{l.nome}</p>
                  <p className="text-muted-foreground text-xs">{l.entregues} entregue(s) ao consumidor · {l.perdidos} perdido(s) · {l.devolvidos} devolvido(s)</p>
                </li>
              ))}
            </ul>
          </section>
          <section className="mb-4">
            <h2 className="mb-2 text-sm font-medium">Por dia ({dias.length})</h2>
            <ul className="grid gap-2">
              {dias.map((d) => (
                <li key={d.data} className="bg-card rounded-xl border p-3">
                  <p className="text-sm font-medium">{d.data}</p>
                  <p className="text-muted-foreground text-xs">{d.entregues} entregue(s) ao consumidor · {d.recebidos} recebido(s) · {d.perdidos} perdido(s) · {d.devolvidos} devolvido(s)</p>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2 className="mb-2 text-sm font-medium">Últimos movimentos</h2>
            <ul className="grid gap-2">
              {recentes.map((m) => (
                <li key={m.id} className="bg-card rounded-xl border p-3">
                  <p className="text-sm font-medium">
                    {ROTULO_TIPO_CUPAO[m.tipo] ?? m.tipo}{anulados.has(m.id) ? ' (anulado)' : ''}{typeof m.quantidade === 'number' ? ` · ${m.quantidade}` : ''}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    {m.promotora_nome ?? '—'}{m.loja_nome ? ` · ${m.loja_nome}` : ''} · {m.data ?? '—'} {m.hora ?? ''}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
