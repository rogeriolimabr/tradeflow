'use client';

import { useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useSessao } from '@/components/app/sessao';
import { pode } from '@/nucleo/permissoes';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { dataLuanda } from '@/modulos/quero/painel-vendedor-ecra';
import { acaoRapidaEntrega, agruparEntregas, contarEntregas, resumoRetornos, type EntregaEcra, type RetornoEcra } from '@/modulos/kubuka/entregas-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type Lista<T> = { itens: T[] };
type EntregaLinha = EntregaEcra & { cliente_nome?: string | null };

const ROTULO_ESTADO: Record<string, string> = { PLANEADA: 'Planeada', EM_ROTA: 'Em rota', ENTREGUE: 'Entregue', PARCIAL: 'Parcial', RECUSADA: 'Recusada', CANCELADA: 'Cancelada' };

/**
 * Entregas e retornos (réplica de Entregas.jsx): entregas por grupo (em rota, atrasadas, hoje, próximas, concluídas) com o botão
 * «Saiu para entrega» (ação do recurso `kubuka_entregas`); confirmar, recusar e cancelar pedem motivo e fazem-se na ficha.
 * Resumo dos retornos de mercadoria por tratar. O servidor limita ao que a pessoa vê e valida cada passo.
 */
export function PaginaEntregas() {
  const { usuario } = useSessao();
  const [aExecutar, setAExecutar] = useState<string | null>(null);
  const entregas = useCarregar(() => recursos.listar('kubuka_entregas', { limite: 200 }), []) as Carga<Lista<EntregaLinha>>;
  const retornos = useCarregar(() => recursos.listar('kubuka_retornos', { limite: 200 }), []) as Carga<Lista<RetornoEcra>>;
  const podeEditar = pode(usuario, 'editar', 'kubuka_entregas');
  const lista = entregas.dados?.itens ?? [];
  const grupos = agruparEntregas(lista, dataLuanda(new Date()));
  const c = contarEntregas(lista);
  const r = resumoRetornos(retornos.dados?.itens ?? []);

  const sair = async (id: string) => {
    setAExecutar(id);
    try {
      await recursos.acao('kubuka_entregas', id, 'sair');
      toast.success('Entrega em rota.');
      entregas.recarregar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não foi possível atualizar a entrega.');
    } finally {
      setAExecutar(null);
    }
  };

  return (
    <div>
      <CabecalhoPagina titulo="Entregas" descricao="Entregas dos pedidos e retornos de mercadoria por tratar." voltarPara={null} acoes={<Link href="/r/kubuka_retornos" className="text-sm underline-offset-2 hover:underline">Retornos</Link>}>{null}</CabecalhoPagina>
      {entregas.erro && <ErroCarga erro={entregas.erro} aoTentar={entregas.recarregar} />}
      {!entregas.dados && !entregas.erro && <Carregando />}
      {entregas.dados && !grupos.length && <EstadoVazio titulo="Sem entregas" texto="Quando houver entregas de pedidos, aparecem aqui." acao={null} />}
      {entregas.dados && grupos.length > 0 && (
        <div className="grid max-w-3xl gap-4">
          <p className="text-sm tabular-nums">{c.planeadas} planeada(s) · {c.emRota} em rota · {c.semMotorista} sem motorista</p>
          {retornos.dados && (r.porReceber > 0 || r.comRetido > 0) && (
            <p className="text-sm tabular-nums">Retornos: {r.porReceber} por receber · {r.comRetido} com mercadoria retida ({r.unidadesRetidas} un)</p>
          )}
          {grupos.map((g) => (
            <section key={g.chave} className="grid gap-2">
              <h2 className="text-base font-semibold">{g.rotulo}</h2>
              <ul className="grid gap-2">
                {g.entregas.map((e) => {
                  const acao = podeEditar ? acaoRapidaEntrega(e) : null;
                  return (
                    <li key={e.id} className="bg-card flex items-center justify-between gap-3 rounded-xl border p-3">
                      <div className="min-w-0">
                        <Link href={`/r/kubuka_entregas/${e.id}`} className="block truncate font-medium underline-offset-2 hover:underline">{e.numero || 'Entrega'}</Link>
                        <p className="text-muted-foreground truncate text-xs tabular-nums">{e.data_prevista || 'sem data'}{e.endereco_entrega ? ` · ${e.endereco_entrega}` : ''}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Badge variant="outline" className="">{ROTULO_ESTADO[String(e.status)] ?? e.status}</Badge>
                        {acao && <Button size="sm" variant="default" className="" disabled={aExecutar === e.id} onClick={() => sair(e.id)}>Saiu</Button>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
