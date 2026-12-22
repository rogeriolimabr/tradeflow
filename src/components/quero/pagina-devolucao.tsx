'use client';

import { useState, type ChangeEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { SeletorSimples } from '@/components/comum/seletor-simples';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { ErroCarga } from '@/components/comum/erro-carga';
import { useCarregar } from '@/hooks/use-carregar';
import { quero, recursos } from '@/lib/api';
import { useSessao } from '@/components/app/sessao';
import { precisaEscolherEmpresa } from '@/modulos/quero/venda-direta-ecra';
import { montarDevolucao, resumoDevolucao, type CondicaoDevolucao, type LinhaFormDevolucao } from '@/modulos/quero/devolucao-ecra';

type Opcao = { id: string; titulo: string; detalhe?: string };
type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

const CONDICOES: { valor: CondicaoDevolucao; rotulo: string }[] = [
  { valor: 'CONFORME', rotulo: 'Conforme (repõe stock)' },
];
const linhaVazia = (): LinhaFormDevolucao => ({ produto_id: '', quantidade: '', condicao: 'CONFORME' });
const novoRequestId = () => `DEVCLI:${crypto.randomUUID()}`;

/**
 * Devolução de cliente (réplica de registar_devolucao_cliente): mercadoria entregue que volta ao armazém.
 * O servidor decide tudo (limite = entregue menos já devolvido, só o conforme repõe stock, abate à venda); o ecrã valida o
 * formulário e reenvia com o mesmo request_id enquanto não houver sucesso, para uma repetição nunca duplicar o stock.
 */
export function PaginaDevolucao() {
  const { admin, empresaAtiva } = useSessao();
  const empresa_id = empresaAtiva || undefined;
  const pedidos = useCarregar(() => recursos.opcoes('quero_pedidos', { empresa_id, limite: 500 }), [empresa_id]) as Carga<Opcao[]>;
  const produtos = useCarregar(() => recursos.opcoes('produtos', { empresa_id, limite: 500 }), [empresa_id]) as Carga<Opcao[]>;
  const pessoas = useCarregar(() => quero.recebedoresDevolucao({ empresa_id }), [empresa_id]) as Carga<Opcao[]>;
  const [pedidoId, setPedidoId] = useState('');
  const [recebedor, setRecebedor] = useState('');
  const [motivo, setMotivo] = useState('');
  const [linhas, setLinhas] = useState<LinhaFormDevolucao[]>([linhaVazia()]);
  const [requestId, setRequestId] = useState(novoRequestId);
  const [aEnviar, setAEnviar] = useState(false);
  const [erro, setErro] = useState('');

  const opcoes = (c: Carga<Opcao[]>) => (c.dados ?? []).map((o) => ({ valor: o.id, rotulo: o.detalhe ? `${o.titulo} · ${o.detalhe}` : o.titulo }));
  const mudarLinha = (i: number, parte: Partial<LinhaFormDevolucao>) => setLinhas((ls) => ls.map((l, k) => (k === i ? { ...l, ...parte } : l)));

  async function enviar() {
    const r = montarDevolucao({ pedido_id: pedidoId, motivo, recebedor_user_id: recebedor, request_id: requestId, linhas });
    if (!r.ok) { setErro(r.erro); return; }
    setErro('');
    setAEnviar(true);
    try {
      const res = await quero.devolucaoCliente(r.corpo);
      toast.success(resumoDevolucao(res));
      setPedidoId(''); setRecebedor(''); setMotivo(''); setLinhas([linhaVazia()]); setRequestId(novoRequestId());
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível registar a devolução.');
    } finally {
      setAEnviar(false);
    }
  }

  if (precisaEscolherEmpresa(admin, empresaAtiva)) return <EstadoVazio titulo="Escolha uma empresa" texto="Escolha a empresa no seletor para usar este ecrã." acao={null} />;

  return (
    <div>
      <CabecalhoPagina titulo="Devolução de cliente" descricao="Mercadoria entregue que volta ao armazém. Só a mercadoria conforme repõe stock; a devolução abate o valor da venda." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {pedidos.erro && <ErroCarga erro={pedidos.erro} aoTentar={pedidos.recarregar} />}
      {produtos.erro && <ErroCarga erro={produtos.erro} aoTentar={produtos.recarregar} />}
      {pessoas.erro && <ErroCarga erro={pessoas.erro} aoTentar={pessoas.recarregar} />}
      <div className="grid max-w-2xl gap-4">
        <div className="grid gap-1.5">
          <Label className="" htmlFor="dc-pedido">Pedido</Label>
          <SeletorSimples id="dc-pedido" valor={pedidoId} aoMudar={setPedidoId} opcoes={opcoes(pedidos)} desativado={pedidos.carregando} placeholder={pedidos.carregando ? 'A carregar…' : 'Escolher pedido'} />
        </div>
        <div className="grid gap-1.5">
          <Label className="" htmlFor="dc-recebedor">Recebido por (armazém ou gestão)</Label>
          <SeletorSimples id="dc-recebedor" valor={recebedor} aoMudar={setRecebedor} opcoes={opcoes(pessoas)} desativado={pessoas.carregando} placeholder={pessoas.carregando ? 'A carregar…' : 'Escolher pessoa'} />
        </div>
        <div className="grid gap-1.5">
          <Label className="" htmlFor="dc-motivo">Motivo (mínimo 5 letras)</Label>
          <Input className="" type="text" id="dc-motivo" value={motivo} maxLength={300} onChange={(e: ChangeEvent<HTMLInputElement>) => setMotivo(e.target.value)} />
        </div>
        <div className="grid gap-2">
          <p className="text-sm font-medium">Produtos devolvidos</p>
          {linhas.map((l, i) => (
            <div key={i} className="bg-card grid gap-2 rounded-xl border p-3 sm:grid-cols-[1fr_7rem_11rem_auto]">
              <SeletorSimples valor={l.produto_id} aoMudar={(v) => mudarLinha(i, { produto_id: v })} opcoes={opcoes(produtos)} desativado={produtos.carregando} placeholder="Produto" />
              <Input className="" type="text" inputMode="decimal" placeholder="Quantidade" aria-label={`Quantidade da linha ${i + 1}`} value={l.quantidade} onChange={(e: ChangeEvent<HTMLInputElement>) => mudarLinha(i, { quantidade: e.target.value })} />
              <SeletorSimples valor={l.condicao} aoMudar={(v) => mudarLinha(i, { condicao: v as CondicaoDevolucao })} opcoes={CONDICOES.map((c) => ({ valor: c.valor, rotulo: c.rotulo }))} placeholder="Condição" />
              <Button variant="outline" className="" size="sm" disabled={linhas.length === 1} onClick={() => setLinhas((ls) => ls.filter((_, k) => k !== i))}>Tirar</Button>
            </div>
          ))}
          <div><Button variant="outline" className="" size="sm" onClick={() => setLinhas((ls) => [...ls, linhaVazia()])}>Acrescentar produto</Button></div>
        </div>
        {erro && <p role="alert" className="text-destructive text-sm">{erro}</p>}
        <div><Button className="" size="default" variant="default" disabled={aEnviar} onClick={enviar}>{aEnviar ? 'A registar…' : 'Registar devolução'}</Button></div>
      </div>
    </div>
  );
}
