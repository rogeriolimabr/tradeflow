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
import { montarVendaDireta, precisaEscolherEmpresa, type LinhaFormVenda } from '@/modulos/quero/venda-direta-ecra';

type Opcao = { id: string; titulo: string; detalhe?: string };
type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

const linhaVazia = (): LinhaFormVenda => ({ produto_id: '', quantidade: '', preco: '' });
const novoRequestId = () => `VD:${crypto.randomUUID()}`;

/**
 * Venda direta (réplica de registrarVendaOlive): pedido, stock, entrega e venda no mesmo ato; só a gestão.
 * O servidor decide tudo (permissão, stock, preço de tabela); o ecrã valida o formulário e reenvia com o mesmo
 * request_id enquanto não houver sucesso, para uma repetição nunca duplicar a venda.
 */
export function PaginaVendaDireta() {
  const { admin, empresaAtiva } = useSessao();
  const empresa_id = empresaAtiva || undefined;
  const clientes = useCarregar(() => recursos.opcoes('crm_clientes', { empresa_id, limite: 500 }), [empresa_id]) as Carga<Opcao[]>;
  const produtos = useCarregar(() => recursos.opcoes('produtos', { empresa_id, limite: 500 }), [empresa_id]) as Carga<Opcao[]>;
  const [clienteId, setClienteId] = useState('');
  const [recebedor, setRecebedor] = useState('');
  const [linhas, setLinhas] = useState<LinhaFormVenda[]>([linhaVazia()]);
  const [requestId, setRequestId] = useState(novoRequestId);
  const [aEnviar, setAEnviar] = useState(false);
  const [erro, setErro] = useState('');

  const opcoesClientes = (clientes.dados ?? []).map((o) => ({ valor: o.id, rotulo: o.titulo }));
  const opcoesProdutos = (produtos.dados ?? []).map((o) => ({ valor: o.id, rotulo: o.detalhe ? `${o.titulo} · ${o.detalhe}` : o.titulo }));
  const mudarLinha = (i: number, parte: Partial<LinhaFormVenda>) => setLinhas((ls) => ls.map((l, k) => (k === i ? { ...l, ...parte } : l)));

  async function enviar() {
    const r = montarVendaDireta({ cliente_id: clienteId, recebedor, request_id: requestId, linhas });
    if (!r.ok) { setErro(r.erro); return; }
    setErro('');
    setAEnviar(true);
    try {
      await quero.vendaDireta(r.corpo);
      toast.success('Venda direta registada.');
      setClienteId(''); setRecebedor(''); setLinhas([linhaVazia()]); setRequestId(novoRequestId());
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível registar a venda.');
    } finally {
      setAEnviar(false);
    }
  }

  if (precisaEscolherEmpresa(admin, empresaAtiva)) return <EstadoVazio titulo="Escolha uma empresa" texto="Escolha a empresa no seletor para usar este ecrã." acao={null} />;

  return (
    <div>
      <CabecalhoPagina titulo="Venda direta" descricao="Registo de uma venda a pronto pagamento: pedido, saída de stock, entrega e venda no mesmo ato. Só a gestão." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {clientes.erro && <ErroCarga erro={clientes.erro} aoTentar={clientes.recarregar} />}
      {produtos.erro && <ErroCarga erro={produtos.erro} aoTentar={produtos.recarregar} />}
      <div className="grid max-w-2xl gap-4">
        <div className="grid gap-1.5">
          <Label className="" htmlFor="vd-cliente">Cliente</Label>
          <SeletorSimples id="vd-cliente" valor={clienteId} aoMudar={setClienteId} opcoes={opcoesClientes} desativado={clientes.carregando} placeholder={clientes.carregando ? 'A carregar…' : 'Escolher cliente'} />
        </div>
        <div className="grid gap-1.5">
          <Label className="" htmlFor="vd-recebedor">Quem recebeu (opcional; por omissão, o cliente)</Label>
          <Input className="" type="text" id="vd-recebedor" value={recebedor} onChange={(e: ChangeEvent<HTMLInputElement>) => setRecebedor(e.target.value)} maxLength={120} />
        </div>
        <div className="grid gap-2">
          <p className="text-sm font-medium">Produtos</p>
          {linhas.map((l, i) => (
            <div key={i} className="bg-card grid gap-2 rounded-xl border p-3 sm:grid-cols-[1fr_7rem_9rem_auto]">
              <SeletorSimples valor={l.produto_id} aoMudar={(v) => mudarLinha(i, { produto_id: v })} opcoes={opcoesProdutos} desativado={produtos.carregando} placeholder="Produto" />
              <Input className="" type="text" inputMode="decimal" placeholder="Quantidade" aria-label={`Quantidade da linha ${i + 1}`} value={l.quantidade} onChange={(e: ChangeEvent<HTMLInputElement>) => mudarLinha(i, { quantidade: e.target.value })} />
              <Input className="" type="text" inputMode="numeric" placeholder="Preço Kz (tabela)" aria-label={`Preço em Kz da linha ${i + 1}`} value={l.preco} onChange={(e: ChangeEvent<HTMLInputElement>) => mudarLinha(i, { preco: e.target.value })} />
              <Button variant="outline" className="" size="sm" disabled={linhas.length === 1} onClick={() => setLinhas((ls) => ls.filter((_, k) => k !== i))}>Tirar</Button>
            </div>
          ))}
          <div><Button variant="outline" className="" size="sm" onClick={() => setLinhas((ls) => [...ls, linhaVazia()])}>Acrescentar produto</Button></div>
        </div>
        {erro && <p role="alert" className="text-destructive text-sm">{erro}</p>}
        <div><Button className="" size="default" variant="default" disabled={aEnviar} onClick={enviar}>{aEnviar ? 'A registar…' : 'Registar venda'}</Button></div>
      </div>
    </div>
  );
}
