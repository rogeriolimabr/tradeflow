'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarErrosCampo, resumoDeErrosCampo, type ErroCampoEcra } from '@/modulos/campo/erros-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Erros do campo (réplica do app Campo): só leitura; por resolver e do sistema primeiro. */
export function PaginaErrosCampo() {
  const carga = useCarregar(() => recursos.listar('erros_sistema_campo', { por_pagina: 200 }), []) as Carga<{ itens: ErroCampoEcra[]; total?: number }>;
  const registos = ordenarErrosCampo(carga.dados?.itens ?? []);
  const r = resumoDeErrosCampo(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Erros do campo" descricao="Erros que a equipa de campo encontrou, para a gestão tratar." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem erros" texto="Os erros registados pela equipa de campo aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-medium">{r.total} erro(s) · {r.porResolver} por resolver ({r.sistemaPorResolver} do sistema) · {r.offline} feitos offline</h2>
          <ul className="grid gap-2">
            {registos.map((e) => (
              <li key={e.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{e.mensagem || 'Erro'}</p>
                <p className="text-muted-foreground text-xs">{e.resolvido ? 'Resolvido' : 'Por resolver'} · {e.tipo_erro === 'SISTEMA' ? 'Do sistema' : 'Do utilizador'} · {e.modulo ?? 'outros'} · {e.rota ?? 'sem rota'}{e.codigo_http ? ` · HTTP ${e.codigo_http}` : ''} · {e.data_hora ?? 'sem hora'}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
