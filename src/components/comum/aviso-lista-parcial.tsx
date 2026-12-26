import { textoListaParcial } from '@/lib/lista-parcial';

/** Aviso quando o servidor tem mais registos do que o ecrã carregou (issue #478): os totais e resumos mostrados são parciais. */
export function AvisoListaParcial({ total, carregados, nomes }: { total?: number | null; carregados?: number | null; nomes?: string }) {
  const texto = textoListaParcial(total, carregados, nomes);
  if (!texto) return null;
  return (
    <p role="status" className="bg-muted text-muted-foreground mb-2 rounded-lg px-3 py-2 text-xs">{texto}</p>
  );
}
