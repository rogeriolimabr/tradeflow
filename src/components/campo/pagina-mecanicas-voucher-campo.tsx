'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { mecanicaAtiva, ordenarMecanicasVoucher, resumoDeMecanicasVoucher, textoLimite, type MecanicaVoucherEcra } from '@/modulos/campo/mecanicas-voucher-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Mecânicas de vouchers (réplica de MecanicaVoucher): só leitura; ativas primeiro, com embalagens e limites. */
export function PaginaMecanicasVoucherCampo() {
  const carga = useCarregar(() => recursos.listar('mecanicas_voucher', { por_pagina: 200 }), []) as Carga<{ itens: MecanicaVoucherEcra[]; total?: number }>;
  const registos = ordenarMecanicasVoucher(carga.dados?.itens ?? []);
  const r = resumoDeMecanicasVoucher(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Mecânicas de vouchers" descricao="Regras de vouchers de cada ação: embalagens por voucher e limites; só a gestão grava." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem mecânicas" texto="As mecânicas de vouchers configuradas aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.ativas} ativa(s) · {r.inativas} inativa(s)</p>
          <ul className="grid gap-2">
            {registos.map((m) => (
              <li key={m.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{m.acao_nome || 'Ação sem nome'} · {mecanicaAtiva(m) ? 'ativa' : 'inativa'}</p>
                <p className="text-muted-foreground text-xs">{m.embalagens_por_voucher ?? 1} embalagem(ns) por voucher · por pessoa: {textoLimite(m.limite_vouchers_por_participante)} · por dia: {textoLimite(m.voucher_max_por_dia)}{m.configurado_por_nome ? ` · por ${m.configurado_por_nome}` : ''}</p>
                {m.descricao_mecanica && <p className="text-xs">{m.descricao_mecanica}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
