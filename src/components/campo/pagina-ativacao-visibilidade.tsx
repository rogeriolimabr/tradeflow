'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { estadoDaAtivacao, ordenarAtivacoes, resumoDeAtivacoes, type AtivacaoVisEcra } from '@/modulos/campo/ativacao-vis-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
/** Ativação da Visibilidade PDV: só leitura. */
export function PaginaAtivacaoVisibilidade() {
  const carga = useCarregar(() => recursos.listar('vis_config_empresa', { por_pagina: 200 }), []) as Carga<{ itens: AtivacaoVisEcra[]; total?: number }>;
  const registos = ordenarAtivacoes(carga.dados?.itens ?? []);
  const r = resumoDeAtivacoes(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Ativação da Visibilidade PDV" descricao="Se a empresa tem a Visibilidade PDV e o painel de Produtos e Stock ligados; só a gestão grava." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem configuração" texto="A ativação da Visibilidade PDV aparece aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.ativas} ativa(s) · {r.comPainelStock} com painel de Produtos e Stock</p>
          <ul className="grid gap-2">
            {registos.map((p) => (
              <li key={p.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{estadoDaAtivacao(p) === 'ATIVA' ? 'Ativa' : 'Desligada'}</p>
                <p className="text-muted-foreground text-xs">Painel de Produtos e Stock: {p.produtos_stock_ativo === true || p.produtos_stock_ativo === 1 ? 'ligado' : 'desligado'}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
