'use client';

import Link from 'next/link';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { useCarregar } from '@/hooks/use-carregar';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { recursos } from '@/lib/api';
import { despesasDoMes, formatarKz, mesLuanda, resumoFinanceiro, type DespesaEcra, type PagamentoEcra, type ReembolsoEcra } from '@/modulos/quero/financeiro-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type Lista<T> = { itens: T[]; total?: number };

function Cartao({ rotulo, n, valor, para }: { rotulo: string; n: number; valor: number; para: string }) {
  return (
    <Link href={para} className="bg-card rounded-xl border p-3">
      <p className="text-2xl font-semibold tabular-nums">{n}</p>
      <p className="text-muted-foreground text-xs">{rotulo}</p>
      <p className="mt-1 text-sm font-medium tabular-nums">{formatarKz(valor)}</p>
    </Link>
  );
}

/**
 * Financeiro (réplica de Financeiro.jsx): resumo só de leitura. Validar, estornar, autorizar e confirmar fazem-se
 * nas listas (ações do servidor, só administração); aqui nada é decidido nem calculado a favor do utilizador.
 */
export function PaginaFinanceiro() {
  const pagamentos = useCarregar(() => recursos.listar('quero_pagamentos', { por_pagina: 200 }), []) as Carga<Lista<PagamentoEcra>>;
  const reembolsos = useCarregar(() => recursos.listar('quero_reembolsos', { por_pagina: 200 }), []) as Carga<Lista<ReembolsoEcra>>;
  const despesas = useCarregar(() => recursos.listar('quero_despesas', { por_pagina: 200 }), []) as Carga<Lista<DespesaEcra>>;
  const erro = pagamentos.erro ?? reembolsos.erro ?? despesas.erro;
  const recarregar = () => { pagamentos.recarregar(); reembolsos.recarregar(); despesas.recarregar(); };
  const mes = mesLuanda(new Date());
  const pronto = !!(pagamentos.dados && reembolsos.dados && despesas.dados);
  const r = resumoFinanceiro(pagamentos.dados?.itens ?? [], reembolsos.dados?.itens ?? []);
  const d = despesasDoMes(despesas.dados?.itens ?? [], mes);

  return (
    <div>
      <CabecalhoPagina titulo="Financeiro" descricao="Pagamentos, reembolsos e despesas. Valores em Kz inteiros, tal como o servidor os guarda." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      <AvisoListaParcial total={pagamentos.dados?.total} carregados={pagamentos.dados?.itens?.length} />
      <AvisoListaParcial total={reembolsos.dados?.total} carregados={reembolsos.dados?.itens?.length} />
      <AvisoListaParcial total={despesas.dados?.total} carregados={despesas.dados?.itens?.length} />
      {erro && <ErroCarga erro={erro} aoTentar={recarregar} />}
      {(pagamentos.carregando || reembolsos.carregando || despesas.carregando) && !pronto && !erro && <Carregando />}
      {!erro && pronto && (
        <div className="grid max-w-3xl gap-4">
          <section className="grid gap-2">
            <h2 className="text-base font-semibold">Pagamentos</h2>
            <div className="grid grid-cols-2 gap-3">
              <Cartao rotulo="Por validar" n={r.pagamentosPorValidar.n} valor={r.pagamentosPorValidar.kz} para="/r/quero_pagamentos" />
              <Cartao rotulo="Recebido e validado" n={r.recebidoValidado.n} valor={r.recebidoValidado.kz} para="/r/quero_pagamentos" />
            </div>
          </section>
          <section className="grid gap-2">
            <h2 className="text-base font-semibold">Reembolsos</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Cartao rotulo="Por autorizar" n={r.reembolsosPorAutorizar.n} valor={r.reembolsosPorAutorizar.kz} para="/r/quero_reembolsos" />
              <Cartao rotulo="Autorizados por pagar" n={r.reembolsosPorPagar.n} valor={r.reembolsosPorPagar.kz} para="/r/quero_reembolsos" />
              <Cartao rotulo="Pagos" n={r.reembolsosPagos.n} valor={r.reembolsosPagos.kz} para="/r/quero_reembolsos" />
            </div>
          </section>
          <section className="grid gap-2">
            <h2 className="text-base font-semibold">Despesas de {mes}</h2>
            <div className="grid grid-cols-2 gap-3">
              <Cartao rotulo="Despesas do mês" n={d.n} valor={d.kz} para="/r/quero_despesas" />
            </div>
          </section>
          <p className="text-muted-foreground text-xs">Mostra até 200 registos mais recentes de cada lista; o total completo está nas listas.</p>
        </div>
      )}
    </div>
  );
}
