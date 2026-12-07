'use client';

import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { SeloOpcao } from '@/components/recurso/selo-opcao';
import { chaveBusca } from '@/nucleo/texto';

const POR_PAGINA = 30;

/**
 * Levantamento rápido: procura por nome ou código, escolhe a situação; stock, frentes e preço
 * são opcionais (vazio = não medido — nunca se assume zero).
 * `situacoes` = opções do campo (valor, rotulo, cor); `feitos` = { produto_id: situacao }.
 */
export function LevantamentoProdutos({ produtos, situacoes, campoSituacao, feitos = {}, aoRegistar }) {
  const [busca, setBusca] = useState('');
  const [aberto, setAberto] = useState(null);
  const [extra, setExtra] = useState({ estoque_qtd: '', frentes: '', preco_kz: '' });
  const lista = useMemo(() => {
    const k = chaveBusca(busca);
    return produtos.filter((p) => !k || chaveBusca(p.nome).includes(k) || String(p.ean ?? '').includes(k)).slice(0, POR_PAGINA);
  }, [produtos, busca]);
  const numero = (v) => (v === '' ? undefined : Number(String(v).replace(',', '.')));

  function registar(produto, situacao) {
    aoRegistar({ produto, situacao, estoque_qtd: numero(extra.estoque_qtd), frentes: numero(extra.frentes), preco_kz: numero(extra.preco_kz) });
    setAberto(null);
    setExtra({ estoque_qtd: '', frentes: '', preco_kz: '' });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search className="text-muted-foreground absolute top-2.5 left-2.5 size-4" aria-hidden="true" />
        <Input className="pl-8" placeholder="Procurar produto ou código de barras" inputMode="search" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </div>
      <p className="text-muted-foreground text-xs">{Object.keys(feitos).length} de {produtos.length} produtos levantados nesta visita.</p>
      <ul className="flex flex-col gap-2">
        {lista.map((p) => (
          <li key={p.id} className="rounded-xl border p-3">
            <button type="button" className="flex w-full items-center gap-2 text-left" onClick={() => setAberto(aberto === p.id ? null : p.id)} aria-expanded={aberto === p.id}>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{p.nome}</span>
                <span className="text-muted-foreground font-mono text-xs">{p.ean ?? 'sem código'}</span>
              </span>
              {feitos[p.id] && <SeloOpcao campo={campoSituacao} valor={feitos[p.id]} />}
            </button>
            {aberto === p.id && !feitos[p.id] && (
              <div className="mt-3 flex flex-col gap-3">
                <div className="grid grid-cols-3 gap-2">
                  {[['estoque_qtd', 'Stock'], ['frentes', 'Frentes'], ['preco_kz', 'Preço Kz']].map(([k, rot]) => (
                    <Input key={k} aria-label={rot} placeholder={rot} inputMode="decimal" value={extra[k]} onChange={(e) => setExtra({ ...extra, [k]: e.target.value })} />
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {situacoes.map((s) => <Button key={s.valor} size="sm" variant="outline" onClick={() => registar(p, s.valor)}>{s.rotulo}</Button>)}
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
