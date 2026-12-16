'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { itemRenomeado, ordenarItensNavegacaoCampo, resumoDeNavegacaoCampo, type ItemNavegacaoCampoEcra } from '@/modulos/campo/navegacao-campo-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Itens do menu do campo (réplica de ConfiguracaoNavegacao): só leitura; ativos primeiro. */
export function PaginaNavegacaoCampo() {
  const carga = useCarregar(() => recursos.listar('configuracao_navegacao_campo', { limite: 200 }), []) as Carga<{ itens: ItemNavegacaoCampoEcra[] }>;
  const registos = ordenarItensNavegacaoCampo(carga.dados?.itens ?? []);
  const r = resumoDeNavegacaoCampo(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Navegação do campo" descricao="Itens do menu do campo, a sua ordem e quem os vê; só a gestão grava." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem itens de menu" texto="Os itens do menu do campo aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.ativos} ativo(s) de {r.total} · {r.soGestao} só gestão · {r.renomeados} renomeado(s)</p>
          <ul className="grid gap-2">
            {registos.map((i) => (
              <li key={i.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{i.nome_exibicao || i.chave}{i.ativo === false ? ' · inativo' : ''}{i.apenas_admin ? ' · só gestão' : ''}</p>
                <p className="text-muted-foreground text-xs">{i.rota} · {i.grupo || 'Sem grupo'} · ordem {i.ordem ?? 0}{itemRenomeado(i) ? ` · padrão: ${i.nome_padrao}` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
