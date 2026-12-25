'use client';

import Link from 'next/link';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { useCarregar } from '@/hooks/use-carregar';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { recursos } from '@/lib/api';
import { convitesAtrasados, pessoasPorFuncao, resumoEquipa, type CadastroEcra } from '@/modulos/organizacao/equipa-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type Lista<T> = { itens: T[]; total?: number };

function Cartao({ rotulo, n }: { rotulo: string; n: number }) {
  return (
    <Link href="/r/cadastros_equipa" className="bg-card rounded-xl border p-3">
      <p className="text-2xl font-semibold tabular-nums">{n}</p>
      <p className="text-muted-foreground text-xs">{rotulo}</p>
    </Link>
  );
}

/**
 * Equipa (réplica de Equipa.jsx): resumo só de leitura de convites e acessos. Convidar, aceitar, cancelar, desativar e
 * reativar fazem-se na lista (ações do servidor, com as travas do último administrador e do próprio acesso).
 */
export function PaginaEquipa() {
  const cadastros = useCarregar(() => recursos.listar('cadastros_equipa', { por_pagina: 200 }), []) as Carga<Lista<CadastroEcra>>;
  const itens = cadastros.dados?.itens ?? [];
  const r = resumoEquipa(itens);
  const atrasados = convitesAtrasados(itens, new Date());

  return (
    <div>
      <CabecalhoPagina titulo="Equipa" descricao="Convites e acessos da equipa. As ações fazem-se na lista." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      <AvisoListaParcial total={cadastros.dados?.total} carregados={cadastros.dados?.itens?.length} />
      {cadastros.erro && <ErroCarga erro={cadastros.erro} aoTentar={cadastros.recarregar} />}
      {cadastros.carregando && !cadastros.dados && !cadastros.erro && <Carregando />}
      {!cadastros.erro && cadastros.dados && (
        <div className="grid max-w-3xl gap-4">
          <section className="grid gap-2">
            <h2 className="text-base font-semibold">Acessos</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Cartao rotulo="Pessoas" n={r.total} />
              <Cartao rotulo="Acesso ativo" n={r.acessoAtivo} />
              <Cartao rotulo="Acesso inativo" n={r.acessoInativo} />
              <Cartao rotulo="Por configurar" n={r.porConfigurar} />
            </div>
          </section>
          <section className="grid gap-2">
            <h2 className="text-base font-semibold">Convites</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Cartao rotulo="Por convidar" n={r.porConvidar} />
              <Cartao rotulo="Pendentes" n={r.convitesPendentes} />
              <Cartao rotulo="Expirados" n={r.convitesExpirados} />
            </div>
            {atrasados.length > 0 && (
              <p className="text-sm">{atrasados.length} convite(s) pendente(s) com o prazo ultrapassado: marque-os como expirados na lista.</p>
            )}
          </section>
          <section className="grid gap-2">
            <h2 className="text-base font-semibold">Pessoas por função</h2>
            <ul className="bg-card divide-y rounded-xl border">
              {pessoasPorFuncao(itens).map((f) => (
                <li key={f.funcao} className="flex justify-between px-3 py-2 text-sm"><span>{f.funcao}</span><span className="tabular-nums">{f.n}</span></li>
              ))}
            </ul>
          </section>
          <p className="text-muted-foreground text-xs">Mostra até 200 cadastros; o total completo está na lista.</p>
        </div>
      )}
    </div>
  );
}
