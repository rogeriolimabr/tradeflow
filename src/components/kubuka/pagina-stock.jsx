'use client';

import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { TabelaDados } from '@/components/comum/tabela-dados';
import { useCarregar } from '@/hooks/use-carregar';
import { kubuka } from '@/lib/api';
import { chaveBusca, formatarNumero, formatarDataHora } from '@/nucleo/texto';

/** Saldos de stock por produto e local. "Por contar" = sem contagem de abertura (nunca se assume zero). */
export function PaginaStock() {
  const { dados, erro, carregando, recarregar } = useCarregar(() => kubuka.saldos(), []);
  const [busca, setBusca] = useState('');
  const linhas = useMemo(() => (dados ?? []).filter((l) => !busca || chaveBusca(`${l.produto} ${l.local}`).includes(chaveBusca(busca)))
    .map((l) => ({ ...l, id: `${l.produto_id}|${l.local_id}` })), [dados, busca]);

  return (
    <div>
      <CabecalhoPagina titulo="Stock" descricao="Saldo físico, reservado pelos pedidos aprovados e disponível, calculados do livro de movimentos. Corrija sempre com um movimento de ajuste." />
      <div className="relative mb-4">
        <Search className="text-muted-foreground absolute top-2.5 left-3 size-4" aria-hidden="true" />
        <Input className="pl-9" placeholder="Procurar produto ou local…" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Procurar" />
      </div>
      {erro && <ErroCarga erro={erro} aoTentar={recarregar} />}
      {carregando && !dados && <Carregando />}
      {dados && !linhas.length && <EstadoVazio titulo="Sem movimentos de stock" texto="Registe a contagem de abertura de cada produto em Movimentos de stock." />}
      {linhas.length > 0 && (
        <TabelaDados
          linhas={linhas}
          colunas={[
            { chave: 'produto', rotulo: 'Produto', principal: true, render: (l) => l.produto },
            { chave: 'local', rotulo: 'Local', render: (l) => l.local },
            { chave: 'saldo', rotulo: 'Saldo', render: (l) => (l.saldo === null ? <Badge variant="amarelo">Por contar</Badge> : <span className={`tabular-nums ${l.saldo <= 0 ? 'text-destructive' : ''}`}>{formatarNumero(l.saldo, l.saldo % 1 ? 2 : 0)}</span>) },
            { chave: 'reservado', rotulo: 'Reservado', render: (l) => <span className="tabular-nums">{formatarNumero(l.reservado)}</span> },
            { chave: 'disponivel', rotulo: 'Disponível', render: (l) => (l.disponivel === null ? <Badge variant="amarelo">Por contar</Badge> : <span className={`tabular-nums ${l.disponivel <= 0 ? 'text-destructive' : ''}`}>{formatarNumero(l.disponivel)}</span>) },
            { chave: 'ultimo', rotulo: 'Último movimento', render: (l) => formatarDataHora(l.ultimo_movimento_em) },
            { chave: 'empresa', rotulo: 'Empresa', render: (l) => l.empresa },
          ]}
          hrefLinha={(l) => `/r/kubuka_movimentos_stock?produto_id=${encodeURIComponent(l.produto_id)}&local_id=${encodeURIComponent(l.local_id)}`}
        />
      )}
    </div>
  );
}
