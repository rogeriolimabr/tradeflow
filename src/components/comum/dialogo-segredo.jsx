'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

/**
 * Mostra uma única vez um valor sensível (ex.: senha temporária), com botão de copiar.
 * @param dados { titulo, texto, itens: [{ rotulo, valor }], valor } ou null (fechado)
 */
export function DialogoSegredo({ dados, aoFechar }) {
  const [copiado, setCopiado] = useState(false);
  const fechar = () => { setCopiado(false); aoFechar(); };
  const copiar = async () => {
    const linhas = [...(dados.itens ?? []).map((i) => `${i.rotulo}: ${i.valor}`), dados.valor];
    try { await navigator.clipboard.writeText(linhas.join('\n')); setCopiado(true); } catch { /* sem permissão: seleção manual */ }
  };
  return (
    <Dialog open={!!dados} onOpenChange={(aberto) => { if (!aberto) fechar(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{dados?.titulo}</DialogTitle>
          {dados?.texto && <DialogDescription>{dados.texto}</DialogDescription>}
        </DialogHeader>
        <div className="flex flex-col gap-3">
          {dados?.itens?.map((i) => (
            <div key={i.rotulo} className="text-sm"><span className="text-muted-foreground">{i.rotulo}: </span><strong>{i.valor}</strong></div>
          ))}
          <div className="flex gap-2">
            <Input readOnly value={dados?.valor ?? ''} className="font-mono" onFocus={(e) => e.target.select()} aria-label={dados?.titulo} />
            <Button variant="outline" onClick={copiar}>{copiado ? <Check /> : <Copy />}{copiado ? 'Copiado' : 'Copiar'}</Button>
          </div>
        </div>
        <DialogFooter><Button onClick={fechar}>Feito</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
