'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { crm } from '@/lib/api';
import { contarPorEstado, moduloAtivo, modulosDoPortal, resumoConta } from '@/modulos/crm/portal-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type Linha = Record<string, string | number | boolean | null | undefined>;
type RespostaPortal = {
  conta: { nome?: string | null; status?: string | null; is_teste?: boolean } | null;
  modulos: string[];
  preview: boolean;
  vendas?: Linha[];
  pedidos?: Linha[];
  entregas?: Linha[];
  lojas?: Linha[];
  valores_ocultos?: boolean;
};

const LISTAS = ['vendas', 'pedidos', 'entregas', 'lojas'] as const;
const texto = (v: Linha[string]) => (v === null || v === undefined || v === '' ? '—' : String(v));

/**
 * Portal do cliente (réplica de Portal.jsx, só leitura): separadores dos módulos que a conta tem visíveis e, em cada um com consulta
 * ligada (vendas, pedidos, entregas, lojas), a lista e a contagem por estado. O servidor decide o acesso e nunca devolve custos nem margens.
 */
export function PaginaPortal() {
  const [pedido, setPedido] = useState<string | null>(null);
  const base = useCarregar(() => crm.portal({}), []) as Carga<RespostaPortal>;
  const modulos = modulosDoPortal(base.dados?.modulos ?? []);
  const ativo = moduloAtivo(modulos, pedido);
  const comDados = modulos.find((m) => m.chave === ativo)?.tem_dados ?? false;
  const detalhe = useCarregar(() => (ativo && comDados ? crm.portal({ modulo: ativo }) : Promise.resolve(null)), [ativo, comDados, Boolean(base.dados)]) as Carga<RespostaPortal | null>;
  const cab = resumoConta(base.dados?.conta ?? null, base.dados?.preview ?? false);
  const linhas = LISTAS.map((k) => detalhe.dados?.[k]).find((l): l is Linha[] => Array.isArray(l)) ?? [];
  const estados = contarPorEstado(linhas.map((l) => ({ status: typeof l.status === 'string' ? l.status : null })));

  return (
    <div>
      <CabecalhoPagina titulo={cab.titulo} descricao="Consulta da sua conta: vendas, pedidos, entregas e lojas." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {base.erro && <ErroCarga erro={base.erro} aoTentar={base.recarregar} />}
      {!base.dados && !base.erro && <Carregando />}
      {base.dados && !modulos.length && <EstadoVazio titulo="Sem módulos visíveis" texto="Esta conta ainda não tem módulos do portal ativos." acao={null} />}
      {base.dados && modulos.length > 0 && (
        <div className="grid max-w-3xl gap-4">
          {cab.avisos.length > 0 && <div className="flex flex-wrap gap-2">{cab.avisos.map((a) => <Badge key={a} variant="outline" className="">{a}</Badge>)}</div>}
          <div className="flex flex-wrap gap-2" role="tablist">
            {modulos.map((m) => (
              <Button key={m.chave} size="sm" variant={m.chave === ativo ? 'default' : 'outline'} className="" onClick={() => setPedido(m.chave)}>{m.rotulo}</Button>
            ))}
          </div>
          {!comDados && <p className="text-muted-foreground text-sm">Este módulo ainda não está disponível no ecrã.</p>}
          {comDados && detalhe.erro && <ErroCarga erro={detalhe.erro} aoTentar={detalhe.recarregar} />}
          {comDados && !detalhe.dados && !detalhe.erro && <Carregando />}
          {comDados && detalhe.dados && !linhas.length && <EstadoVazio titulo="Sem registos" texto="Quando houver registos neste módulo, aparecem aqui." acao={null} />}
          {comDados && linhas.length > 0 && (
            <section className="grid gap-2">
              <p className="text-sm tabular-nums">{linhas.length} registo(s){estados.length > 0 ? ` · ${estados.map((e) => `${e.estado}: ${e.total}`).join(' · ')}` : ''}</p>
              <ul className="grid gap-2">
                {linhas.map((l, i) => (
                  <li key={`${texto(l.numero ?? l.codigo)}-${i}`} className="bg-card flex items-center justify-between gap-3 rounded-xl border p-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{texto(l.numero ?? l.codigo ?? l.nome)}</p>
                      <p className="text-muted-foreground truncate text-xs tabular-nums">{[l.cliente_nome, l.data ?? l.data_prevista ?? l.criado_em ?? l.endereco, l.valor_liquido != null ? `${l.valor_liquido} Kz` : null].filter((x) => x !== null && x !== undefined && x !== '').map(String).join(' · ') || '—'}</p>
                    </div>
                    {typeof l.status === 'string' && <Badge variant="outline" className="shrink-0">{l.status}</Badge>}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
