'use client';

import Link from 'next/link';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';

/**
 * Tabela genérica: no computador é tabela; no telemóvel vira cartões.
 * @param colunas [{ chave, rotulo, render(linha), ordenavel?, principal?, className? }]
 *        `principal` marca a coluna que vira título do cartão no telemóvel.
 * @param ordenar   "campo" ou "-campo"
 * @param hrefLinha (linha) => url da ficha
 */
export function TabelaDados({ colunas, linhas, ordenar, aoOrdenar, hrefLinha, chaveLinha = (l) => l.id, destaqueLinha }) {
  const atual = ordenar?.replace(/^-/, '');
  const desc = ordenar?.startsWith('-');
  const principal = colunas.find((c) => c.principal) ?? colunas[0];
  const outras = colunas.filter((c) => c !== principal);

  const cabecalho = (c) => {
    if (!c.ordenavel || !aoOrdenar) return c.rotulo;
    const Icone = atual !== c.chave ? ArrowUpDown : desc ? ArrowDown : ArrowUp;
    return (
      <button type="button" className="hover:text-foreground inline-flex items-center gap-1" onClick={() => aoOrdenar(atual === c.chave && !desc ? `-${c.chave}` : c.chave)}>
        {c.rotulo}<Icone className="size-3.5" />
      </button>
    );
  };

  return (
    <>
      <div className="hidden rounded-xl border md:block">
        <Table>
          <TableHeader>
            <TableRow>{colunas.map((c) => <TableHead key={c.chave} className={c.className} aria-sort={atual === c.chave ? (desc ? 'descending' : 'ascending') : undefined}>{cabecalho(c)}</TableHead>)}</TableRow>
          </TableHeader>
          <TableBody>
            {linhas.map((l) => (
              <TableRow key={chaveLinha(l)} className={cn(destaqueLinha?.(l) && 'opacity-60')}>
                {colunas.map((c) => (
                  <TableCell key={c.chave} className={c.className}>
                    {c === principal && hrefLinha ? <Link href={hrefLinha(l)} className="font-medium hover:underline">{c.render(l)}</Link> : c.render(l)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ul className="flex flex-col gap-2 md:hidden">
        {linhas.map((l) => {
          const conteudo = (
            <>
              <div className="font-medium">{principal.render(l)}</div>
              <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">
                {outras.map((c) => (
                  <div key={c.chave} className="min-w-0">
                    <dt className="text-muted-foreground text-xs">{c.rotulo}</dt>
                    <dd className="truncate">{c.render(l)}</dd>
                  </div>
                ))}
              </dl>
            </>
          );
          return (
            <li key={chaveLinha(l)} className={cn('bg-card rounded-xl border p-4', destaqueLinha?.(l) && 'opacity-60')}>
              {hrefLinha ? <Link href={hrefLinha(l)} className="block">{conteudo}</Link> : conteudo}
            </li>
          );
        })}
      </ul>
    </>
  );
}
