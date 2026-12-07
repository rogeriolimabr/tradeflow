'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CornerDownLeft, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { icone } from '@/components/recurso/icones';
import { chaveBusca } from '@/nucleo/texto';
import { cn } from '@/lib/utils';

/**
 * "Ir para…": procura qualquer destino do menu do perfil. Atalho Ctrl+K (ou ⌘K).
 * grupos: [{ rotulo, itens: [{ href, rotulo, icone }] }] — os mesmos do menu lateral.
 */
export function BuscaRapida({ grupos }) {
  const router = useRouter();
  const [aberta, setAberta] = useState(false);
  const [texto, setTexto] = useState('');
  const [indice, setIndice] = useState(0);

  const todos = useMemo(() => {
    const vistos = new Set();
    return grupos.flatMap((g) => g.itens.map((i) => ({ ...i, grupo: g.rotulo }))).filter((i) => !vistos.has(i.href) && vistos.add(i.href));
  }, [grupos]);
  const achados = useMemo(() => {
    const termos = chaveBusca(texto).split(' ').filter(Boolean);
    return todos.filter((i) => { const t = chaveBusca(`${i.rotulo} ${i.grupo ?? ''}`); return termos.every((x) => t.includes(x)); });
  }, [todos, texto]);

  useEffect(() => {
    const tecla = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setAberta((v) => !v); }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);
  useEffect(() => { setIndice(0); }, [texto]);

  const ir = (i) => { if (!i) return; setAberta(false); setTexto(''); router.push(i.href); };
  const teclas = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setIndice((n) => Math.min(n + 1, achados.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setIndice((n) => Math.max(n - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); ir(achados[indice]); }
  };

  return (
    <>
      <Button variant="outline" className="text-muted-foreground h-10 justify-start gap-2 px-3 sm:w-56" onClick={() => setAberta(true)} aria-keyshortcuts="Control+K" aria-label="Ir para… (Ctrl+K)">
        <Search className="size-4" aria-hidden="true" /><span className="hidden sm:inline">Ir para…</span>
        <kbd className="bg-muted ml-auto hidden rounded px-1.5 font-sans text-[11px] sm:inline">Ctrl K</kbd>
      </Button>
      <Dialog open={aberta} onOpenChange={setAberta}>
        <DialogContent className="top-[12%] translate-y-0 gap-0 p-0 sm:max-w-lg" showCloseButton={false}>
          <DialogTitle className="sr-only">Ir para</DialogTitle>
          <DialogDescription className="sr-only">Escreva para procurar uma página. Use as setas e Enter.</DialogDescription>
          <div className="flex items-center gap-2 border-b border-dashed px-4">
            <Search className="text-muted-foreground size-4" aria-hidden="true" />
            <input autoFocus value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={teclas} placeholder="Procurar página… (ex.: ocorrências, stock)"
              role="combobox" aria-expanded="true" aria-controls="busca-rapida-lista" aria-autocomplete="list"
              aria-activedescendant={achados[indice] ? `busca-${indice}` : undefined}
              className="h-14 flex-1 bg-transparent text-base outline-none" aria-label="Procurar página" />
          </div>
          <ul id="busca-rapida-lista" role="listbox" aria-label="Páginas" className="max-h-[60vh] overflow-y-auto p-2">
            {achados.map((i, n) => {
              const Icone = icone(i.icone);
              return (
                <li key={i.href} id={`busca-${n}`} role="option" aria-selected={n === indice}
                  onMouseEnter={() => setIndice(n)} onClick={() => ir(i)}
                  className={cn('flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-3 text-sm', n === indice && 'bg-accent')}>
                  <Icone className="text-muted-foreground size-4" aria-hidden="true" />
                  <span className="flex-1">{i.rotulo}</span>
                  {i.grupo && <span className="text-muted-foreground text-xs">{i.grupo}</span>}
                  {n === indice && <CornerDownLeft className="text-muted-foreground size-3.5" aria-hidden="true" />}
                </li>
              );
            })}
            {!achados.length && <li className="text-muted-foreground p-4 text-sm">Nenhuma página com “{texto}”.</li>}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}
