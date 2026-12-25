'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarBancoPerguntas, resumoDoBancoPerguntas, ROTULO_FUNCAO_PERGUNTA, ROTULO_TIPO_RESPOSTA, type PerguntaBancoEcra } from '@/modulos/campo/banco-perguntas-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Banco de perguntas da pesquisa (réplica de BancoPerguntaPesquisa): só leitura; ativas primeiro, por função e bloco. */
export function PaginaBancoPerguntasCampo() {
  const carga = useCarregar(() => recursos.listar('banco_perguntas_pesquisa', { por_pagina: 200 }), []) as Carga<{ itens: PerguntaBancoEcra[]; total?: number }>;
  const registos = ordenarBancoPerguntas(carga.dados?.itens ?? []);
  const r = resumoDoBancoPerguntas(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Banco de perguntas" descricao="Perguntas reutilizáveis das pesquisas, por função; só a gestão grava." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem perguntas" texto="As perguntas do banco aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.ativas} ativa(s) · {r.inativas} inativa(s)</p>
          <ul className="grid gap-2">
            {registos.map((p) => (
              <li key={p.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{p.enunciado || 'Pergunta sem texto'}{p.ativo === false ? ' · inativa' : ''}</p>
                <p className="text-muted-foreground text-xs">{ROTULO_FUNCAO_PERGUNTA[p.funcao_alvo ?? ''] ?? 'Sem função'} · bloco {p.bloco ?? 1} · {ROTULO_TIPO_RESPOSTA[p.tipo_resposta ?? ''] ?? 'Texto'}{p.dia_semana ? ` · dia ${p.dia_semana}` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
