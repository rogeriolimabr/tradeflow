'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarPlaybooks, resumoDePlaybook, type PlaybookEcra } from '@/modulos/campo/playbooks-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Playbooks de execução (réplica do app Campo): só leitura; um por ação, com as contagens de cada lista. */
export function PaginaPlaybooksCampo() {
  const carga = useCarregar(() => recursos.listar('playbooks_execucao_campo', { por_pagina: 200 }), []) as Carga<{ itens: PlaybookEcra[]; total?: number }>;
  const registos = ordenarPlaybooks(carga.dados?.itens ?? []);

  return (
    <div>
      <CabecalhoPagina titulo="Playbooks do campo" descricao="Guia de execução de cada ação: portfólio, passos, argumentos e checklist." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem playbooks" texto="Os playbooks criados pela gestão aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <ul className="grid gap-2">
          {registos.map((p) => {
            const r = resumoDePlaybook(p);
            return (
              <li key={p.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{[p.cliente_nome, p.marca].filter(Boolean).join(' · ') || 'Playbook'}</p>
                {p.resumo && <p className="text-muted-foreground text-xs">{p.resumo}</p>}
                <p className="text-muted-foreground text-xs">{r.produtos} produto(s) em {r.categorias} categoria(s) · {r.passos} passo(s) · {r.argumentos} argumento(s) · {r.checklist} item(ns) de checklist</p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
