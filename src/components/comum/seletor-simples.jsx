'use client';

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

// O Radix Select não aceita valor vazio: usamos um marcador interno.
const VAZIO = '__vazio__';

/**
 * Select genérico.
 * @param {{ valor: string, aoMudar: (v: string) => void, opcoes: {valor: string, rotulo: string}[],
 *           rotuloVazio?: string, placeholder?: string, id?: string, invalido?: boolean, desativado?: boolean, className?: string }} props
 * `rotuloVazio` acrescenta uma opção que devolve '' (ex.: "Todos", "— nenhum —").
 */
export function SeletorSimples({ valor, aoMudar, opcoes, rotuloVazio, placeholder = 'Escolher…', id, invalido, desativado, className, rotuloAcessivel }) {
  return (
    <Select value={valor ? String(valor) : rotuloVazio ? VAZIO : undefined} onValueChange={(v) => aoMudar(v === VAZIO ? '' : v)} disabled={desativado}>
      <SelectTrigger id={id} aria-invalid={invalido || undefined} aria-label={rotuloAcessivel} className={className}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {rotuloVazio && <SelectItem value={VAZIO}>{rotuloVazio}</SelectItem>}
        {opcoes.map((o) => <SelectItem key={o.valor} value={String(o.valor)}>{o.rotulo}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
