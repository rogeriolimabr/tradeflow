'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { passosPorAcao, resumoDePassos, type PassoRoteiroEcra } from '@/modulos/campo/passos-roteiro-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type AcaoNome = { id: string; nome?: string | null };
/** Passos do roteiro das ações: só leitura, por ação e fase. */
export function PaginaPassosRoteiroCampo() {
  const carga = useCarregar(() => recursos.listar('itens_roteiro_acao', { por_pagina: 200 }), []) as Carga<{ itens: PassoRoteiroEcra[]; total?: number }>;
  const acoes = useCarregar(() => recursos.listar('acoes_campo', { por_pagina: 200 }), []) as Carga<{ itens: AcaoNome[]; total?: number }>;
  const nomes = new Map((acoes.dados?.itens ?? []).map((a) => [a.id, a.nome ?? '']));
  const registos = carga.dados?.itens ?? [];
  const r = resumoDePassos(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Passos do roteiro" descricao="O que a equipa executa em cada ação, por fase." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      <AvisoListaParcial total={acoes.dados?.total} carregados={acoes.dados?.itens?.length} nomes="ações" />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem passos" texto="Os passos dos roteiros das ações aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.total} passo(s) em {r.acoes} ação(ões) · {r.obrigatorios} obrigatório(s) · {r.comEvidencia} com foto de evidência · {r.pontos} ponto(s)</p>
          <ul className="grid gap-2">
            {passosPorAcao(registos, (id) => nomes.get(id)).map((g) => (
              <li key={g.acaoId} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{g.nome}</p>
                <p className="text-muted-foreground text-xs">{g.itens.length} passo(s) · {g.pontos} ponto(s)</p>
                <ul className="text-muted-foreground mt-1 text-xs">
                  {g.itens.map((p) => <li key={p.id}>{p.fase ?? 'durante'} · {p.titulo ?? 'Sem título'}{p.obrigatorio ? ' · obrigatório' : ''}{p.evidencia_obrigatoria ? ' · foto' : ''} · {Number(p.pontos ?? 0)} pt</li>)}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
