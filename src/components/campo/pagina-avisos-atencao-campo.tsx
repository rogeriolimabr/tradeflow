'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarAvisosAtencao, resumoDeAvisosAtencao, type AvisoAtencaoEcra } from '@/modulos/campo/avisos-atencao-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
/** Avisos de atenção: só leitura (a edição faz-se no recurso, só a equipa). */
export function PaginaAvisosAtencaoCampo() {
  const carga = useCarregar(() => recursos.listar('avisos_atencao', { por_pagina: 200 }), []) as Carga<{ itens: AvisoAtencaoEcra[]; total?: number }>;
  const agora = new Date().toISOString();
  const registos = ordenarAvisosAtencao(carga.dados?.itens ?? [], agora);
  const r = resumoDeAvisosAtencao(registos, agora);

  return (
    <div>
      <CabecalhoPagina titulo="Avisos de atenção" descricao="Comunicados da gestão: urgentes ativos primeiro." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem avisos" texto="Os avisos da gestão aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.vigentes} vigente(s) · {r.urgentes} urgente(s) · {r.assinaturas} assinatura(s)</p>
          <ul className="grid gap-2">
            {registos.map((a) => (
              <li key={a.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{a.titulo || 'Aviso sem título'}{a.urgente ? ' · urgente' : ''}</p>
                <p className="text-muted-foreground text-xs">{a.tipo ?? 'sem tipo'} · {a.cliente_nome || 'todos os clientes'}{a.data_expiracao ? ` · expira ${a.data_expiracao}` : ''} · {a.total_assinaturas ?? 0} assinatura(s)</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
