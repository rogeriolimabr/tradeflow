'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ControloImagem } from '@/components/recurso/controlo-imagem';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { organizacao } from '@/lib/api';
import { formatarKz } from '@/nucleo/texto';
import { corpoPedidoRecarga, estadoCarteira, lerValorRecarga, recargasPendentes, sinalMovimento } from '@/modulos/organizacao/carteira-ecra';
import type { MinhaCarteira } from '@/modulos/organizacao/carteira-servidor';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/**
 * Carteira pré-paga do cliente (réplica de Wallet.jsx): saldo, estado, dias restantes e movimentos; o cliente pede recarga
 * e o administrador aprova. Saldo e estado são sempre do servidor; o ecrã nunca os calcula nem os grava.
 */
export function PaginaCarteira() {
  const carga = useCarregar(() => organizacao.minhaCarteira({}), []) as Carga<MinhaCarteira>;
  const [valor, setValor] = useState('');
  const [comprovativo, setComprovativo] = useState('');
  const [aEnviar, setAEnviar] = useState(false);
  const c = carga.dados?.carteira ?? null;
  const movimentos = carga.dados?.movimentos ?? [];
  const estado = c ? estadoCarteira(c.estado) : null;
  const kz = lerValorRecarga(valor);
  const pendentes = recargasPendentes(movimentos);

  async function pedir() {
    if (kz === null) return;
    setAEnviar(true);
    try {
      await organizacao.pedirRecarga(corpoPedidoRecarga(kz, comprovativo));
      toast.success('Pedido de recarga enviado. O saldo atualiza quando for aprovado.');
      setValor('');
      setComprovativo('');
      carga.recarregar();
    } catch (e) {
      toast.error((e as Error).message || 'Não foi possível pedir a recarga.');
    } finally { setAEnviar(false); }
  }

  return (
    <div>
      <CabecalhoPagina titulo="Carteira" descricao="Saldo pré-pago, débito diário e recargas." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !c && <EstadoVazio titulo="Ainda sem carteira" texto="A carteira abre-se quando houver contrato ativo. Fale com a equipa TradeFlow." acao={null} />}
      {c && estado && (
        <>
          <section className="bg-card mb-4 rounded-xl border p-4">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-2xl font-semibold tabular-nums">{formatarKz(c.saldo_kz)}</p>
              <Badge variant={estado.cor} className="">{estado.rotulo}</Badge>
            </div>
            <p className="text-muted-foreground mt-1 text-sm tabular-nums">
              {c.dias_restantes} dias restantes · débito diário {formatarKz(c.taxa_diaria_kz)} · mensalidade {formatarKz(c.valor_mensal_kz)}
            </p>
            {estado.aviso && <p className="mt-2 text-sm" role="alert">{estado.aviso}</p>}
          </section>
          <section className="bg-card mb-4 rounded-xl border p-4">
            <h2 className="mb-2 text-sm font-medium">Pedir recarga</h2>
            <div className="flex flex-wrap items-center gap-2">
              <Input type="text" inputMode="numeric" className="max-w-48" placeholder="Valor em Kz" aria-label="Valor da recarga em Kz" value={valor} onChange={(ev: { target: { value: string } }) => setValor(ev.target.value)} />
              <Button className="" variant="default" size="default" disabled={kz === null || aEnviar} onClick={pedir}>{aEnviar ? 'A enviar…' : 'Pedir recarga'}</Button>
            </div>
            <div className="mt-3">
              <p className="text-muted-foreground mb-1 text-xs">Comprovativo da transferência (opcional)</p>
              <ControloImagem id="recarga-comprovativo" valor={comprovativo} aoMudar={(v: string) => setComprovativo(v)} empresaId={c.cliente_id} invalido={false} />
            </div>
            {valor !== '' && kz === null && <p className="text-muted-foreground mt-1 text-xs">Indique um valor inteiro em Kz, maior que zero.</p>}
            {pendentes > 0 && <p className="text-muted-foreground mt-2 text-xs">{pendentes} recarga(s) por aprovar.</p>}
          </section>
          <h2 className="mb-2 text-sm font-medium">Movimentos recentes</h2>
          {!movimentos.length && <EstadoVazio titulo="Sem movimentos" texto="As recargas e os débitos diários aparecem aqui." acao={null} />}
          <ul className="grid gap-2">
            {movimentos.map((m) => {
              const s = sinalMovimento(m);
              return (
                <li key={m.id} className="bg-card flex items-baseline justify-between gap-3 rounded-xl border p-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{s.rotulo}</p>
                    <p className="text-muted-foreground text-xs tabular-nums">{m.dia ?? m.criado_em.slice(0, 10)}{m.descricao ? ` · ${m.descricao}` : ''}</p>
                  </div>
                  <p className={`font-semibold tabular-nums ${s.conta ? '' : 'text-muted-foreground'}`}>{s.sinal}{formatarKz(m.valor_kz)}</p>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
