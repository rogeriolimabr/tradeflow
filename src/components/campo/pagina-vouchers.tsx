'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarParticipantes, resumoDeParticipantes, ROTULO_ESTADO_VOUCHER, type ParticipanteVoucherEcra } from '@/modulos/campo/vouchers-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Participantes de voucher (réplica do app Campo): só leitura; em revisão primeiro (confirmar e anular é do servidor, só da supervisão). */
export function PaginaVouchers() {
  const carga = useCarregar(() => recursos.listar('participantes_voucher', { por_pagina: 200 }), []) as Carga<{ itens: ParticipanteVoucherEcra[]; total?: number }>;
  const registos = carga.dados?.itens ?? [];
  const r = resumoDeParticipantes(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Participantes de voucher" descricao="Quem trocou embalagens por vouchers e em que estado está a troca." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem participantes" texto="As trocas por vouchers aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-medium">{r.emRevisao} em revisão · {r.validas} válida(s) com {r.vouchersValidos} voucher(s) · {r.anuladas} anulada(s) · {r.semProvaDeEntrega} sem prova de entrega · {r.corrigidosPelaSupervisao} corrigida(s) pela supervisão</h2>
          <ul className="grid gap-2">
            {ordenarParticipantes(registos).map((p) => (
              <li key={p.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{p.nome_completo ?? 'Sem nome'} · {ROTULO_ESTADO_VOUCHER[p.estado_troca] ?? p.estado_troca} · {p.qtd_vouchers ?? 0} voucher(s)</p>
                <p className="text-muted-foreground text-xs">{p.data ?? 'Sem dia'} · {p.loja_nome ?? 'Sem loja'}{p.acao_nome ? ` · ${p.acao_nome}` : ''}{p.promotora_nome ? ` · ${p.promotora_nome}` : ''}{p.numero_factura ? ` · fatura ${p.numero_factura}` : ''}{p.prova_entrega ? ' · com prova de entrega' : ' · sem prova de entrega'}{p.editado_supervisor ? ' · corrigida pela supervisão' : ''}{p.motivo_anulacao ? ` · ${p.motivo_anulacao}` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
