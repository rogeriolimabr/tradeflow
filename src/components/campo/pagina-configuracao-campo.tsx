'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { agruparDefinicoes, detalheItemMenu, ordenarLogConfiguracao, ordenarMenuCampo, valorDaDefinicao, type DefinicaoEcra, type EntradaLogEcra, type ItemMenuEcra } from '@/modulos/campo/configuracao-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Configuração do campo (réplica do app Campo): só leitura; definições por grupo e as últimas alterações do log. */
export function PaginaConfiguracaoCampo() {
  const defs = useCarregar(() => recursos.listar('configuracao_sistema_campo', { por_pagina: 200 }), []) as Carga<{ itens: DefinicaoEcra[]; total?: number }>;
  const log = useCarregar(() => recursos.listar('log_configuracao_campo', { por_pagina: 50 }), []) as Carga<{ itens: EntradaLogEcra[]; total?: number }>;
  const menu = useCarregar(() => recursos.listar('configuracao_navegacao_campo', { por_pagina: 200 }), []) as Carga<{ itens: ItemMenuEcra[]; total?: number }>;
  const itensMenu = ordenarMenuCampo(menu.dados?.itens ?? []);
  const grupos = agruparDefinicoes(defs.dados?.itens ?? []);
  const entradas = ordenarLogConfiguracao(log.dados?.itens ?? []);

  return (
    <div>
      <CabecalhoPagina titulo="Configuração do campo" descricao="Interruptores e valores do campo, e quem os alterou." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {defs.erro && <ErroCarga erro={defs.erro} aoTentar={defs.recarregar} />}
      <AvisoListaParcial total={defs.dados?.total} carregados={defs.dados?.itens?.length} />
      <AvisoListaParcial total={log.dados?.total} carregados={log.dados?.itens?.length} />
      <AvisoListaParcial total={menu.dados?.total} carregados={menu.dados?.itens?.length} />
      {defs.carregando && !defs.dados && <Carregando />}
      {defs.dados && !grupos.length && <EstadoVazio titulo="Sem definições" texto="As definições do campo criadas pela gestão aparecem aqui." acao={null} />}
      {grupos.map((g) => (
        <section key={g.grupo} className="mb-4">
          <h2 className="mb-2 text-sm font-medium">{g.grupo}</h2>
          <ul className="grid gap-2">
            {g.itens.map((d) => (
              <li key={d.id} className="bg-card flex justify-between gap-2 rounded-xl border p-3 text-sm">
                <span className="font-medium">{d.chave}</span>
                <span className="text-muted-foreground">{valorDaDefinicao(d)}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {itensMenu.length > 0 && (
        <section className="mb-4">
          <h2 className="mb-2 text-sm font-medium">Menu do campo</h2>
          <ul className="grid gap-2">
            {itensMenu.map((i) => (
              <li key={i.id} className="bg-card flex justify-between gap-2 rounded-xl border p-3 text-sm">
                <span className="font-medium">{i.nome_exibicao}</span>
                <span className="text-muted-foreground text-xs">{detalheItemMenu(i)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {entradas.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-medium">Últimas alterações</h2>
          <ul className="grid gap-2">
            {entradas.map((e) => (
              <li key={e.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm">{e.resumo}</p>
                <p className="text-muted-foreground text-xs">{e.usuario_email ?? 'sistema'} · {(e.data_hora ?? '').slice(0, 16).replace('T', ' ')}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
