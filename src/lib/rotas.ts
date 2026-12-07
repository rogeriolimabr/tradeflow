// Endereços das páginas de cadastro, num só sítio (decisão D6: exportáveis como ficheiros estáticos).
// Registos abrem por parâmetro (?id=), porque a app nativa não pode ter uma página por registo.
export type Filtros = Readonly<Record<string, string | number | boolean | null | undefined>>;

const q = (o: Filtros = {}): string => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
};

export const rotaLista = (recurso: string, filtros?: Filtros): string => `/r/${recurso}${q(filtros)}`;
export const rotaFicha = (recurso: string, id: string): string => `/r/${recurso}/ver${q({ id })}`;
export const rotaEditar = (recurso: string, id: string): string => `/r/${recurso}/editar${q({ id })}`;
export const rotaNovo = (recurso: string): string => `/r/${recurso}/novo`;
export const rotaImportar = (recurso: string): string => `/r/${recurso}/importar`;
